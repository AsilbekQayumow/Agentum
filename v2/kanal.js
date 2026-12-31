// Yangilanish kanali: imzolangan ro'yxat va mazmuniga qarab nomlangan fayllar. Faqat o'zgargan fayl yuklanadi.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const BASE = process.env.AB_KANAL || 'https://raw.githubusercontent.com/AsilbekQayumow/Agentum/kanal';
const VER = /^\d+\.\d+\.\d+$/, NAME = /^(?!.*(^|\/)\.\.?(\/|$))[\p{L}\p{N}_@.][\p{L}\p{N}_@. -]*(\/[\p{L}\p{N}_@.][\p{L}\p{N}_@. -]*)*$/u;
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function open(raw, key, kind) {
  const w = typeof raw === 'string' ? JSON.parse(raw) : raw; if (typeof w?.body !== 'string' || typeof w.sig !== 'string' || !crypto.verify('sha256', Buffer.from(w.body), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(w.sig, 'base64'))) throw new Error('The update is not signed by Agentum. Nothing was installed.');
  const m = JSON.parse(w.body); if (m.kind !== kind || !VER.test(m.v) || !m.files || Object.entries(m.files).some(([f, x]) => !NAME.test(f) || !/^[a-f0-9]{64}$/.test(x?.[0]) || !(x[1] >= 0 && x[1] < 5e7))) throw new Error('The update list is damaged.'); return m;
}
// Diskdagi nusxa ro'yxatga aynan mosmi. Agent yoki boshqa dastur o'zgartirgan bo'lsa, ishga tushmaydi
function whole(dir, key, kind) { try { const m = open(fs.readFileSync(path.join(dir, 'royxat.json'), 'utf8'), key, kind); for (const [f, [h]] of Object.entries(m.files)) { const p = path.join(dir, f); if (fs.lstatSync(p).isSymbolicLink() || sha(fs.readFileSync(p)) !== h) return null; } return m; } catch { return null; } }
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

class Channel {
  // own: ilova bilan kelgan nusxa; root: yuklangan versiyalar papkasi; shell: Electron qobig'i versiyasi
  constructor({ own, root, key, shell, kind = 'mac', base = BASE }) { Object.assign(this, { own, root, key, shell, kind, base }); this.note = path.join(root, 'holat.json'); }
  state() { return { bad: [], trying: null, ...read(this.note, {}) }; }
  put(s) { fs.mkdirSync(this.root, { recursive: true }); fs.writeFileSync(this.note, JSON.stringify(s)); }
  // Ochilishda chaqiriladi. Tasdiqlanmay ikki marta yopilgan versiya tashlab ketiladi, oldingisi ochiladi
  pick() {
    const base = read(path.join(this.own, 'versiya.json'), { v: '0.0.0' }).v, s = this.state(); this.back = '';
    if (s.trying && s.trying.n >= 2) { s.bad = [...s.bad, s.trying.v].slice(-20); this.back = s.trying.v; s.trying = null; this.put(s); }
    const l = fs.existsSync(this.root) ? fs.readdirSync(this.root).filter((v) => VER.test(v) && newer(v, base) && !s.bad.includes(v)).sort((a, b) => (newer(a, b) ? -1 : 1)) : [];
    for (const v of l) { const dir = path.join(this.root, v), m = whole(dir, this.key, this.kind); if (!m || m.v !== v || newer(m.shell, this.shell)) continue; if (s.good !== v) { s.trying = { v, n: (s.trying?.v === v ? s.trying.n : 0) + 1 }; this.put(s); } return (this.now = { dir, v }); }
    return (this.now = { dir: this.own, v: base });
  }
  ok() { const s = this.state(); s.trying = null; s.good = this.now.v; this.put(s); for (const f of fs.readdirSync(this.root)) if ((VER.test(f) && f !== this.now.v && !newer(f, this.now.v) && f !== s.prev) || f.endsWith('.qism')) fs.rmSync(path.join(this.root, f), { recursive: true, force: true }); s.prev = this.now.v; this.put(s); }
  async get(p, max) { let r; try { r = await fetch(`${this.base}/${p}`, { cache: 'no-store', signal: AbortSignal.timeout(60000) }); } catch { throw new Error('No internet connection.'); } if (r.status === 404) return null; if (!r.ok) throw new Error(`The update server did not answer (${r.status}).`); const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('The update file is too big.'); return b; }
  async check() {
    const raw = await this.get(`${this.kind}.json`, 4e6); if (!raw) return null; const m = open(raw.toString(), this.key, this.kind); if (!newer(m.v, this.now.v) || this.state().bad.includes(m.v)) return null;
    const need = this.diff(m); return { v: m.v, notes: String(m.notes || '').slice(0, 2000), files: need.length, bytes: need.reduce((n, [, x]) => n + x[1], 0), all: Object.keys(m.files).length, shell: newer(m.shell, this.shell) ? m.shell : '', link: String(m.link || ''), raw: raw.toString() };
  }
  diff(m) { const have = read(path.join(this.now.dir, 'royxat.json'), null), old = have ? JSON.parse(have.body).files : {}; const seen = new Set(); return Object.entries(m.files).filter(([f, x]) => { if (old[f]?.[0] === x[0] || seen.has(x[0])) return false; seen.add(x[0]); return true; }); }
  async install(up, progress = () => {}) {
    const m = open(up.raw, this.key, this.kind); if (!newer(m.v, this.now.v)) throw new Error('This version is already installed.'); if (newer(m.shell, this.shell)) throw new Error('This version needs the full download.');
    const dir = path.join(this.root, m.v), tmp = `${dir}.qism`, have = new Map(); fs.mkdirSync(tmp, { recursive: true });
    // Bor fayllar: hozirgi versiya va oldin yarim qolgan yuklash
    const cur = read(path.join(this.now.dir, 'royxat.json'), null); if (cur) for (const [f, [h]] of Object.entries(JSON.parse(cur.body).files)) have.set(h, path.join(this.now.dir, f));
    let got = 0, bytes = 0; const list = Object.entries(m.files), total = this.diff(m).reduce((n, [, x]) => n + x[1], 0) || 1;
    const one = async ([f, [h, size]]) => {
      const to = path.join(tmp, f); fs.mkdirSync(path.dirname(to), { recursive: true }); try { if (sha(fs.readFileSync(to)) === h) return have.set(h, to); } catch {}
      const src = have.get(h); if (src) try { const b = fs.readFileSync(src); if (sha(b) === h) return fs.writeFileSync(to, b); } catch {}
      const b = await this.get(`f/${h}`, size + 1); if (!b || sha(b) !== h) throw new Error('A file arrived damaged. Try again.'); fs.writeFileSync(to, b); have.set(h, to); got++; bytes += size; progress(Math.min(1, bytes / total));
    };
    const q = [...list]; await Promise.all([...Array(6)].map(async () => { while (q.length) await one(q.shift()); }));
    fs.writeFileSync(path.join(tmp, 'royxat.json'), up.raw); if (!whole(tmp, this.key, this.kind)) throw new Error('The update did not pass the final check.');
    fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir); return { v: m.v, files: got, bytes };
  }
}
module.exports = { Channel, open, whole, newer, sha, NAME };
