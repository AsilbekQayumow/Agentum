// Telefondan Mac'ni boshqarish: kim kirishi mumkinligini hal qiladi va ulanishni ochadi. Electron'ga bog'liq emas.
// Kirish sharti: 1) Mac'da tasdiqlangan telefon kaliti (bulut.js), 2) shu telefondagi barmoq izi, aynan shu ulanish uchun.
const crypto = require('crypto');
const b64u = (b) => Buffer.from(b).toString('base64url'), sha = (...x) => { const h = crypto.createHash('sha256'); for (const v of x) h.update(v); return h.digest(); };
const LIVE = 60000;

class Remote {
  // store: {get(), set(v)}; approve(ism): Mac'dagi rozilik; host.open(offer, ice) -> answer; host.close()
  constructor({ store, approve, host, state = () => 'away', origins, ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], changed = () => {}, now = Date.now, idle = 30 * 60000, camMax = 2 * 3600000 }) {
    Object.assign(this, { store, approve, host, state, origins, ice, changed, now, idle, camMax }); const s = store.get() || {}; this.phones = s.phones || {}; this.asks = new Map(); this.fails = []; this.session = null;
    if (s.key) this.key = crypto.createPrivateKey({ key: Buffer.from(s.key, 'base64'), format: 'der', type: 'pkcs8' }); else { this.key = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey; this.keep(); }
  }
  keep() { this.store.set({ phones: this.phones, key: this.key.export({ format: 'der', type: 'pkcs8' }).toString('base64') }); }
  pub() { const { kty, crv, x, y } = crypto.createPublicKey(this.key).export({ format: 'jwk' }); return { kty, crv, x, y }; }
  view() { return { on: !!this.session, phone: this.session?.phone || '', since: this.session?.at || 0, phones: Object.entries(this.phones).map(([id, p]) => ({ id, name: p.name, at: p.at, face: !!p.face })) }; }
  async call(phone, name, a = {}) {
    if (!phone) throw new Error('This phone is not paired.');
    if (name === 'info') return { mac: this.pub(), ready: !!this.phones[phone], kind: this.phones[phone]?.kind || '', cred: this.phones[phone]?.cred || '', face: !!this.phones[phone]?.face, faceOk: true, state: this.state(), ice: this.ice };
    if (name === 'register') return this.register(phone, a); if (name === 'ask') return this.ask(phone); if (name === 'open') return this.open(phone, a); if (name === 'cam') return this.camera(phone, a);
    // Shu seansning o'zini tiklash: yangi ulanish ochilmaydi, barmoq izi so'ralmaydi. Faqat o'sha telefon va o'sha seans
    if (name === 'restart') { const c = !!this.cam && this.cam.id === a.id, s = c ? this.cam : this.session, o = String(a.offer || ''); if (!s || s.phone !== phone || s.id !== a.id) throw new Error('Control was closed.'); if (!o.startsWith('v=0') || o.length > 40000) throw new Error('Bad connection request.'); const answer = await (c ? this.host.camRestart(o) : this.host.restart(o)); return { answer, sig: this.sign(`${b64u(sha(o))}|${answer}`) }; }
    if (name === 'log') return this.host.log?.() || '';
    // Umumiy bufer: boshqaruv ochiq turganda qo'shimcha barmoq izi so'ralmaydi, faqat shu seansga
    if (name === 'clip') { if (!this.session || this.session.phone !== phone || this.session.id !== a.id) throw new Error('Control was closed.'); return this.host.clip(); }
    if (name === 'dropFace') { this.dropFace(phone); return true; }
    if (name === 'forget') { this.remove(phone); return true; }
    // Kechikib kelgan "yopish" keyingi seansga tegmaydi: faqat o'z seansini yopadi
    if (name === 'close') { if (this.cam?.phone === phone && this.cam.id === a.id) return this.camClose('phone'), true; if (this.session?.phone === phone && (!a.id || a.id === this.session.id)) this.close('phone'); return true; }
    throw new Error('Unknown action.');
  }
  // Barmoq izi kaliti bir marta, Mac oldida tasdiqlab ro'yxatga olinadi
  async register(phone, { cred, spki, rp, name, kind }) {
    if (this.pending) throw new Error('Another request is waiting on the Mac.'); if (kind === 'android') { rp = ''; cred = 'android-keystore'; } let host = kind === 'android'; if (!host) try { host = this.origins.map((o) => new URL(o)).find((u) => u.hostname === rp); } catch {} if (!host) throw new Error('This page cannot be used for control.');
    const k = crypto.createPublicKey({ key: Buffer.from(String(spki), 'base64url'), format: 'der', type: 'spki' }); if (k.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails.namedCurve !== 'prime256v1' || !/^[\w-]{16,1400}$/.test(cred)) throw new Error('This key is not supported.');
    this.pending = true; let ok; try { ok = await this.approve(String(name || 'Phone').slice(0, 40)); } finally { this.pending = false; } if (!ok) throw new Error('Not allowed on the Mac.');
    this.phones[phone] = { ...(kind === 'android' ? { kind } : {}), cred, spki, rp, name: String(name || 'Phone').slice(0, 40), at: this.now(), count: 0 }; this.keep(); this.changed(); return true;
  }
  // Yuz kaliti: faqat shu telefonning barmoq izi bilan qo'shiladi, yuzning o'zi bilan yangi yuz qo'shib bo'lmaydi. Yuz rasmi Mac'ga kelmaydi
  addFace(phone, spki, o) { const p = this.phones[phone]; if (!p || p.kind !== 'android' || o.face !== false) throw new Error('The fingerprint was not confirmed.'); let k; try { k = crypto.createPublicKey({ key: Buffer.from(String(spki), 'base64url'), format: 'der', type: 'spki' }); } catch {} if (k?.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails.namedCurve !== 'prime256v1' || spki === p.spki) throw new Error('This key is not supported.'); p.face = { spki: String(spki), at: this.now() }; this.keep(); this.changed(); return true; }
  dropFace(phone) { if (this.phones[phone]?.face) { delete this.phones[phone].face; this.keep(); this.changed(); } }
  remove(phone) { delete this.phones[phone]; this.keep(); if (this.session?.phone === phone) this.close('removed'); if (this.cam?.phone === phone) this.camClose('removed'); this.changed(); }
  ask(phone) { if (!this.phones[phone]) throw new Error('Set up the fingerprint first.'); const nonce = b64u(crypto.randomBytes(32)); this.asks.set(phone, { nonce, till: this.now() + LIVE }); return { nonce }; }
  // Android ilova: barmoq izi bilan ochiladigan kalit matnning o'zini imzolaydi. Matnda bir martalik son va aniq amal bor
  prove(phone, text, sig) {
    const p = this.phones[phone], q = this.asks.get(phone); this.asks.delete(phone); if (!p || p.kind !== 'android') throw new Error('Set up the fingerprint first.'); if (!q || q.till < this.now()) throw new Error('The request expired. Try again.');
    this.fails = this.fails.filter((t) => t > this.now() - 15 * 60000); if (this.fails.length >= 5) throw new Error('Too many failed tries. Wait 15 minutes.');
    try { const o = JSON.parse(text), by = (k) => !!k && crypto.verify('sha256', Buffer.from(`agentum|${text}`), { key: Buffer.from(k, 'base64url'), format: 'der', type: 'spki' }, Buffer.from(sig, 'base64url')); if (o.nonce !== q.nonce) throw 0; const f = by(p.spki) ? false : by(p.face?.spki) ? true : null; if (f === null) throw 0; o.face = f; return o; } catch { this.fails.push(this.now()); throw new Error('The fingerprint was not confirmed.'); }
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
    const offer = String(a.offer || ''); if (!offer.startsWith('v=0') || offer.length > 40000) throw new Error('Bad connection request.'); const again = this.resume(phone, a.resume); if (again) { /* aloqa uzilgan seansning davomi */ } else if (this.phones[phone]?.kind === 'android') { const o = this.prove(phone, String(a.text), String(a.sig)); if (o.n !== 'open' || o.offer !== b64u(sha(offer))) throw new Error('The fingerprint was not confirmed.'); } else this.verify(phone, offer, a);
    if (this.session) this.close('replaced'); const s = (this.session = { phone, at: this.now(), id: b64u(crypto.randomBytes(9)), key: b64u(crypto.randomBytes(32)) }); this.touch();
    try { const answer = await this.host.open(offer, this.ice); if (this.session !== s) throw new Error('Control was closed.'); this.changed(); return { answer, id: s.id, resume: s.key, ...(this.host.info?.() || {}), sig: this.sign(`${b64u(sha(offer))}|${answer}`) }; } catch (e) { if (this.session === s) this.close('error'); throw e; }
  }
  // Kamera: har safar yangi barmoq izi, aynan shu ulanishga. Ekran boshqaruvi bilan birga ochiq turishi mumkin
  async camera(phone, a) {
    const offer = String(a.offer || ''); if (!offer.startsWith('v=0') || offer.length > 40000) throw new Error('Bad connection request.'); const o = this.prove(phone, String(a.text), String(a.sig)); if (o.n !== 'cam' || o.offer !== b64u(sha(offer))) throw new Error('The fingerprint was not confirmed.');
    if (this.cam) this.camClose('replaced'); const c = (this.cam = { phone, at: this.now(), id: b64u(crypto.randomBytes(9)) }); this.camTimer = setTimeout(() => this.camClose('idle'), this.camMax); this.camTimer.unref?.();
    try { const answer = await this.host.cam(offer, this.ice, this.phones[phone].name); if (this.cam !== c) throw new Error('The camera was closed.'); this.changed(); return { answer, id: c.id, sig: this.sign(`${b64u(sha(offer))}|${answer}`) }; } catch (e) { if (this.cam === c) this.camClose('error'); throw e; }
  }
  camClose(why) { if (!this.cam) return; clearTimeout(this.camTimer); this.cam = null; this.host.camShut?.(why); this.changed(); }
  // Internet uzilib qolsa, 90 soniya ichida barmoq izisiz davom etadi. Kalit bir martalik va faqat shifrlangan kanalda berilgan
  resume(phone, key) {
    const s = this.session, l = this.last, eq = (x) => typeof key === 'string' && key.length === x.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(x)); if (!key || !this.phones[phone]) return false;
    if (s?.phone === phone && eq(s.key)) return true; if (l?.phone === phone && l.till > this.now() && eq(l.key)) { this.last = null; return true; } throw new Error('Confirm with your fingerprint again.');
  }
  touch() { clearTimeout(this.timer); this.timer = setTimeout(() => this.close('idle'), this.idle); this.timer.unref?.(); }
  close(why) { if (!this.session) return; clearTimeout(this.timer); this.last = why === 'gone' ? { phone: this.session.phone, key: this.session.key, till: this.now() + 90000 } : null; this.session = null; this.host.close(why); this.changed(); }
}

// Telefondan kelgan har bir harakat tekshiriladi va mos buyruqqa aylantiriladi
const KEYS = { esc: 53, tab: 48, enter: 36, delete: 51, space: 49, left: 123, right: 124, down: 125, up: 126, home: 115, end: 119, pageup: 116, pagedown: 121 };
const LET = { a: 0, s: 1, d: 2, f: 3, h: 4, g: 5, z: 6, x: 7, c: 8, v: 9, b: 11, q: 12, w: 13, e: 14, r: 15, y: 16, t: 17, 1: 18, 2: 19, 3: 20, 4: 21, 6: 22, 5: 23, 9: 25, 7: 26, 8: 28, 0: 29, o: 31, u: 32, i: 34, p: 35, l: 37, j: 38, k: 40, n: 45, m: 46 };
const MODS = ['cmd', 'alt', 'ctrl', 'shift'];
class Hands {
  // Telefonning o'z kursori bor (cur). Uyda hech kim sichqonchaga tegmasa, haqiqiy kursor ham unga ergashadi.
  // Kimdir tegsa, kursorlar ajraladi: telefonniki alohida yuradi, bosganda ish bajarilib, haqiqiy kursor joyiga qaytadi.
  // screen(): {x,y,width,height}; pos(): haqiqiy kursor; send(o): Mac'ga, o.i bajarilgach done(i) chaqiriladi
  constructor({ screen, pos, send, act = (f) => f(), show = () => {}, now = Date.now }) { Object.assign(this, { screen, pos, send, act, show, now }); this.down = ''; this.i = 0; this.n = 0; this.local = -1e9; this.put = null; this.wait = new Map(); this.was = null; }
  done(i) { const p = this.wait.get(i); if (!p) return; this.wait.delete(i); if (p.at) this.put = { ...p.at, t: this.now() }; p.f?.(); }
  // Har 120 ms: haqiqiy kursor biz qo'ygan joydan o'zi siljiyotgan bo'lsa, uni uydagi odam yurityapti
  look() { const p = this.pos(), w = this.was; this.was = p; if (!w || !this.put || this.wait.size || this.now() - this.put.t < 350) return this.away; const far = (a, b, d) => Math.abs(a.x - b.x) > d || Math.abs(a.y - b.y) > d; if (far(p, w, 2) && far(p, this.put, 8)) { this.local = this.now(); this.home = p; } return this.away; }
  get away() { return this.now() - this.local < 3000; }
  go(o, at, f) { const i = (this.i = (this.i + 1) % 1e9); if (this.wait.size > 400) this.wait.clear(); this.wait.set(i, { at, f }); this.send({ ...o, i }); }
  take(m) {
    if (!m || typeof m !== 'object') return null; const b = this.screen(), n = (v, l) => (Number.isFinite(v) ? Math.max(-l, Math.min(l, v)) : 0), at = (p) => ({ x: Math.max(b.x, Math.min(b.x + b.width - 1, p.x)), y: Math.max(b.y, Math.min(b.y + b.height - 1, p.y)) });
    if (Number.isInteger(m.n0)) { if (m.t === 'to' && m.n0 < this.n) return null; this.n = Math.max(this.n, m.n0); }
    const p = at(this.cur || this.pos()), abs = Number.isFinite(m.x) && Number.isFinite(m.y); let q = p;
    if (m.t === 'move') q = at({ x: p.x + n(m.dx, 4000), y: p.y + n(m.dy, 4000) }); else if (abs) q = at({ x: b.x + n(m.x, 1) * b.width, y: b.y + n(m.y, 1) * b.height });
    const mods = MODS.filter((k) => Array.isArray(m.mods) && m.mods.includes(k)), btn = m.right ? 'right' : 'left', back = this.away && !this.down ? this.pos() : undefined, set = (o) => this.act(() => this.go({ ...o, back }, back || q));
    if (m.t === 'move' || m.t === 'to') { if (!this.away || this.down) this.go({ k: 'move', ...q, drag: this.down }, q); } else if (m.t === 'click') { set({ k: 'click', ...q, btn, n: m.n === 2 ? 2 : 1, again: !!m.again, mods }); this.show('click'); }
    else if (m.t === 'hold') { this.down = 'left'; this.act(() => this.go({ k: 'down', ...q, btn: 'left' }, q)); this.show('down'); } else if (m.t === 'drop') { this.release(q); this.show('up'); } else if (m.t === 'wheel') set({ k: 'wheel', ...q, mods, dx: Math.round(n(m.dx, 600)), dy: Math.round(n(m.dy, 600)) });
    else if (m.t === 'key') { const c = Object.hasOwn(KEYS, m.key) ? KEYS[m.key] : mods.length && Object.hasOwn(LET, m.key) ? LET[m.key] : null; if (c === null) return null; this.go({ k: 'key', c, mods }); }
    else if (m.t === 'text') { const s = [...String(m.text || '')].filter((c) => c >= ' ' && c !== '\u007f').slice(0, 200).join(''); if (!s) return null; this.go({ k: 'text', s }); } else return null;
    this.cur = q; this.show('pos', q); return { x: (q.x - b.x) / b.width, y: (q.y - b.y) / b.height };
  }
  release(p = this.cur || this.pos()) { if (this.down) { this.down = ''; this.go({ k: 'up', x: p.x, y: p.y, btn: 'left' }, p); } }
  reset() { this.release(); this.cur = null; }
}
module.exports = { Remote, Hands };
