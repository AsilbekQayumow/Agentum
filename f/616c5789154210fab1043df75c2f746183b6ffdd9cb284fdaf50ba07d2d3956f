// Telefonni internet orqali ulash. Telefon buyruqlarni akkaunt ostidagi Firestore'ga yozadi, Mac ularni o'qib bajaradi.
// Akkaunt o'g'irlansa ham yetarli emas: har bir telefon kaliti Mac'da bir marta tasdiqlanadi va har buyruq shu kalit bilan imzolanadi.
const crypto = require('crypto');
const FAST = 1500, SLOW = 8000, FRESH = 120000;
const thumb = (jwk) => crypto.createHash('sha256').update(JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y })).digest();
const deviceId = (jwk) => thumb(jwk).toString('hex').slice(0, 24);
const pairCode = (jwk) => String(thumb(jwk).readUInt32BE(24) % 1000000).padStart(6, '0');
function verify(jwk, body, sig) {
  try { const { kty, crv, x, y } = jwk; if (kty !== 'EC' || crv !== 'P-256') return false; return crypto.verify('sha256', Buffer.from(body), { key: crypto.createPublicKey({ key: { kty, crv, x, y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64')); } catch { return false; }
}

class Cloud {
  // store: {id, on, devices}; state(): telefonga holat; call(nom, args): ruxsat etilgan amal
  constructor({ account, store, save, state, call, alert = () => [], mini = () => ({}), direct = () => false, hot = () => false, name = 'Mac', changed = () => {}, fast = FAST, slow = SLOW }) {
    Object.assign(this, { account, save, state, call, alert, mini, direct, hot, name, changed, fast, slow }); this.id = store.id || crypto.randomBytes(8).toString('hex'); this.on = !!store.on; this.devices = store.devices || []; this.asking = []; this.done = new Map(); this.answers = []; this.active = 0; this.error = '';
    if (!store.id) this.keep(); if (this.on) this.loop();
  }
  keep() { this.save({ id: this.id, on: this.on, devices: this.devices }); }
  view() { return { on: this.on, error: this.error, active: Date.now() < this.active, devices: this.devices.map(({ id, name, at }) => ({ id, name, at })), asking: this.asking.map(({ id, name, code }) => ({ id, name, code })) }; }
  set(on) { this.on = !!on; this.keep(); if (on) this.loop(); else { clearTimeout(this.timer); this.asking = []; this.active = 0; if (this.account.user) this.drop().catch(() => {}); } this.changed(); }
  allow(id, yes) { const d = this.asking.find((x) => x.id === id); this.asking = this.asking.filter((x) => x.id !== id); if (d && yes) { this.devices = [...this.devices.filter((x) => x.id !== id), { id, name: d.name, key: d.key, uid: this.account.user.uid, at: Date.now() }].slice(-8); this.keep(); this.active = Date.now() + 90000; this.sent = ''; this.push(); } else if (d) (this.no ||= new Set()).add(id); this.changed(); }
  remove(id) { this.devices = this.devices.filter((d) => d.id !== id); this.keep(); this.sent = ''; this.push(); this.changed(); }
  async raw(path, o = {}) {
    const t = await this.account.token(), r = await fetch(`${this.account.db}${path}`, { ...o, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return null; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 429 ? 'The free daily server limit is used up.' : `Server error: ${r.status}`); return j;
  }
  me() { return `/users/${this.account.user.uid}`; }
  drop() { return this.raw(`${this.me()}/live/${this.id}`, { method: 'DELETE' }); }
  loop() { clearTimeout(this.timer); if (!this.on) return; this.timer = setTimeout(async () => { if (this.account.user) try { await this.poll(); const n = this.mini(), a = JSON.stringify([this.alert(), n.rest, n.ac, n.mode, n.then, n.pend?.at, n.locked, Math.ceil((n.pct ?? 100) / 10)]); if (a !== this.told) { await this.push(true); this.told = a; } this.error = ''; } catch (e) { if (this.error !== e.message) { this.error = e.message; this.changed(); } } this.loop(); }, this.first ? (Date.now() < this.active || this.hot() ? this.fast : this.slow) : 0); this.first = true; }
  async poll() {
    if (Date.now() - (this.beat || 0) > 5 * 60000) { this.beat = Date.now(); this.sent = ''; await this.push(true); }
    const l = await this.raw(`${this.me()}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'cmd' }], where: { fieldFilter: { field: { fieldPath: 'to' }, op: 'EQUAL', value: { stringValue: this.id } } }, limit: 20 } }) });
    for (const { document: d } of (Array.isArray(l) ? l : []).filter((x) => x.document)) {
      await this.raw(`/${d.name.split('/documents/')[1]}`, { method: 'DELETE' });
      const f = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue || ''])); await this.take(f).catch(() => {});
    }
    if (Date.now() < this.active) await this.push();
  }
  async take({ body, sig, key }) {
    let b, k; try { b = JSON.parse(body); k = JSON.parse(key); } catch { return; }
    // Eski yoki takrorlangan buyruq bajarilmaydi
    if (b.mac !== this.id || !b.id || !(Math.abs(Date.now() - b.at) < FRESH) || this.done.has(b.id) || !verify(k, body, sig)) return;
    this.done.set(b.id, Date.now()); for (const [i, t] of this.done) if (Date.now() - t > FRESH * 3) this.done.delete(i);
    const id = deviceId(k), d = this.devices.find((x) => x.id === id && x.uid === this.account.user.uid);
    if (!d) { if (!this.no?.has(id) && !this.asking.some((x) => x.id === id) && this.asking.length < 3) { this.asking.push({ id, name: String(b.device || 'Telefon').slice(0, 40), code: pairCode(k), key: { kty: k.kty, crv: k.crv, x: k.x, y: k.y } }); this.onAsk?.(this.asking.at(-1)); this.changed(); } return; }
    if (Date.now() >= this.active) this.sent = ''; this.active = Date.now() + 90000; if (b.name === 'hi') return; if (b.name === 'bye') { this.active = 0; return; }
    if (this.direct(d.id) && b.name !== 'line') this.active = 0; let r; try { r = { ok: true, value: (await this.call(String(b.name), Array.isArray(b.args) ? b.args : [], d.id)) ?? null }; } catch (e) { r = { error: e.message }; } if (JSON.stringify(r).length > 300000) r = { error: 'This is too big for the slow connection. Wait for the direct one.' }; if (b.name === 'line' && r.ok) setTimeout(() => { if (this.direct(d.id)) { this.active = 0; this.answers = []; } }, 12000).unref?.();
    this.answers = [...this.answers, { id: b.id, ...r }].slice(-12); this.sent = ''; await this.push();
  }
  // Holat faqat telefon ochiq turganda va o'zgarganda yuboriladi
  // O'chishdan oldingi oxirgi holat: natijalar telefonda Mac o'chiq bo'lsa ham o'qiladi
  async last(f) { if (!this.on || !this.account.user) return; const s = this.state; this.state = f; this.active = Date.now() + 60000; this.sent = ''; try { await this.push(); } finally { this.state = s; this.quiet = Date.now() + 40000; } }
  async push(idle) {
    if (!this.on || !this.account.user || Date.now() < this.quiet) return; const live = Date.now() < this.active; if (!live && !idle && !this.answers.some((x) => !this.seen?.has(x.id))) return; this.seen = new Set(this.answers.map((x) => x.id));
    let s = live ? this.state() : null, t = JSON.stringify(s); for (let n = 20; s && Buffer.byteLength(t) > 500000 && n > 2; n = Math.floor(n / 2)) { s = { ...s, goals: s.goals.slice(0, n), cmds: {} }; t = JSON.stringify(s); }
    const f = { name: this.name, state: live ? t : JSON.stringify({ alert: this.alert(), m: this.mini() }), answers: JSON.stringify(this.answers), devices: JSON.stringify(this.devices.map((d) => d.id)) }, sum = JSON.stringify(f); if (sum === this.sent) return; this.sent = sum;
    await this.raw(`${this.me()}/live/${this.id}`, { method: 'PATCH', body: JSON.stringify({ fields: { ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, { stringValue: v }])), at: { integerValue: String(Date.now()) } } }) });
  }
  stop() { clearTimeout(this.timer); this.on = false; }
}
module.exports = { Cloud, verify, deviceId, pairCode };
