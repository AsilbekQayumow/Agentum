// Telefondan Mac'ni boshqarish: kim kirishi mumkinligini hal qiladi va ulanishni ochadi. Electron'ga bog'liq emas.
// Kirish sharti: 1) Mac'da tasdiqlangan telefon kaliti (bulut.js), 2) shu telefondagi barmoq izi, aynan shu ulanish uchun.
const crypto = require('crypto');
const b64u = (b) => Buffer.from(b).toString('base64url'), sha = (...x) => { const h = crypto.createHash('sha256'); for (const v of x) h.update(v); return h.digest(); };
const LIVE = 60000;

class Remote {
  // store: {get(), set(v)}; approve(ism): Mac'dagi rozilik; host.open(offer, ice) -> answer; host.close()
  constructor({ store, approve, host, state = () => 'away', origins, ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], changed = () => {}, now = Date.now, idle = 10 * 60000 }) {
    Object.assign(this, { store, approve, host, state, origins, ice, changed, now, idle }); const s = store.get() || {}; this.phones = s.phones || {}; this.asks = new Map(); this.fails = []; this.session = null;
    if (s.key) this.key = crypto.createPrivateKey({ key: Buffer.from(s.key, 'base64'), format: 'der', type: 'pkcs8' }); else { this.key = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey; this.keep(); }
  }
  keep() { this.store.set({ phones: this.phones, key: this.key.export({ format: 'der', type: 'pkcs8' }).toString('base64') }); }
  pub() { const { kty, crv, x, y } = crypto.createPublicKey(this.key).export({ format: 'jwk' }); return { kty, crv, x, y }; }
  view() { return { on: !!this.session, phone: this.session?.phone || '', since: this.session?.at || 0, phones: Object.entries(this.phones).map(([id, p]) => ({ id, name: p.name, at: p.at })) }; }
  async call(phone, name, a = {}) {
    if (!phone) throw new Error('This phone is not paired.');
    if (name === 'info') return { mac: this.pub(), ready: !!this.phones[phone], kind: this.phones[phone]?.kind || '', cred: this.phones[phone]?.cred || '', state: this.state(), ice: this.ice };
    if (name === 'register') return this.register(phone, a); if (name === 'ask') return this.ask(phone); if (name === 'open') return this.open(phone, a);
    if (name === 'forget') { this.remove(phone); return true; }
    if (name === 'close') { if (this.session?.phone === phone) this.close('phone'); return true; }
    throw new Error('Unknown action.');
  }
  // Barmoq izi kaliti bir marta, Mac oldida tasdiqlab ro'yxatga olinadi
  async register(phone, { cred, spki, rp, name, kind }) {
    if (this.pending) throw new Error('Another request is waiting on the Mac.'); if (kind === 'android') { rp = ''; cred = 'android-keystore'; } let host = kind === 'android'; if (!host) try { host = this.origins.map((o) => new URL(o)).find((u) => u.hostname === rp); } catch {} if (!host) throw new Error('This page cannot be used for control.');
    const k = crypto.createPublicKey({ key: Buffer.from(String(spki), 'base64url'), format: 'der', type: 'spki' }); if (k.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails.namedCurve !== 'prime256v1' || !/^[\w-]{16,1400}$/.test(cred)) throw new Error('This key is not supported.');
    this.pending = true; let ok; try { ok = await this.approve(String(name || 'Phone').slice(0, 40)); } finally { this.pending = false; } if (!ok) throw new Error('Not allowed on the Mac.');
    this.phones[phone] = { ...(kind === 'android' ? { kind } : {}), cred, spki, rp, name: String(name || 'Phone').slice(0, 40), at: this.now(), count: 0 }; this.keep(); this.changed(); return true;
  }
  remove(phone) { delete this.phones[phone]; this.keep(); if (this.session?.phone === phone) this.close('removed'); this.changed(); }
  ask(phone) { if (!this.phones[phone]) throw new Error('Set up the fingerprint first.'); const nonce = b64u(crypto.randomBytes(32)); this.asks.set(phone, { nonce, till: this.now() + LIVE }); return { nonce }; }
  // Android ilova: barmoq izi bilan ochiladigan kalit matnning o'zini imzolaydi. Matnda bir martalik son va aniq amal bor
  prove(phone, text, sig) {
    const p = this.phones[phone], q = this.asks.get(phone); this.asks.delete(phone); if (!p || p.kind !== 'android') throw new Error('Set up the fingerprint first.'); if (!q || q.till < this.now()) throw new Error('The request expired. Try again.');
    this.fails = this.fails.filter((t) => t > this.now() - 15 * 60000); if (this.fails.length >= 5) throw new Error('Too many failed tries. Wait 15 minutes.');
    try { const o = JSON.parse(text); if (o.nonce !== q.nonce || !crypto.verify('sha256', Buffer.from(`agentum|${text}`), { key: Buffer.from(p.spki, 'base64url'), format: 'der', type: 'spki' }, Buffer.from(sig, 'base64url'))) throw 0; return o; } catch { this.fails.push(this.now()); throw new Error('The fingerprint was not confirmed.'); }
  }
  sign(text) { return crypto.sign('sha256', Buffer.from(text), { key: this.key, dsaEncoding: 'ieee-p1363' }).toString('base64url'); }
  verify(phone, offer, { client, auth, sig }) {
    const p = this.phones[phone], q = this.asks.get(phone); this.asks.delete(phone); if (!p || !q || q.till < this.now()) throw new Error('The request expired. Try again.');
    this.fails = this.fails.filter((t) => t > this.now() - 15 * 60000); if (this.fails.length >= 5) throw new Error('Too many failed tries. Wait 15 minutes.');
    try {
      const c = Buffer.from(client, 'base64url'), d = Buffer.from(auth, 'base64url'), j = JSON.parse(c);
      // Barmoq izi aynan shu ulanish taklifiga bog'lanadi: boshqa ulanishga ko'chirib bo'lmaydi
      if (j.type !== 'webauthn.get' || j.challenge !== b64u(sha(q.nonce, '|', offer)) || !this.origins.includes(j.origin) || new URL(j.origin).hostname !== p.rp || j.crossOrigin === true) throw 0;
      if (d.length < 37 || !d.subarray(0, 32).equals(sha(p.rp)) || (d[32] & 5) !== 5) throw 0; const count = d.readUInt32BE(33); if (count && count <= p.count) throw 0;
      if (!crypto.verify('sha256', Buffer.concat([d, sha(c)]), { key: Buffer.from(p.spki, 'base64url'), format: 'der', type: 'spki' }, Buffer.from(sig, 'base64url'))) throw 0;
      p.count = count; this.keep();
    } catch { this.fails.push(this.now()); throw new Error('The fingerprint was not confirmed.'); }
  }
  async open(phone, a) {
    const offer = String(a.offer || ''); if (!offer.startsWith('v=0') || offer.length > 40000) throw new Error('Bad connection request.'); if (this.phones[phone]?.kind === 'android') { const o = this.prove(phone, String(a.text), String(a.sig)); if (o.n !== 'open' || o.offer !== b64u(sha(offer))) throw new Error('The fingerprint was not confirmed.'); } else this.verify(phone, offer, a);
    if (this.session) this.close('replaced'); const s = (this.session = { phone, at: this.now() }); this.touch();
    try { const answer = await this.host.open(offer, this.ice); if (this.session !== s) throw new Error('Control was closed.'); this.changed(); return { answer, sig: this.sign(`${b64u(sha(offer))}|${answer}`) }; } catch (e) { if (this.session === s) this.close('error'); throw e; }
  }
  touch() { clearTimeout(this.timer); this.timer = setTimeout(() => this.close('idle'), this.idle); this.timer.unref?.(); }
  close(why) { if (!this.session) return; clearTimeout(this.timer); this.session = null; this.host.close(why); this.changed(); }
}

// Telefondan kelgan har bir harakat tekshiriladi va mos buyruqqa aylantiriladi
const KEYS = { esc: 53, tab: 48, enter: 36, delete: 51, space: 49, left: 123, right: 124, down: 125, up: 126, home: 115, end: 119, pageup: 116, pagedown: 121 };
const LET = { a: 0, s: 1, d: 2, f: 3, h: 4, g: 5, z: 6, x: 7, c: 8, v: 9, b: 11, q: 12, w: 13, e: 14, r: 15, y: 16, t: 17, 1: 18, 2: 19, 3: 20, 4: 21, 6: 22, 5: 23, 9: 25, 7: 26, 8: 28, 0: 29, o: 31, u: 32, i: 34, p: 35, l: 37, j: 38, k: 40, n: 45, m: 46 };
const MODS = ['cmd', 'alt', 'ctrl', 'shift'];
class Hands {
  // screen(): {x,y,width,height}; pos(): hozirgi kursor; send(o): Mac'ga
  constructor({ screen, pos, send }) { Object.assign(this, { screen, pos, send }); this.down = ''; }
  take(m) {
    if (!m || typeof m !== 'object') return null; const b = this.screen(), n = (v, l) => (Number.isFinite(v) ? Math.max(-l, Math.min(l, v)) : 0), at = (p) => ({ x: Math.max(b.x, Math.min(b.x + b.width - 1, p.x)), y: Math.max(b.y, Math.min(b.y + b.height - 1, p.y)) });
    const p = at(this.cur || this.pos()); let q = p;
    if (m.t === 'move') q = at({ x: p.x + n(m.dx, 4000), y: p.y + n(m.dy, 4000) }); else if (m.t === 'to') q = at({ x: b.x + n(m.x, 1) * b.width, y: b.y + n(m.y, 1) * b.height });
    const mods = MODS.filter((k) => Array.isArray(m.mods) && m.mods.includes(k)), btn = m.right ? 'right' : 'left';
    if (m.t === 'move' || m.t === 'to') this.send({ k: 'move', ...q, drag: this.down }); else if (m.t === 'click') this.send({ k: 'click', ...p, btn, n: m.n === 2 ? 2 : 1, mods });
    else if (m.t === 'hold') { this.down = 'left'; this.send({ k: 'down', ...p, btn: 'left' }); } else if (m.t === 'drop') this.release(p); else if (m.t === 'wheel') this.send({ k: 'wheel', dx: Math.round(n(m.dx, 600)), dy: Math.round(n(m.dy, 600)) });
    else if (m.t === 'key') { const c = Object.hasOwn(KEYS, m.key) ? KEYS[m.key] : mods.length && Object.hasOwn(LET, m.key) ? LET[m.key] : null; if (c === null) return null; this.send({ k: 'key', c, mods }); }
    else if (m.t === 'text') { const s = [...String(m.text || '')].filter((c) => c >= ' ' && c !== '\u007f').slice(0, 200).join(''); if (!s) return null; this.send({ k: 'text', s }); } else return null;
    this.cur = q; return { x: (q.x - b.x) / b.width, y: (q.y - b.y) / b.height };
  }
  release(p = this.cur || this.pos()) { if (this.down) { this.down = ''; this.send({ k: 'up', x: p.x, y: p.y, btn: 'left' }); } }
  reset() { this.release(); this.cur = null; }
}
module.exports = { Remote, Hands };
