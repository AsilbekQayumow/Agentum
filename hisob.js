// Agentum akkaunti (Firebase Auth + Firestore, REST orqali) va chatlarni akkaunt bilan sinxronlash.
// Claude akkauntlariga aloqasi yo'q: ularning paroli va tokeni bu yerga hech qachon kelmaydi.
const crypto = require('crypto');
const { KEYS } = require('./core');

const SAY = {
  EMAIL_EXISTS: 'Bu email bilan akkaunt bor. Kirish tugmasini bosing.', EMAIL_NOT_FOUND: 'Email yoki parol noto‘g‘ri.', INVALID_PASSWORD: 'Email yoki parol noto‘g‘ri.', INVALID_LOGIN_CREDENTIALS: 'Email yoki parol noto‘g‘ri.',
  INVALID_EMAIL: 'Email noto‘g‘ri yozilgan.', WEAK_PASSWORD: 'Parol kamida 8 belgidan iborat bo‘lsin.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Urinishlar ko‘payib ketdi. Birozdan keyin qayta urinib ko‘ring.', USER_DISABLED: 'Bu akkaunt o‘chirib qo‘yilgan.', OPERATION_NOT_ALLOWED: 'Serverda email bilan kirish yoqilmagan.',
};
const GONE = /TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN/;
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 20);
const clean = (s) => String(s).replace(new RegExp(KEYS.source, 'g'), '[maxfiy kalit olib tashlandi]');
const MAX = 700000;

// Ikki nusxadagi yozishmani id bo'yicha birlashtiradi
function mergeLog(a, b) { const m = new Map(); for (const x of [...(b || []), ...(a || [])]) m.set(x.id, x); return [...m.values()].sort((x, y) => x.at - y.at).slice(-300); }
function pack(list) { let l = list.map((x) => ({ ...x, ...(x.text ? { text: clean(x.text) } : {}), ...(x.title ? { title: clean(x.title) } : {}) })), s = JSON.stringify(l); while (Buffer.byteLength(s) > MAX && l.length > 1) { l = l.slice(Math.ceil(l.length / 10)); s = JSON.stringify(l); } return s; }

class Account {
  // store: {get(), set(v)} — yangilash tokeni shifrlangan holda saqlanadi
  constructor({ config, store, changed = () => {}, auth, db, wait = 8000 }) {
    Object.assign(this, { config, store, changed, wait });
    this.authBase = auth || 'https://identitytoolkit.googleapis.com'; this.tokenBase = auth || 'https://securetoken.googleapis.com';
    if (auth) { this.authBase += '/identitytoolkit.googleapis.com'; this.tokenBase += '/securetoken.googleapis.com'; }
    this.db = `${db || 'https://firestore.googleapis.com'}/v1/projects/${config.projectId}/databases/(default)/documents`;
    this.user = null; this.state = ''; this.last = 0; this.known = new Map(); this.timers = new Map(); this.chain = Promise.resolve();
  }
  get ready() { return !!(this.config.apiKey && this.config.projectId); }
  view() { return { ready: this.ready, user: this.user && { email: this.user.email, name: this.user.name, verified: this.user.verified }, state: this.state, last: this.last, error: this.error || '' }; }
  set(state, error = '') { this.state = state; this.error = error; this.changed(); }

  async post(url, body, form) {
    let r; try { r = await fetch(url, { method: 'POST', headers: { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body) : JSON.stringify(body), signal: AbortSignal.timeout(20000) }); } catch { throw Object.assign(new Error('Internetga ulanib bo‘lmadi.'), { code: 'TARMOQ' }); }
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    const c = String(j.error?.message || r.status).split(' ')[0]; throw Object.assign(new Error(SAY[c] || `Server xatosi: ${c}`), { code: c });
  }
  call(m, body) { if (!this.ready) throw new Error('Akkaunt serveri hali ulanmagan.'); return this.post(`${this.authBase}/v1/accounts:${m}?key=${this.config.apiKey}`, body); }
  async enter(j) { this.id = j.idToken; this.till = Date.now() + (+j.expiresIn || 3600) * 1000 - 60000; this.refresh = j.refreshToken; await this.profile(); this.store.set({ refresh: this.refresh, user: this.user }); this.known.clear(); this.set('tayyor'); }
  async profile() { const u = (await this.call('lookup', { idToken: this.id })).users?.[0]; if (!u) throw new Error('Akkaunt topilmadi.'); this.user = { uid: u.localId, email: u.email, name: u.displayName || '', verified: !!u.emailVerified }; }
  async signUp(email, password, name) {
    email = String(email || '').trim(); if (String(password || '').length < 8) throw new Error(SAY.WEAK_PASSWORD);
    let j = await this.call('signUp', { email, password, returnSecureToken: true });
    name = String(name || '').trim().slice(0, 60); if (name) await this.call('update', { idToken: j.idToken, displayName: name });
    await this.enter(j); this.call('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: this.id }).catch(() => {});
  }
  async signIn(email, password) { await this.enter(await this.call('signInWithPassword', { email: String(email || '').trim(), password: String(password || ''), returnSecureToken: true })); }
  // Email bor-yo'qligini oshkor qilmaydi
  async reset(email) { try { await this.call('sendOobCode', { requestType: 'PASSWORD_RESET', email: String(email || '').trim() }); } catch (e) { if (e.code !== 'EMAIL_NOT_FOUND') throw e; } }
  // Ilova ochilganda oldingi kirishni tiklaydi; internet bo'lmasa ham kirgan holda qoladi
  async restore() { const s = this.store.get(); if (!this.ready || !s?.refresh || !s.user) return false; this.refresh = s.refresh; this.user = s.user; this.till = 0; this.set('tayyor'); try { await this.token(); await this.profile(); this.store.set({ refresh: this.refresh, user: this.user }); } catch (e) { if (GONE.test(e.code)) this.signOut(); else this.set('xato', e.message); } this.changed(); return !!this.user; }
  async token() {
    if (!this.user) throw new Error('Avval akkauntga kiring.'); if (this.id && Date.now() < this.till) return this.id;
    const j = await this.post(`${this.tokenBase}/v1/token?key=${this.config.apiKey}`, { grant_type: 'refresh_token', refresh_token: this.refresh }, true);
    this.id = j.id_token; this.refresh = j.refresh_token || this.refresh; this.till = Date.now() + (+j.expires_in || 3600) * 1000 - 60000; return this.id;
  }
  signOut() { for (const t of this.timers.values()) clearTimeout(t); this.timers.clear(); this.user = this.id = this.refresh = null; this.known.clear(); this.last = 0; this.store.set(null); this.set(''); }
  // Buluddagi hamma narsani va akkauntni o'chiradi. Parol qayta so'raladi
  async remove(password) {
    const j = await this.call('signInWithPassword', { email: this.user.email, password: String(password || ''), returnSecureToken: true }); this.id = j.idToken; this.till = Date.now() + 3000000;
    for (const t of this.timers.values()) clearTimeout(t); this.timers.clear(); await this.chain.catch(() => {});
    for (const d of await this.list()) await this.fire(`/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
    await this.call('delete', { idToken: this.id }); this.signOut();
  }

  // ---------- Firestore ----------
  async fire(p, o = {}) {
    const t = await this.token(); let r;
    try { r = await fetch(p === null ? `${this.db}:commit` : `${this.db}/users/${this.user.uid}/docs${p}`, { ...o, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000) }); } catch { throw Object.assign(new Error('Internetga ulanib bo‘lmadi.'), { code: 'TARMOQ' }); }
    if (r.status === 404 && p !== null) return null; const j = await r.json().catch(() => ({})); if (r.ok) return j;
    throw Object.assign(new Error(r.status === 429 ? 'Serverning kunlik bepul limiti tugadi.' : `Server xatosi: ${r.status}`), { code: j.error?.status || r.status });
  }
  read(d) { const f = d.fields || {}; return { id: d.name.split('/').pop(), rev: d.updateTime, at: +(f.at?.integerValue || 0), ...Object.fromEntries(['project', 'name', 'part', 'title', 'data'].map((k) => [k, f[k]?.stringValue || ''])) }; }
  async list(all = false) {
    const out = []; let page = '';
    do { const j = await this.fire(`?pageSize=100${all ? '' : ['project', 'name', 'part', 'title', 'at'].map((k) => `&mask.fieldPaths=${k}`).join('')}${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`); for (const d of j?.documents || []) out.push(this.read(d)); page = j?.nextPageToken || ''; } while (page);
    return out;
  }
  async get(id) { const d = await this.fire(`/${encodeURIComponent(id)}`); return d && this.read(d); }
  async put(id, v, rev) {
    const f = Object.fromEntries(['project', 'name', 'part', 'title', 'data'].map((k) => [k, { stringValue: v[k] || '' }])); f.at = { integerValue: String(Date.now()) };
    const name = `${this.db.split('/v1/')[1]}/users/${this.user.uid}/docs/${id}`;
    return (await this.fire(null, { method: 'POST', body: JSON.stringify({ writes: [{ update: { name, fields: f }, currentDocument: rev ? { updateTime: rev } : { exists: false } }] }) })).writeResults[0].updateTime;
  }

  // ---------- sinxronlash ----------
  // Bir loyihani boshqa kompyuterda ham tanish uchun: birinchi commit (keyin GitHub'ga ulansa ham o'zgarmaydi)
  async pid(core) { return (core.pid ||= hash((await core.git(core.project.root, 'rev-list', '--max-parents=0', 'HEAD')).split('\n').pop())); }
  parts(core) {
    const p = core.project, l = [];
    for (const [id, a] of Object.entries(core.agents())) l.push({ part: `chat-${a.pack || `x${hash(a.name)}`}`, title: a.name, get: () => p.log[id] || [], put: (x) => { p.log[id] = x; }, merge: mergeLog });
    const done = ['birlashtirildi', 'qaytarildi', 'bekor', 'topshirildi', 'javob'];
    l.push({ part: 'tarix', title: '', get: () => p.tasks.filter((t) => done.includes(t.status)).slice(-300).map(({ id, agent, title, status, at, doneAt, note }) => ({ id, agent, title, status, at, doneAt, note })),
      put: (x) => { const have = new Set(p.tasks.map((t) => t.id)); p.tasks = [...x.filter((t) => !have.has(t.id)).map((t) => ({ ...t, remote: true })), ...p.tasks]; }, merge: mergeLog });
    for (const [part, g, s] of [['xotira', 'memory', 'setMemory'], ['xatolar', 'lessons', 'setLessons']]) l.push({ part, title: '', get: () => core[g]().split('\n').filter(Boolean).map((t) => ({ id: hash(t), text: t, at: 0 })), put: (x) => core[s](`${x.map((y) => y.text).join('\n')}\n`), merge: (a, b, same) => (same ? b : mergeLog(a, b)) });
    return l;
  }
  schedule(core) { if (!this.user || !core.project || this.timers.has(core)) return; this.timers.set(core, setTimeout(() => { this.timers.delete(core); this.sync(core).catch(() => {}); }, this.wait)); }
  stop(core) { clearTimeout(this.timers.get(core)); this.timers.delete(core); }
  sync(core, full = false) { const r = this.chain.then(() => this.run(core, full)); this.chain = r.catch(() => {}); return r; }
  async run(core, full) {
    if (!this.user || !core.project) return; const p = core.project, me = this.user.uid;
    // Bitta Mac'da ikki kishi ishlasa, birining chati ikkinchisining akkauntiga o'tib ketmasin
    if (p.owner && p.owner !== me) { core.cloud = 'boshqa'; return this.changed(); }
    const quiet = !full; if (!quiet) this.set('ishlayapti');
    try {
      const pid = await this.pid(core); if (this.user?.uid !== me) return;
      if (!p.owner) { p.owner = me; core.changed(); } core.cloud = 'ulangan'; let got = false;
      for (const x of this.parts(core)) {
        const id = `${pid}-${x.part}`; let k = this.known.get(id);
        for (let n = 0; n < 4; n++) {
          if (!k || full || n) { const d = await this.get(id); if (this.user?.uid !== me) return; if (d && d.rev !== k?.rev) { let r = []; try { r = JSON.parse(d.data); } catch {} const before = JSON.stringify(x.get()), m = x.merge(x.get(), r, !!k && hash(pack(x.get())) === k.sum); if (JSON.stringify(m) !== before) { x.put(m); got = true; } k = { rev: d.rev, sum: hash(d.data) }; } else if (!d) k = { rev: null, sum: '' }; }
          const data = pack(x.get()), sum = hash(data); if (data === '[]' && !k.rev || sum === k.sum) break;
          try { k = { rev: await this.put(id, { project: pid, name: p.root.split('/').pop(), part: x.part, title: x.title, data }, k.rev), sum }; break; }
          catch (e) { if (!/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(e.code) || n === 3) throw e; }
        }
        this.known.set(id, k);
      }
      if (got) core.changed(); this.last = Date.now(); this.set('tayyor');
    } catch (e) { if (GONE.test(e.code)) { this.signOut(); throw new Error('Akkauntga qayta kiring.'); } this.set('xato', e.message); throw e; }
  }
  // Buluddagi loyihalar: bu Mac'da ochilmaganlarini ham o'qish mumkin
  async projects() { const m = new Map(); for (const d of await this.list()) { if (!d.part.startsWith('chat-')) continue; const p = m.get(d.project) || { id: d.project, name: d.name, at: 0, chats: [] }; p.at = Math.max(p.at, d.at); p.chats.push({ id: d.id, title: d.title }); m.set(d.project, p); } return [...m.values()].sort((a, b) => b.at - a.at); }
  async chat(id) { const d = await this.get(String(id)); try { return JSON.parse(d.data); } catch { return []; } }
  async forget(project) { for (const d of await this.list()) if (d.project === project) { await this.fire(`/${encodeURIComponent(d.id)}`, { method: 'DELETE' }); this.known.delete(d.id); } }
}
module.exports = { Account, mergeLog, pack };
