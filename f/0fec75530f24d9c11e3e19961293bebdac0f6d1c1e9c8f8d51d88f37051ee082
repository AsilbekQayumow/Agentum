// Telefon qila oladigan hamma amal. Oddiy amallar juftlangan telefon kaliti bilan, xavflilari esa har safar telefondagi barmoq izi bilan o'tadi
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'); const { execFile } = require('child_process'); const { LOCAL } = require('./guard');
const PART = 384 * 1024, cut = (s, n) => String(s ?? '').slice(0, n), id = () => crypto.randomBytes(6).toString('hex');
// Barmoq izisiz bajarilmaydi
const FREE = new Set(['exec', 'ls', 'grab', 'clipGet', 'snap']), RED = new Set(['addFace', 'power', 'ls', 'grab', 'clipGet', 'snap', 'exec', 'addFolder', 'removeProject', 'permitRed', 'setCommands', 'unlock', 'back']);
const HIDE = /^(\.|Library$|Applications$|node_modules$)/;

function phoneApi({ E, API, web, remote, quv = () => null, lang = () => 'uz', home = os.homedir(), tmp = os.tmpdir() }) {
  const inHome = (p) => { const f = fs.realpathSync(path.resolve(home, String(p || '')) || home), r = path.relative(fs.realpathSync(home), f); if (r.startsWith('..') || path.isAbsolute(r) || r.split(path.sep).some((x) => HIDE.test(x))) throw new Error('This folder cannot be opened from the phone.'); return f; };
  const open = (l) => { if (!l) throw new Error('This needs the direct connection. Try again on another network.'); return l; };
  // Fayllar: faqat uy papkasi, yashirin va tizim papkalarisiz. macOS ruxsat so'rab turgan bo'lsa, kutib qotib qolmaydi
  const soon = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Allow Agentum to open files on the Mac: Settings, Phone.')), 8000))]);
  const real = async (p) => { const h = await fs.promises.realpath(home), f = await soon(fs.promises.realpath(path.resolve(home, String(p || '')))).catch((e) => { throw e.code === 'ENOENT' ? new Error('This is no longer on the Mac.') : e; }), r = path.relative(h, f); if (r.startsWith('..') || path.isAbsolute(r) || r.split(path.sep).some((x) => HIDE.test(x))) throw new Error('This folder cannot be opened from the phone.'); return { f, r }; };
  const deny = (e) => { throw ['EPERM', 'EACCES'].includes(e.code) ? new Error('Allow Agentum to open files on the Mac: Settings, Phone.') : e; };
  const give = (l, f, name, end) => { const st = fs.statSync(f); if (!st.isFile()) throw new Error('This is not a file.'); if (st.size > 2e9) throw new Error('The file is too big to send.'); const k = id(); if (l.files.size > 8) { const [a, b] = l.files.entries().next().value; b.end?.(); l.files.delete(a); } l.files.set(k, { f, size: st.size, end }); return { id: k, name, size: st.size }; };
  const dir = (a) => API.dirOf(a);
  const P = {
    // maqsad
    add: (p, t, o) => API.add(p, t, o), steer: (i, t, w) => API.steer(i, t, w), answer: (i, t) => API.answer(i, t), message: (i, t, x) => API.message(i, t, x), fork: (i, n, t) => API.fork(i, n, t),
    ...Object.fromEntries(['pause', 'resume', 'accept', 'discard', 'restore', 'undo', 'changes', 'why', 'files'].map((k) => [k, (...a) => API[k](...a)])), log: (i) => E.log(i).slice(-250).map((x) => ({ ...x, text: cut(x.text, 1500) })),
    permit: (i, v) => { const x = E.perms.get(i); if (!x) throw new Error('This request is already closed.'); if (x.ask.level === 'red' && v !== 'deny') throw new Error('Confirm this with your fingerprint.'); E.permit(i, v === 'always' ? 'always' : v === 'deny' ? 'deny' : 'once'); },
    permitRed: (i) => { const x = E.perms.get(i); if (!x) throw new Error('This request is already closed.'); E.permit(i, 'once', { sure: true }); },
    // jamoa, kutubxona, sozlama
    team: () => E.team2(), give: (i, t, w) => E.give(i, t, w), hold: (w, on) => E.hold(w, !!on), remember: (t, p) => API.remember(cut(t, 300), p), forget: (k, a, b) => API.forget(k, a, b), setSettings: (v) => API.setSettings(v),
    check: () => API.check(), login: (n) => API.login(+n === 2 ? 2 : 1), install: (k) => API.install(k), openAtLogin: (v) => API.openAtLogin(v), leave: () => API.leave(), awaySet: (o) => API.awaySet({ ...('cover' in o ? { cover: !!o.cover } : {}), ...('off' in o ? { off: !!o.off } : {}) }), back: () => API.backHome(), update: (op) => API.update(op),
    // loyiha
    setProject: (p, v) => { if (Object.keys(v || {}).some((k) => k !== 'name')) throw new Error('Confirm this with your fingerprint.'); return API.setProject(p, v); }, setCommands: (p, v) => API.setProject(p, v), removeProject: (p) => API.removeProject(p), stopCmd: (p, k) => API.stopCmd(p, k), exec: (p, k, c) => API.exec(p, k, c),
    dirs: (p) => { const d = inHome(p); return { path: path.relative(fs.realpathSync(home), d), list: fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory() && !HIDE.test(x.name)).map((x) => ({ name: x.name, git: fs.existsSync(path.join(d, x.name, '.git')) })).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 500) }; },
    addFolder: async (p, init) => { const d = inHome(p); if (d === fs.realpathSync(home)) throw new Error('Choose a folder inside, not the whole home folder.'); const r = await E.addProject(d, init ? { init: true } : {}); API.refresh(); return r.need ? { need: r.need } : { id: r.project.id }; },
    newProject: async (name) => { name = cut(name, 60).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().replace(/^\.+/, ''); if (!name) throw new Error('Write a name.'); const root = path.join(home, 'Agentum'); fs.mkdirSync(root, { recursive: true }); const d = path.join(root, name); if (fs.existsSync(d)) throw new Error('A folder with this name already exists.'); fs.mkdirSync(d); const r = await E.addProject(d, { init: true }); API.refresh(); return { id: r.project.id }; },
    // fayl va sahifa
    file: (a) => API.file(a), openFile: (a) => API.openFile(a),
    page: async (a, l) => {
      open(l); const r = a.goal && a.at == null && a.live ? [...E.runs.values()].filter((x) => x.goal === a.goal && (!a.task || x.task === a.task) && web().views.get(x.key)?.view.webContents.getURL()).pop() : null;
      if (r) { const k = id(); l.pages.set(k, { shot: r.key }); return { page: true, shot: true, agent: r.role, key: k }; }
      const p = E.project(a.project || E.goal(a.goal).project), d = a.at != null ? await E.at(a.goal, a.at) : a.goal ? E.where(a.goal) : p.root, url = await E.preview(d, p); if (!url) return { page: false }; const k = id(); if (l.pages.size > 12) l.pages.delete(l.pages.keys().next().value); l.pages.set(k, { url: new URL(url).origin, path: new URL(url).pathname }); return { page: true, key: k, path: new URL(url).pathname };
    },
    shot: async ({ key }, l) => { const p = open(l).pages.get(key), v = p?.shot && web().views.get(p.shot); if (!v) return { over: true }; if (v.shooting) return { wait: true }; v.shooting = true; try { return { jpg: await web().shot(v, false, 'jpeg') }; } finally { v.shooting = false; } },
    // Faqat shu loyihaning o'z sahifasi, boshqa manzilga so'rov ketmaydi
    fetch: async ({ key, path: q }, l) => { const p = open(l).pages.get(key); if (!p?.url) throw new Error('This page is closed.'); const u = new URL(String(q || '/'), `${p.url}/`); if (u.origin !== p.url || !LOCAL.test(u.hostname)) throw new Error('Only the pages of this project open here.'); const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(30000) }), to = r.headers.get('location'), b = Buffer.from(await r.arrayBuffer()); if (b.length > 25e6) throw new Error('The file is too big to send.'); return { status: r.status, type: r.headers.get('content-type') || 'application/octet-stream', to: to ? new URL(to, u).pathname : undefined, body: b.toString('base64') }; },
    // Natijani telefonga yuklab olish
    take: async (a, l) => { open(l); const d = dir(a); E.guardFile(d, a.file); return give(l, path.join(d, a.file), path.basename(a.file)); },
    zip: async (a, l) => { open(l); const d = dir(a), list = (await E.files(d)).filter((f) => { try { return fs.lstatSync(path.join(d, f)).isFile(); } catch { return false; } }); if (!list.length) throw new Error('No files yet'); const out = path.join(tmp, `agentum-${id()}.zip`), name = `${(a.goal ? E.goal(a.goal).title : E.project(a.project).name).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'Agentum'}.zip`; await new Promise((ok, no) => { const c = execFile('zip', ['-q', '-X', out, '-@'], { cwd: d, timeout: 120000 }, (e) => (e ? no(new Error('The files could not be packed.')) : ok())); c.stdin.on('error', () => {}); c.stdin.end(`${list.join('\n')}\n`); }); return give(l, out, name, () => fs.rmSync(out, { force: true })); },
    part: async ({ id: k, at }, l) => { const f = open(l).files.get(k); if (!f) throw new Error('This file is closed.'); const h = await fs.promises.open(f.f), b = Buffer.alloc(Math.max(0, Math.min(PART, f.size - at))); try { await h.read(b, 0, b.length, at); } finally { await h.close(); } if (at + b.length >= f.size) { f.end?.(true); l.files.delete(k); } return b.toString('base64'); },
    // Mac: quvvat, tez tugmalar, bufer, fayllar
    rest: () => quv().sleep(), wake: () => quv().wake(), lock: async () => { await quv().lock(); return true; }, setThen: (v) => quv().setThen(v), stopPower: () => quv().cancel(), power: (op, slow) => quv().power(op, slow ? 20000 : 10000), volume: (v) => quv().volume(v), stats: async () => { await quv().look(); return quv().view(); },
    apps: () => API.apps(), launch: (n) => API.launch(cut(n, 200)), clipSet: (t) => { t = String(t || ''); if (!t) throw new Error('The clipboard is empty.'); API.setClip(t.slice(0, 200000)); return true; }, clipGet: () => API.clip(),
    snap: async (_a, l) => { open(l); const f = await API.snap(), d = new Date(), z = (n) => String(n).padStart(2, '0'); return give(l, f, `Mac ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}.jpg`, () => fs.rmSync(f, { force: true })); },
    camFile: async (_a, l) => { open(l); const r = API.camFile(); return give(l, r.f, r.name, r.end); },
    ls: async ({ path: p }) => { const { f, r } = await real(p), l = await soon(fs.promises.readdir(f, { withFileTypes: true })).catch(deny), o = await Promise.all(l.filter((x) => !HIDE.test(x.name) && (x.isDirectory() || x.isFile())).slice(0, 2000).map(async (x) => { const s = await fs.promises.lstat(path.join(f, x.name)).catch(() => null); return s && { name: x.name, dir: x.isDirectory(), size: s.size, at: Math.round(s.mtimeMs) }; })); return { path: r, list: o.filter(Boolean).sort((a, b) => b.dir - a.dir || (a.dir ? a.name.localeCompare(b.name) : b.at - a.at)) }; },
    grab: async ({ path: p }, l) => { open(l); const { f } = await real(p); return give(l, f, path.basename(f)); },
    // Telefondan kelgan fayl: tanlangan papkaga yoki ~/Agentum/Telefondan ga. Bor faylning ustiga yozilmaydi
    drop: async ({ id: k, name, body, last, dir: to }, l) => {
      const m = (open(l).drops ||= new Map()), b = Buffer.from(String(body || ''), 'base64'); let x = m.get(k);
      if (!x) { if (m.size > 5) throw new Error('Too many files at once.'); if (to != null && !(l.free > Date.now())) throw new Error('Confirm this with your fingerprint.'); const d = to != null ? (await real(to)).f : path.join(home, 'Agentum', lang() === 'uz' ? 'Telefondan' : 'From phone'); await fs.promises.mkdir(d, { recursive: true }); const n = cut(name, 150).replace(/[/\\:\0]/g, ' ').replace(/^[.\s]+/, '').trim() || 'fayl', e = path.extname(n), s = n.slice(0, n.length - e.length); let f = path.join(d, n); for (let i = 2; fs.existsSync(f); i++) f = path.join(d, `${s} ${i}${e}`); x = { f, t: `${f}.agentum`, n: 0 }; await fs.promises.writeFile(x.t, '').catch(deny); m.set(k, x); }
      try { x.n += b.length; if (x.n > 2e9) throw new Error('The file is too big to send.'); await fs.promises.appendFile(x.t, b); if (!last) return null; m.delete(k); await fs.promises.rename(x.t, x.f); } catch (e) { m.delete(k); fs.rmSync(x.t, { force: true }); throw e; } API.arrived(x.f); return { path: path.relative(home, x.f) };
    },
    // Telefondagi rasm yoki faylni maqsadga biriktirish
    put: ({ id: k, name, body, last }, l) => { const m = (open(l).puts ||= new Map()), x = m.get(k) || { l: [], n: 0 }, b = Buffer.from(String(body), 'base64'); x.l.push(b); x.n += b.length; if (x.n > 5e7) { m.delete(k); throw new Error('The file is bigger than 50 MB.'); } m.set(k, x); if (!last) return null; m.delete(k); return { path: E.attach(cut(name, 120), Buffer.concat(x.l)) }; },
  };
  const run = async (name, args, l) => { if (!Object.hasOwn(P, name)) throw new Error('Unknown action.'); return P[name](...(['page', 'shot', 'fetch', 'take', 'zip', 'part', 'put', 'snap', 'camFile', 'ls', 'grab', 'drop'].includes(name) ? [args[0] || {}, l] : args)); };
  return async (name, args, phone, l) => {
    if (name === 'remote') return remote().call(phone, String(args[0]), args[1] || {});
    if (name === 'proved') { const o = remote().prove(phone, String(args[0]), String(args[1])); if (!RED.has(o.n) || !Array.isArray(o.a)) throw new Error('Unknown action.'); if (o.n === 'unlock') { open(l).free = Date.now() + 10 * 60000; return l.free; } if (o.n === 'addFace') { const r = remote().addFace(phone, o.a[0], o); API.faceAdded?.(); return r; } return (await run(o.n, o.a, l)) ?? null; }
    // Terminal bir marta barmoq izi bilan 10 daqiqaga ochiladi, faqat shu ulanish uchun
    if (RED.has(name) && !(FREE.has(name) && l?.free > Date.now())) throw new Error('Confirm this with your fingerprint.');
    return (await run(name, args, l)) ?? null;
  };
}
module.exports = { phoneApi, RED };
