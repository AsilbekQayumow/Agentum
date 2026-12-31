// Telefon bilan to'g'ridan-to'g'ri shifrlangan kanal. Ulanish taklifi telefon kaliti bilan imzolangan buyruqda keladi (bulut.js),
// javobni Mac o'z kaliti bilan imzolaydi. Keyin barcha amallar, holat va fayllar shu yerdan o'tadi, serverda hech narsa qolmaydi.
const { BrowserWindow, ipcMain, session } = require('electron'); const crypto = require('crypto'), zlib = require('zlib'), path = require('path');
const PART = 16000, MAX = 40e6, b64u = (b) => Buffer.from(b).toString('base64url');

// Xabar bo'laklarga bo'linadi: [4 bayt raqam][1 bayt: 1 = oxirgi][ma'lumot]. Yig'ilgan xabar: [0 = JSON, 1 = gzip JSON][ma'lumot]
class Frames {
  constructor() { this.n = 0; this.parts = new Map(); this.size = 0; }
  out(o) { let b = Buffer.from(JSON.stringify(o)); b = b.length > 900 ? Buffer.concat([Buffer.from([1]), zlib.gzipSync(b, { level: 5 })]) : Buffer.concat([Buffer.from([0]), b]); const id = (this.n = (this.n + 1) >>> 0), l = []; for (let i = 0; i < b.length || !i; i += PART) { const h = Buffer.alloc(5); h.writeUInt32BE(id); h[4] = i + PART >= b.length ? 1 : 0; l.push(Buffer.concat([h, b.subarray(i, i + PART)])); } return l; }
  take(f) {
    f = Buffer.from(f); if (f.length < 5) return null; const id = f.readUInt32BE(0), l = this.parts.get(id) || []; l.push(f.subarray(5)); this.size += f.length; if (this.size > MAX) throw new Error('The message is too big.');
    if (!f[4]) { this.parts.set(id, l); return null; } this.parts.delete(id); if (!this.parts.size) this.size = 0; const b = Buffer.concat(l); return JSON.parse(b[0] === 1 ? zlib.gunzipSync(b.subarray(1), { maxOutputLength: MAX }) : b.subarray(1));
  }
}
// Faqat o'zgargan bo'limlar yuboriladi, maqsadlar esa bittalab
class Diff {
  constructor() { this.was = new Map(); this.goals = new Map(); }
  next(s) {
    const o = {}, g = {}; let any = false; for (const [k, v] of Object.entries(s)) { if (k === 'goals') continue; const t = JSON.stringify(v ?? null); if (this.was.get(k) !== t) { this.was.set(k, t); o[k] = v ?? null; any = true; } }
    const ids = s.goals.map((x) => x.id); for (const x of s.goals) { const t = JSON.stringify(x); if (this.goals.get(x.id) !== t) { this.goals.set(x.id, t); g[x.id] = x; any = true; } } for (const k of [...this.goals.keys()]) if (!ids.includes(k)) { this.goals.delete(k); any = true; }
    const t = ids.join(); if (this.ids !== t) { this.ids = t; any = true; } return any ? { s: o, g, o: ids } : null;
  }
}

class Lines {
  // sign(matn): Mac kaliti; call(nom, args, telefon, kanal); state(): to'liq holat
  constructor({ sign, call, state, ice, changed = () => {} }) {
    Object.assign(this, { sign, call, state, ice, changed }); this.all = new Map();
    const mine = (e) => [...this.all.values()].find((l) => !l.win.isDestroyed() && l.win.webContents === e.sender);
    ipcMain.on('liniya', (e, k, v) => { const l = mine(e); if (!l) return; if (k === 'answer') l.ok?.(v); if (k === 'fail') l.no?.(new Error(String(v))); if (k === 'live') { l.live = true; this.push(l); this.changed(); } if (k === 'gone') this.drop(l); if (k === 'msg') this.take(l, v); });
  }
  get on() { return [...this.all.values()].some((l) => l.live); }
  has(phone) { return !!this.all.get(phone)?.live; }
  async open(phone, offer) {
    offer = String(offer || ''); if (!phone || !offer.startsWith('v=0') || offer.length > 40000) throw new Error('Bad connection request.'); const old = this.all.get(phone); if (old) this.drop(old);
    const win = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, 'liniya-preload.js'), session: session.fromPartition('agentum-liniya'), sandbox: true, backgroundThrottling: false } }), l = { phone, win, in: new Frames(), out: new Frames(), diff: new Diff(), live: false, pages: new Map(), files: new Map() }; this.all.set(phone, l);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault()); win.on('closed', () => this.drop(l));
    try {
      await win.loadFile(path.join(__dirname, 'liniya.html')); const answer = await new Promise((ok, no) => { l.ok = ok; l.no = no; l.t = setTimeout(() => no(new Error('The connection did not open in time.')), 15000); win.webContents.send('liniya', 'open', { offer, ice: this.ice }); }); clearTimeout(l.t);
      l.late = setTimeout(() => { if (!l.live) this.drop(l); }, 45000); return { answer, sig: this.sign(`${b64u(crypto.createHash('sha256').update(offer).digest())}|${answer}`) };
    } catch (e) { this.drop(l); throw e; }
  }
  drop(l) { if (this.all.get(l.phone) === l) this.all.delete(l.phone); clearTimeout(l.t); clearTimeout(l.late); clearTimeout(l.tick); if (l.gone) return; l.gone = true; if (l.live) this.lost = Date.now(); for (const f of l.files.values()) f.end?.(); if (!l.win.isDestroyed()) l.win.destroy(); this.onGone?.(l); this.changed(); }
  close(phone) { const l = this.all.get(phone); if (l) this.drop(l); }
  send(l, o) { if (!l.gone && !l.win.isDestroyed()) l.win.webContents.send('liniya', 'send', l.out.out(o)); }
  async take(l, f) {
    let m; try { m = l.in.take(f); } catch { return this.drop(l); } if (!m || m.i === undefined) return; if (m.n === 'ping') return this.send(l, { i: m.i, v: 1 });
    try { const v = await this.call(String(m.n), Array.isArray(m.a) ? m.a : [], l.phone, l); this.send(l, { i: m.i, v: v ?? null }); } catch (e) { this.send(l, { i: m.i, e: e.message || String(e) }); }
  }
  push(l) { l.tick = null; if (!l.live || l.gone) return; const d = l.diff.next(this.state()); if (d) this.send(l, d); }
  refresh() { for (const l of this.all.values()) if (l.live) l.tick ||= setTimeout(() => this.push(l), 200); }
}
module.exports = { Lines, Frames, Diff };
