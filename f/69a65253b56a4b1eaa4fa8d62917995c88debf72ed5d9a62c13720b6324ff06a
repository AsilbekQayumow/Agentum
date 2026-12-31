// Agentum 2, asosiy jarayon: oyna, menyu satri, ruxsat tasdig'i va dvigatel orasidagi ko'prik
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, globalShortcut, powerSaveBlocker, clipboard, powerMonitor, safeStorage, nativeTheme, systemPreferences } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
const { Engine } = require('./engine');
const { Browser } = require('./brauzer');
const { T } = require('./til');
const { Account } = require('./hisob'), { Cloud } = require('./bulut'), { Away } = require('./ketdim');
// Qobiq (boot.js) bergan yangilanish kanali; to'g'ridan-to'g'ri ishga tushirilsa, yo'q
const UP = global.AGENTUM || null, VERSION = UP?.now.v || app.getVersion(), SITE = 'https://agentum-uz.web.app';

if (process.env.AB_HOME && !UP) app.setPath('userData', process.env.AB_HOME);
const mac = process.platform === 'darwin', packs = [path.join(__dirname, 'agentlar'), path.join(__dirname, '..', 'agentlar')].find((d) => fs.existsSync(d)).replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
let account, cloud, away, upd = { state: '', at: 0 }, win, quick, tray, E, web, timer, blocker = null, quitting = false, pw = { ac: true, pct: 100, hot: false }, auth = {}, tools = {};
const L = (s) => T(s, E?.settings.lang || 'en');
const LIVE = ['sorting', 'working'], busy = () => E.goals.some((g) => LIVE.includes(g.status));

const run = (bin, args, o = {}) => new Promise((ok) => execFile(bin, args, { timeout: 15000, ...o }, (e, out) => ok(e ? '' : String(out))));
async function readPower() {
  const hot = ['serious', 'critical'].includes(powerMonitor.getCurrentThermalState?.());
  if (!mac) return void (pw = { ac: true, pct: 100, hot });
  const o = await run('pmset', ['-g', 'batt']), p = o.match(/(\d+)%/); pw = { ac: !/'Battery Power'/.test(o), pct: p ? +p[1] : 100, hot };
}
// Finder'dan ochilganda PATH qisqa bo'ladi: claude va git topilishi uchun terminalnikini olamiz
async function loadPath() {
  if (!app.isPackaged || !mac) return; const m = (await run(process.env.SHELL || '/bin/zsh', ['-ilc', 'printf "\\n__P__%s" "$PATH"'], { timeout: 8000 })).match(/__P__(.+)/);
  process.env.PATH = [...new Set([...(m ? m[1] : process.env.PATH || '').split(':'), path.join(app.getPath('home'), '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin'])].join(':'); if (E) E.env = process.env;
}
async function check() {
  await loadPath(); const [git, claude] = await Promise.all([run('git', ['--version']), run(E.bin, ['--version'])]); tools = { git: !!git, claude: !!claude, at: Date.now() };
  if (claude) { const [a, b] = await Promise.all([E.auth(1), E.auth(2)]); auth = { 1: a, 2: b }; } refresh();
}

const state = () => ({ ...E.view(), pages: [...E.runs.values()].filter((x) => web?.views.get(x.key)?.view.webContents.getURL()).map((x) => x.key), auth, tools, version: VERSION, upd, away: away?.view(), account: account?.view(), cloud: cloud?.view(), dark: nativeTheme.shouldUseDarkColors, mac, login: mac ? app.getLoginItemSettings().openAtLogin : false });
function push() {
  timer = null; const s = state(); for (const w of [win, quick]) if (w && !w.isDestroyed()) w.webContents.send('state', s);
  const need = E.goals.filter((g) => g.ask || g.status === 'ready').length; tray?.setTitle(need ? ` ${need}` : ''); app.dock?.setBadge(E.goals.some((g) => g.ask) ? String(E.goals.filter((g) => g.ask).length) : '');
  const awake = busy() || E.goals.some((g) => g.status === 'planned'); if (awake && blocker == null) blocker = powerSaveBlocker.start('prevent-app-suspension'); if (!awake && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; }
}
const refresh = () => { timer ||= setTimeout(push, 60); };
function show(goal) { if (!win || win.isDestroyed()) makeWindow(); win.show(); win.focus(); app.dock?.show(); if (goal) win.webContents.send('go', { goal }); }
function trayMenu() {
  const l = E.goals.filter((g) => g.ask || LIVE.includes(g.status) || g.status === 'ready').slice(0, 8);
  return Menu.buildFromTemplate([...l.map((g) => ({ label: `${g.title}  ·  ${L(g.ask ? 'Needs you' : g.status === 'ready' ? 'Ready' : 'Working')}`, click: () => show(g.id) })), ...(l.length ? [{ type: 'separator' }] : []), { label: L('New goal'), accelerator: 'Control+Alt+Space', click: openQuick }, { label: L('Open Agentum'), click: () => show() }, { type: 'separator' }, { label: L('Quit'), click: () => app.quit() }]);
}

const web1 = { preload: path.join(__dirname, 'oldin.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
function lock(w) { w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false)); }
function makeWindow() {
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 1080, minHeight: 720, show: false, title: 'Agentum 2', titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 19 }, backgroundColor: nativeTheme.shouldUseDarkColors ? '#17151e' : '#ffffff', webPreferences: web1 });
  if (!mac) win.setMenuBarVisibility(false); lock(win); win.loadFile(path.join(__dirname, 'index.html')); win.once('ready-to-show', () => win.show());
  // Oyna yopilsa ham ish davom etadi, chiqish menyu satridan
  win.on('close', (e) => { if (!quitting && mac) { e.preventDefault(); win.hide(); } }); web = new Browser(win, refresh); web.attach(E);
}
function openQuick() {
  if (quick && !quick.isDestroyed()) { if (quick.isVisible()) return quick.hide(); quick.center(); quick.show(); return quick.focus(); }
  quick = new BrowserWindow({ width: 640, height: 190, frame: false, transparent: true, resizable: false, show: false, alwaysOnTop: true, skipTaskbar: true, fullscreenable: false, webPreferences: web1 });
  lock(quick); quick.loadFile(path.join(__dirname, 'index.html'), { hash: 'tez' }); quick.once('ready-to-show', () => { quick.show(); quick.focus(); }); quick.on('blur', () => quick.hide());
}

// Qizil amal: faqat shu yerda, foydalanuvchi barmog'i yoki aniq tasdig'i bilan
async function sure(text) {
  if (mac && systemPreferences.canPromptTouchID()) { try { await systemPreferences.promptTouchID(L('allow this action')); return true; } catch { throw new Error('Touch ID was cancelled.'); } }
  const r = await dialog.showMessageBox(win, { type: 'warning', message: L('Allow this action?'), detail: String(text).slice(0, 1500), buttons: [L('Cancel'), L('Allow')], defaultId: 0, cancelId: 0 }); if (r.response !== 1) throw new Error('Not allowed.'); return true;
}
const inTerminal = (cmd) => execFile('osascript', ['-e', `tell application "Terminal" to do script ${JSON.stringify(cmd)}`, '-e', 'tell application "Terminal" to activate'], () => {});
const IMG = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', webp: 'webp' }, DOC = /\.(pdf|docx|xlsx|pptx|key|pages|numbers|png|jpe?g|gif|webp|txt|md|csv|mp3|wav|mp4|mov)$/i;
const dirOf = (a) => (a.project ? E.project(a.project).root : E.where(a.goal, a.at != null ? 'vaqt' : a.task)), full = (a) => { const d = dirOf(a), f = path.join(d, a.file); E.guardFile(d, a.file); return f; };
const strip = (v) => (v && typeof v === 'object' ? null : v);

// ---------- yangilanish ----------
const setUpd = (o) => { upd = { ...upd, ...o }; refresh(); };
async function lookUpdate(byHand) {
  if (!UP || ['loading', 'ready'].includes(upd.state)) return; setUpd({ state: 'checking', error: '' });
  try { const u = await UP.check(); UP.found = u; setUpd({ state: u ? 'found' : 'latest', at: Date.now(), ...(u ? { v: u.v, notes: u.notes, files: u.files, bytes: u.bytes, all: u.all, shell: u.shell } : {}) }); } catch (e) { setUpd({ state: byHand ? 'error' : '', error: e.message }); }
}
async function getUpdate() {
  if (!UP?.found || upd.state === 'loading') return; if (UP.found.shell) return void shell.openExternal('https://github.com/AsilbekQayumow/Agentum/releases'); setUpd({ state: 'loading', part: 0 });
  try { let last = 0; await UP.install(UP.found, (p) => { if (p - last > 0.02 || p === 1) { last = p; setUpd({ part: p }); } }); setUpd({ state: 'ready' }); } catch (e) { setUpd({ state: 'error', error: e.message }); }
}
// ---------- telefon ----------
const PHONE = { add: (p, t) => API.add(p, t), steer: (id, t) => API.steer(id, t), answer: (id, t) => API.answer(id, t), message: (id, t, x) => API.message(id, t, x), give: (id, t, w) => E.give(id, t, w), hold: (w, on) => E.hold(w, !!on), pause: (id) => API.pause(id), resume: (id) => API.resume(id), accept: (id) => API.accept(id), discard: (id) => API.discard(id), undo: (id) => API.undo(id), update: () => getUpdate(),
  permit: (id, v) => { const x = E.perms.get(id); if (!x) throw new Error('This request is already closed.'); if (x.ask.level === 'red' && v !== 'deny') throw new Error('Allow this on the Mac. Open its screen with Control.'); E.permit(id, v === 'always' ? 'always' : v === 'deny' ? 'deny' : 'once'); } };
async function phoneCall(name, args, device) { if (name === 'remote') return away.remote.call(device, String(args[0]), args[1] || {}); if (!Object.hasOwn(PHONE, name)) throw new Error('Unknown action.'); return (await PHONE[name](...args)) ?? null; }
function phoneState() {
  const v = E.view(), cut = (s, n) => String(s || '').slice(0, n), gs = v.goals.filter((g) => g.status !== 'discarded').slice(0, 30);
  return { v: 2, version: VERSION, lang: v.settings.lang, dark: v.settings.theme, paused: v.paused, power: pw, away: { mode: away.mode, phones: away.remote.view().phones.length, cover: away.opts.cover }, upd: { state: upd.state, v: upd.v, files: upd.files, bytes: upd.bytes }, projects: v.projects.map(({ id, name, used }) => ({ id, name, used })), team: E.team2(),
    goals: gs.map((g) => ({ id: g.id, project: g.project, title: g.title, status: g.status, ask: g.ask && { id: g.ask.id, kind: g.ask.kind, what: g.ask.what, level: g.ask.level, text: cut(g.ask.text, 700), options: g.ask.options }, live: cut(g.live, 200), answer: cut(g.answer, 4000), at: g.at, startAt: g.startAt, doneAt: g.doneAt, acceptedAt: g.acceptedAt, limit: g.limit, assumptions: (g.assumptions || []).slice(0, 5), look: (g.look || []).slice(0, 6), changed: (g.changed || []).length, tasks: g.tasks.map((t) => ({ id: t.id, title: t.title, role: t.role, status: t.status, waits: t.waits, live: cut(t.live, 160), summary: cut(t.summary, 500), checks: (t.checks || []).map((c) => ({ text: cut(c.text, 160), ok: c.ok })) })) })) };
}
const secret = (f) => ({ get: () => { try { return JSON.parse(safeStorage.decryptString(fs.readFileSync(path.join(app.getPath('userData'), f)))); } catch { return null; } }, set: (v) => { const p = path.join(app.getPath('userData'), f); if (v === null) return fs.rmSync(p, { force: true }); if (!safeStorage.isEncryptionAvailable()) { if (process.env.AB_SINOV) return; throw new Error('The Mac keychain is locked.'); } fs.writeFileSync(p, safeStorage.encryptString(JSON.stringify(v)), { mode: 0o600 }); } });
function link() {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'hisob.json'), 'utf8'));
  account = new Account({ config: cfg, auth: process.env.AB_SERVER, db: process.env.AB_SERVER, store: secret('hisob.bin'), changed: refresh, open: (u) => shell.openExternal(u), lang: () => E.settings.lang });
  away = new Away({ store: secret('masofa.bin'), origins: [process.env.AB_SAYT || SITE], tr: (x) => L(x), busy: () => ({ working: E.goals.filter((g) => LIVE.includes(g.status)).length }), changed: refresh, notify: (_k, m) => { if (Notification.isSupported()) new Notification({ title: 'Agentum', body: L(m) }).show(); }, shutdown: () => execFile('osascript', ['-e', 'tell application "System Events" to shut down'], () => {}), hands: process.env.AB_SINOV ? () => {} : undefined,
    approve: async (name) => { show(); if (process.env.AB_SINOV) return true; const r = await dialog.showMessageBox(win, { type: 'warning', message: L('Let this phone control the Mac?'), detail: `${name}\n\n${L('It will see the screen and use the pointer and keyboard, each time with its fingerprint. Allow it only if you are setting it up yourself right now.')}`, buttons: [L('Do not allow'), L('Allow')], defaultId: 0, cancelId: 0 }); return r.response === 1 && await sure(name); } });
  cloud = new Cloud({ account, store: E.read('bulut.json', {}), save: (v) => E.write('bulut.json', v), state: phoneState, call: phoneCall, name: require('os').hostname().replace(/\.local$/, ''), changed: refresh }); cloud.onAsk = () => { show(); win.webContents.send('go', { page: 'settings', set: 'phone' }); };
  account.restore().catch(() => {});
}

const API = {
  team: () => E.team2(), give: (id, t, w) => E.give(id, t, w), hold: (w, on) => E.hold(w, on),
  leave: () => away.leave(), awaySet: (o) => away.set(o), unphone: (id) => { away.remote.remove(id); cloud.remove(id); },
  allowMac: (k) => { if (k === 'screen') shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'); else { if (mac) systemPreferences.isTrustedAccessibilityClient(true); shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility'); } },
  account: async (op, a = {}) => { if (op === 'in') return account.signIn(a.email, a.password); if (op === 'up') return account.signUp(a.email, a.password, a.name); if (op === 'google') return account.signInWith('google'); if (op === 'reset') return account.reset(a.email); if (op === 'out') { cloud.set(false); account.signOut(); } },
  cloud: (op, id) => { if (op === 'on' && !account.user) throw new Error('Sign in first.'); if (op === 'on' || op === 'off') return cloud.set(op === 'on'); if (op === 'allow' || op === 'deny') return cloud.allow(id, op === 'allow'); },
  update: (op) => (op === 'check' ? lookUpdate(true) : op === 'get' ? getUpdate() : op === 'restart' ? (quitting = true, app.relaunch(), app.quit()) : null),
  state, check, log: (id) => E.log(id), changes: (id, t) => E.changes(id, t), why: (id, f) => E.why(id, f),
  add: (p, text, o = {}) => E.add(p, text, { files: (o.files || []).filter((f) => path.dirname(String(f)) === path.join(E.home, 'fayllar')), startAt: +o.startAt || 0 }),
  attach: (name, bytes) => E.attach(name, bytes),
  pickFiles: async () => { const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] }); return r.canceled ? [] : r.filePaths.slice(0, 10).map((f) => ({ name: path.basename(f), path: E.attach(path.basename(f), fs.readFileSync(f)) })); },
  permit: async (id, v) => { const x = E.perms.get(id); if (!x) throw new Error('This request is already closed.'); const red = x.ask.level === 'red' && v !== 'deny'; if (red) await sure(x.ask.text); E.permit(id, red ? 'once' : v, { sure: red }); },
  steer: async (id, text, where) => strip(await E.steer(id, text, where)), message: (id, t, text) => strip(E.message(id, t, text)), fork: (id, n, text) => E.fork(id, n, text),
  accept: async (id) => { const r = await E.accept(id); return { again: !!r?.again }; },
  remember: (text, p) => { E.remember(text, p || null, L('You')); E.save(); },
  ...Object.fromEntries(['answer', 'undo', 'pause', 'resume', 'discard', 'restore', 'setSettings', 'setProject', 'removeProject', 'forget'].map((k) => [k, async (...a) => { await E[k](...a); if (k === 'setSettings') look(); }])),
  login: (n) => inTerminal(`${n === 2 ? 'CLAUDE_CONFIG_DIR="$HOME/.claude-work" ' : ''}claude auth login`),
  install: (k) => { const c = { git: 'xcode-select --install', claude: 'curl -fsSL https://claude.ai/install.sh | bash' }[k]; if (c) inTerminal(c); },
  openAtLogin: (v) => { if (mac) app.setLoginItemSettings({ openAtLogin: !!v }); refresh(); },
  pickProject: async (o = {}) => {
    const dir = o.dir || await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }).then((r) => (r.canceled ? null : r.filePaths[0])); if (!dir) return null;
    let r = await E.addProject(dir); if (r.need === 'init') { const a = await dialog.showMessageBox(win, { message: L('Keep versions of this folder?'), detail: L('Agentum saves each version in a hidden folder inside it, so you can always go back. Your files stay as they are.'), buttons: [L('Keep versions'), L('Cancel')], defaultId: 0, cancelId: 1 }); if (a.response) return null; r = await E.addProject(dir, { init: true }); }
    refresh(); return r.project.id;
  },
  finder: (id) => shell.openPath(E.project(id).root),
  // Natijaning nusxasi foydalanuvchi tanlagan papkaga
  copyOut: async (id) => {
    const g = E.goal(id), r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], buttonLabel: L('Save here') }); if (r.canceled) return null;
    const from = E.where(id), base = g.title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Agentum'; let to = path.join(r.filePaths[0], base); for (let i = 2; fs.existsSync(to); i++) to = path.join(r.filePaths[0], `${base} ${i}`);
    for (const f of await E.files(from)) { const s = path.join(from, f); if (!fs.existsSync(s) || !fs.lstatSync(s).isFile()) continue; fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.copyFileSync(s, path.join(to, f)); } shell.showItemInFolder(to); return to;
  },
  files: async (a) => { if (a.at != null) await E.at(a.goal, a.at); return E.files(dirOf(a)); },
  file: (a) => { const f = full(a), e = path.extname(f).slice(1).toLowerCase(); if (IMG[e] && fs.statSync(f).size < 8e6) return { img: `data:image/${IMG[e]};base64,${fs.readFileSync(f).toString('base64')}` }; try { return { text: E.file(dirOf(a), a.file) }; } catch (x) { return DOC.test(f) ? { open: true } : { note: x.message }; } },
  openFile: (a) => { const f = full(a); if (!DOC.test(f)) throw new Error('This file cannot be opened from here.'); return shell.openPath(f).then(() => null); },
  exec: (p, key, cmd) => { const x = E.project(p); cmd = String(cmd || '').trim(); if (!cmd) return; if (E.cmds.get(`${p}:${key}`)?.code === null) throw new Error('It is already running.'); E.exec(cmd, x.root, { net: x.net, ms: 30 * 60000, key: `${p}:${key}` }); },
  stopCmd: (p, key) => E.cmds.get(`${p}:${key}`)?.stop(),
  copy: (t) => clipboard.writeText(String(t)),
  quickDone: () => quick?.hide(), show: (id) => { quick?.hide(); show(id); },
  confirm: async (o) => (await dialog.showMessageBox(win, { type: o.danger ? 'warning' : 'question', message: String(o.title), detail: String(o.text || ''), buttons: [L('Cancel'), String(o.ok)], defaultId: o.danger ? 0 : 1, cancelId: 0 })).response === 1,
  menu: (items) => new Promise((ok) => { let v = null; Menu.buildFromTemplate(items.map((x) => (x === '-' ? { type: 'separator' } : { label: String(x.label), enabled: x.on !== false, click: () => { v = x.id; } }))).popup({ window: win, callback: () => setTimeout(() => ok(v), 30) }); }),
  // Sahnadagi jonli sahifa: ishlayotgan agentniki yoki natijaning o'zi
  web: async (op, a = {}) => {
    if (op === 'hide') return web.hide(); if (op === 'place') return web.place(a); if (op === 'pick') return web.pick(); if (op === 'reload') return web.reload(); if (op !== 'show') return null;
    const p = E.project(a.project || E.goal(a.goal).project);
    if (a.goal && a.at == null && a.live) { const r = [...E.runs.values()].filter((x) => x.goal === a.goal && (!a.task || x.task === a.task) && web.views.get(x.key)?.view.webContents.getURL()).pop(); if (r) { await web.show(r.key, null, a.box); return { page: true, agent: r.role, key: r.key }; } }
    const dir = a.at != null ? await E.at(a.goal, a.at) : a.goal ? E.where(a.goal) : p.root, url = await E.preview(dir, p); if (!url) { web.hide(); return { page: false }; }
    const key = a.goal ? `ko-${a.goal}` : `lo-${p.id}`; await web.show(key, url, a.box, true); return { page: true, url, key };
  },
};
ipcMain.handle('call', async (e, name, a) => { if (![win?.webContents, quick?.webContents].includes(e.sender) || !Object.hasOwn(API, name)) return { error: 'Unknown action.' }; try { return { value: await API[name](...a) }; } catch (x) { return { error: x.message || String(x), dirty: x.dirty }; } });

function look() { nativeTheme.themeSource = E.settings.theme; refresh(); }
function note(n) {
  if (win?.isFocused() || !Notification.isSupported()) return; const t = { perm: 'Needs your permission', question: 'Has a question for you', retry: 'Stopped and needs you', ready: 'Ready for you', answer: 'Has an answer' }[n.kind] || 'Agentum';
  const x = new Notification({ title: n.title || 'Agentum', body: `${L(t)}${n.body ? `\n${n.body}` : ''}` }); x.on('click', () => show(n.goal)); x.show();
}
// Birinchi ochilishda 1.4 dagi loyihalar ro'yxati olinadi. 1.4 fayllari o'zgarmaydi
async function fromOld() {
  if (E.projects.length || process.env.AB_HOME) return; for (const n of ['Agentum', 'agentum']) try { for (const d of JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), n, 'loyihalar.json'), 'utf8')).list || []) if (fs.existsSync(d)) await E.addProject(d).catch(() => {}); if (E.projects.length) return; } catch {}
}

if (!UP && !app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  await loadPath(); await readPower(); setInterval(readPower, 60000).unref();
  E = new Engine({ home: app.getPath('userData'), work: process.env.AB_WORK, packs, bin: process.env.AB_CLAUDE || 'claude', env: process.env, power: () => pw }); E.on('state', refresh); E.on('notify', note); E.on('accepted', refresh); E.on('notify', (n) => { if (n.kind === 'ready' && !busy()) away?.done(); });
  await fromOld(); look(); makeWindow(); await E.start(); link(); refresh(); check().catch(() => {});
  try { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'img', 'trayTemplate.png'))); tray.on('click', () => tray.popUpContextMenu(trayMenu())); } catch {}
  globalShortcut.register('Control+Alt+Space', openQuick); nativeTheme.on('updated', refresh);
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(mac ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { label: 'View', submenu: [{ label: 'Home', accelerator: 'CommandOrControl+N', click: () => { show(); win.webContents.send('go', { page: 'home' }); } }, { role: 'togglefullscreen' }] }, { role: 'windowMenu' }]));
  // Oyna ochilib, dvigatel yurgach versiya sog'lom hisoblanadi
  if (UP) { win.webContents.once('did-finish-load', () => setTimeout(() => { UP.ok(); if (UP.back) setUpd({ state: 'error', error: 'The new version did not open, so the earlier one was brought back.' }); }, 6000)); if (win.webContents.isLoading() === false) setTimeout(() => UP.ok(), 6000); setTimeout(lookUpdate, 8000); setInterval(lookUpdate, 4 * 3600e3).unref(); }
  app.on('activate', () => show()); app.on('second-instance', () => show());
});
app.on('window-all-closed', () => { if (!mac) app.quit(); });
app.on('before-quit', () => { quitting = true; }); app.on('will-quit', () => { globalShortcut.unregisterAll(); cloud?.stop(); away?.back(); web?.close(); E?.close(); });
