// Agentum 2, asosiy jarayon: oyna, menyu satri, ruxsat tasdig'i va dvigatel orasidagi ko'prik
const { app, BrowserWindow, desktopCapturer, ipcMain, dialog, net, shell, Notification, Tray, Menu, nativeImage, globalShortcut, powerSaveBlocker, clipboard, powerMonitor, safeStorage, nativeTheme, systemPreferences } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
const { Engine } = require('./engine');
const { Apis, PRESETS } = require('./api');
const { Lines } = require('./liniya'), { phoneApi } = require('./telefon');
const { Browser } = require('./brauzer');
const { T } = require('./til');
const { Account } = require('./hisob'), { Cloud } = require('./bulut'), { Away } = require('./ketdim'), { Kamera } = require('./kamera'), { Quvvat } = require('./quvvat');
// Qobiq (boot.js) bergan yangilanish kanali; to'g'ridan-to'g'ri ishga tushirilsa, yo'q
const UP = global.AGENTUM || null, VERSION = UP?.now.v || app.getVersion(), SITE = 'https://agentum-uz.web.app';

if (process.env.AB_HOME && !UP) app.setPath('userData', process.env.AB_HOME);
const mac = process.platform === 'darwin', packs = [path.join(__dirname, 'agentlar'), path.join(__dirname, '..', 'agentlar')].find((d) => fs.existsSync(d)).replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
let account, cloud, away, qv,  upd = { state: '', at: 0 }, win, quick, tray, E, web, timer, blocker = null, quitting = false, pw = { ac: true, pct: 100, hot: false }, auth = {}, tools = {};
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

const state = () => ({ ...E.view(), pages: [...E.runs.values()].filter((x) => web?.views.get(x.key)?.view.webContents.getURL()).map((x) => x.key), auth, tools, version: VERSION, upd, away: away && { ...away.view(), auto: E.read('ruxsat.json', {}).auto || '', files: E.read('ruxsat.json', {}).files || '', asked }, m: macMini(), account: account?.view(), cloud: cloud?.view(), dark: nativeTheme.shouldUseDarkColors, mac, login: mac ? app.getLoginItemSettings().openAtLogin : false });
function push() {
  timer = null; const s = state(); lines?.refresh(); for (const w of [win, quick]) if (w && !w.isDestroyed()) w.webContents.send('state', s);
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

// ---------- telefon uchun: bufer, ilovalar, skrinshot, kelgan fayl ----------
// Parol dasturlari nusxalagan matnni "yashirin" deb belgilaydi: u telefonga yuborilmaydi
function readClip() {
  const f = clipboard.availableFormats(); if (clipboard.has('org.nspasteboard.ConcealedType') || clipboard.has('org.nspasteboard.TransientType')) throw new Error('This looks like a password, so it stays on the Mac.'); const t = clipboard.readText(); if (t) return { text: t.slice(0, 200000) };
  if (f.some((x) => x.startsWith('image/'))) { let i = clipboard.readImage(); const s = i.getSize(); if (Math.max(s.width, s.height) > 2400) i = i.resize(s.width > s.height ? { width: 2400 } : { height: 2400 }); if (!i.isEmpty()) return { img: i.toPNG().toString('base64') }; } return { empty: true };
}
async function snap() { if (qv.locked || qv.rest) throw new Error('The Mac is locked. Open it first.'); const f = path.join(app.getPath('temp'), `agentum-${Date.now()}.jpg`); if (mac && !away.checks().screen) throw new Error('Screen Recording is off'); if (mac) await run('/usr/sbin/screencapture', ['-x', '-t', 'jpg', f]); else { const [s] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1920, height: 1200 } }); fs.writeFileSync(f, s.thumbnail.toJPEG(88)); } if (!fs.existsSync(f)) throw new Error('The screenshot did not work.'); return f; }
let appList = null; async function apps() {
  if (appList && Date.now() - appList.at < 10 * 60000) return appList.l; const D = mac ? ['/Applications', '/System/Applications', '/System/Applications/Utilities', '/Applications/Utilities', path.join(app.getPath('home'), 'Applications')] : [process.env.AB_ILOVA || '/yoq'], m = new Map(), add = (d, n) => { const k = n.slice(0, -4); if (!m.has(k)) m.set(k, path.join(d, n)); };
  for (const d of D) { let l = []; try { l = await fs.promises.readdir(d); } catch {} for (const n of l) { if (n.endsWith('.app')) add(d, n); else if (!n.startsWith('.') && !/\.\w+$/.test(n) && n !== 'Utilities') try { for (const x of await fs.promises.readdir(path.join(d, n))) if (x.endsWith('.app')) add(path.join(d, n), x); } catch {} } }
  const l = await Promise.all([...m].slice(0, 300).map(async ([name, p]) => ({ name, p, icon: await app.getFileIcon(p, { size: 'normal' }).then((i) => i.resize({ width: 64 }).toPNG().toString('base64'), () => '') }))); l.sort((a, b) => a.name.localeCompare(b.name)); appList = { at: Date.now(), l }; return l;
}
async function launch(name) { const a = (await apps()).find((x) => x.name === name); if (!a) throw new Error('This app is not on the Mac.'); if (qv.rest) await qv.wake(); if (!mac) return; if (!(await new Promise((ok) => execFile('open', ['-a', a.p], { timeout: 20000 }, (e) => ok(!e))))) throw new Error('The app did not open.'); }
function arrived(f) { refresh(); if (!Notification.isSupported()) return; const n = new Notification({ title: L('A file came from the phone'), body: path.basename(f) }); n.on('click', () => shell.showItemInFolder(f)); n.show(); }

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
// Yashirin oynalar fonda sekinlashmasligi kerak: ekran uzatish va aloqa shularda yuradi
for (const k of ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(k);
let lines, phone, apis, asked = false; const cutS = (s, n) => String(s || '').slice(0, n);
// Telefon Mac bilan bir xil holatni ko'radi. Akkaunt orqali (sekin) yo'lda og'ir qismlari qisqartiriladi
function phoneState(slow) {
  const v = state(), gs = v.goals.slice(0, slow ? 20 : 120), W = [win, quick].some((w) => w && !w.isDestroyed() && w.isVisible());
  return { v: 3, alert: alerts(), version: VERSION, name: HOST, os: mac ? 'mac' : 'linux', settings: v.settings, m: macMini(), projects: v.projects.map((p) => ({ ...p, root: p.root.replace(app.getPath('home'), '~') })), roles: v.roles, memory: v.memory.slice(-120), always: v.always, limits: v.limits, box: v.box, auth: v.auth, tools: v.tools, paused: v.paused, power: pw, pages: v.pages, login: v.login, open: W,
    upd: { state: upd.state, v: upd.v, files: upd.files, all: upd.all, bytes: upd.bytes, part: upd.part, notes: upd.notes, error: upd.error, at: upd.at, shell: upd.shell }, away: { mode: away.mode, opts: { ...away.opts, off: qv?.then === 'off' }, checks: away.view().checks, phones: away.remote.view().phones.map((p) => p.id), control: !!away.remote.session },
    cmds: Object.fromEntries(Object.entries(v.cmds).map(([k, c]) => [k, { ...c, out: c.out.slice(slow ? -1500 : -12000) }])),
    goals: slow ? gs.map((g) => ({ ...g, answer: cutS(g.answer, 6000), changed: (g.changed || []).slice(0, 40), tasks: g.tasks.map((t) => ({ ...t, files: undefined, summary: cutS(t.summary, 500) })) })) : gs };
}
const macMini = () => ({ ...qv?.view(), cam: !!away?.remote.cam, mode: away?.mode || 'home' });
const alerts = () => [...(qv?.news || []).map((x) => ({ g: '', k: 'mac', a: x.id, title: HOST, text: x.text, at: x.at })), ...goalAlerts()];
const goalAlerts = () => E.goals.filter((g) => g.ask || g.status === 'ready' || (g.status === 'answered' && Date.now() - (g.doneAt || 0) < 864e5)).slice(0, 12).map((g) => ({ g: g.id, k: g.ask ? g.ask.kind : g.status, a: g.ask?.id || '', what: g.ask?.what, title: cutS(g.title, 90), text: g.ask ? cutS(g.ask.text, 200) : '', at: g.readyAt || g.doneAt || g.at }));
const HOST = require('os').hostname().replace(/\.local$/, '');
async function phoneCall(name, args, device, l) { if (name === 'line') return lines.open(device, args[0]); if (name === 'hi') return null; return phone(name, args, device, l); }
const secret = (f) => ({ get: () => { try { return JSON.parse(safeStorage.decryptString(fs.readFileSync(path.join(app.getPath('userData'), f)))); } catch { return null; } }, set: (v) => { const p = path.join(app.getPath('userData'), f); if (v === null) return fs.rmSync(p, { force: true }); if (!safeStorage.isEncryptionAvailable()) { if (process.env.AB_SINOV) return; throw new Error('The Mac keychain is locked.'); } fs.writeFileSync(p, safeStorage.encryptString(JSON.stringify(v)), { mode: 0o600 }); } });
function link() {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'hisob.json'), 'utf8'));
  account = new Account({ config: cfg, auth: process.env.AB_SERVER, db: process.env.AB_SERVER, store: secret('hisob.bin'), changed: refresh, open: (u) => shell.openExternal(u), lang: () => E.settings.lang });
  away = new Away({ store: secret('masofa.bin'), file: path.join(app.getPath('userData'), 'boshqaruv.log'), origins: [process.env.AB_SAYT || SITE], tr: (x) => L(x), busy: () => ({ working: E.goals.filter((g) => LIVE.includes(g.status)).length }), changed: refresh, notify: (_k, m) => { if (Notification.isSupported()) new Notification({ title: 'Agentum', body: L(m) }).show(); }, clip: readClip, hands: process.env.AB_SINOV ? (o) => console.log('QOL', JSON.stringify(o)) : undefined,
    approve: async (name) => { show(); if (process.env.AB_SINOV) return true; const r = await dialog.showMessageBox(win, { type: 'warning', message: L('Let this phone control the Mac?'), detail: `${name}\n\n${L('It will see the screen and use the pointer and keyboard, each time with its fingerprint. Allow it only if you are setting it up yourself right now.')}`, buttons: [L('Do not allow'), L('Allow')], defaultId: 0, cancelId: 0 }); return r.response === 1 && await sure(name); } });
  let blok = null, warned = null; const shell2 = (b, a) => new Promise((ok) => execFile(b, a, { timeout: 60000 }, (e, out) => ok({ ok: !e, out: String(out || '') })));
  qv = new Quvvat({ mac: mac && !process.env.AB_SINOV, saved: E.read('quvvat.json', {}), save: (v) => E.write('quvvat.json', v), changed: () => { refresh(); const p = qv?.pend; if (p && p !== warned) { warned = p; if (Notification.isSupported()) { const n = new Notification({ title: L(p.op === 'off' ? 'The Mac is turning off' : 'The Mac is restarting'), body: L('Open Agentum to cancel') }); n.on('click', () => show()); n.show(); } } }, run: shell2, busy: () => E.goals.filter((g) => LIVE.includes(g.status) || g.ask || g.status === 'planned').length, online: () => net.isOnline(), hold: (on) => { if (on && blok == null) blok = powerSaveBlocker.start('prevent-app-suspension'); if (!on && blok != null) { powerSaveBlocker.stop(blok); blok = null; } away.dim(!!qv.rest); },
    lock: async () => { away.dim(true); if (process.env.AB_SINOV) return qv.onLock(); if (!mac) return; try { const { Kirit } = require('./kirit'); Kirit.lock(); } catch { await shell2('osascript', ['-e', 'tell application "System Events" to keystroke "q" using {control down, command down}']); } }, last: (op) => cloud.last(() => ({ ...phoneState(true), m: { ...macMini(), pend: null, off: op } })) });
  // Uyqu paytida telefon bilan ochilgan Mac, boshqaruv tugagach yana qulflanadi va ekrani o'chadi
  away.onEnd = () => { if (qv.rest && !away.remote.session) qv.dim().catch(() => {}); };
  powerMonitor.on('lock-screen', () => { qv.onLock(); away.onLock(true); }); powerMonitor.on('unlock-screen', () => { qv.onUnlock(!!away.remote.session); away.onLock(false); });
  for (const e of ['on-battery', 'on-ac']) powerMonitor.on(e, () => { setTimeout(() => qv.look().catch(() => {}), 3000); readPower().then(refresh); }); qv.look().catch(() => {}); setInterval(() => qv.look().catch(() => {}), 30000).unref();
  lines = new Lines({ sign: (x) => away.remote.sign(x), ice: away.remote.ice, call: phoneCall, state: () => phoneState(false), changed: refresh });
  phone = phoneApi({ E, API: { ...API, dirOf, refresh, backHome: () => away.back(), clip: readClip, setClip: (t) => clipboard.writeText(t), snap: () => snap(), apps: () => apps(), launch: (p) => launch(p), arrived: (f) => arrived(f), camFile: () => away.kam.take(), faceAdded: () => { if (Notification.isSupported()) new Notification({ title: 'Agentum', body: L('The phone can now open the Mac with your face') }).show(); } }, quv: () => qv, lang: () => E.settings.lang, web: () => web, remote: () => away.remote, home: process.env.AB_UY || app.getPath('home') });
  cloud = new Cloud({ account, store: E.read('bulut.json', {}), save: (v) => E.write('bulut.json', v), state: () => phoneState(true), call: phoneCall, alert: alerts, mini: macMini, hot: () => !!away.remote.session || Date.now() - (lines.lost || 0) < 120000, direct: (d) => lines.has(d), name: HOST, changed: refresh }); cloud.onAsk = () => { show(); win.webContents.send('go', { page: 'settings', set: 'phone' }); };
  account.restore().catch(() => {});
  // Ruxsat Tizim sozlamalarida berilgach, ekrandagi holat o'zi yangilanadi
  let was = ''; setInterval(() => { const c = away.checks(), t = `${c.screen}${c.hands}`; if (t !== was) { was = t; refresh(); } }, 2000);
}

const API = {
  team: () => E.team2(), give: (id, t, w) => E.give(id, t, w), hold: (w, on) => E.hold(w, on),
  leave: () => away.leave(), setThen: (v) => qv.setThen(v), stopPower: () => qv.cancel(), restNow: () => qv.sleep(), awaySet: (o) => { if (typeof o.off === 'boolean') qv.setThen(o.off ? 'off' : ''); return away.set(o); }, unphone: (id) => { away.remote.remove(id); lines.close(id); cloud.remove(id); },
  allowMac: async (k) => {
    const open = (p) => mac && shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?Privacy_${p}`);
    // Avval so'rov yuboriladi: shunda macOS Agentum'ni ro'yxatga o'zi qo'shadi va foydalanuvchi uni qidirib yurmaydi
    if (k === 'screen') { if (mac) await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {}); asked = true; refresh(); return void open('ScreenCapture'); }
    if (k === 'hands') { if (mac) systemPreferences.isTrustedAccessibilityClient(true); return void open('Accessibility'); }
    if (k === 'cam') { if (await Kamera.ask()) return void refresh(); return void open('Camera'); }
    if (k === 'files') { const l = await Promise.all(['desktop', 'documents', 'downloads'].map((d) => fs.promises.readdir(app.getPath(d)).then(() => true, () => false))); const ok = l.every(Boolean); E.write('ruxsat.json', { ...E.read('ruxsat.json', {}), files: ok ? 'ok' : 'no' }); refresh(); if (!ok) open('FilesAndFolders'); return; }
    if (k === 'auto') { const ok = !mac || await new Promise((r) => execFile('osascript', ['-e', 'tell application "System Events" to get name of current user'], { timeout: 90000 }, (e) => r(!e))); E.write('ruxsat.json', { ...E.read('ruxsat.json', {}), auto: ok ? 'ok' : 'no' }); refresh(); if (!ok) open('Automation'); }
  },
  account: async (op, a = {}) => { if (op === 'in') return account.signIn(a.email, a.password); if (op === 'up') return account.signUp(a.email, a.password, a.name); if (op === 'google') return account.signInWith('google'); if (op === 'reset') return account.reset(a.email); if (op === 'out') { for (const l of [...lines.all.values()]) lines.drop(l); cloud.set(false); account.signOut(); } },
  cloud: (op, id) => { if (op === 'on' && !account.user) throw new Error('Sign in first.'); if (op === 'on' || op === 'off') { if (op === 'off') for (const l of [...lines.all.values()]) lines.drop(l); return cloud.set(op === 'on'); } if (op === 'allow' || op === 'deny') return cloud.allow(id, op === 'allow'); },
  apiPresets: () => PRESETS,
  apiModels: (v) => apis.models(v),
  apiSave: async (v) => { const id = await apis.save(v); refresh(); E.tick(); return id; },
  apiUse: (id, on) => E.useApi(id, on),
  apiRemove: (id) => { E.useApi(id, false); apis.remove(id); refresh(); },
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
  E = new Engine({ apis: (apis = new Apis({ store: secret('api.bin') })), home: app.getPath('userData'), work: process.env.AB_WORK, packs, bin: process.env.AB_CLAUDE || 'claude', env: process.env, power: () => pw }); E.on('state', refresh); E.on('notify', note); E.on('accepted', refresh); E.on('notify', (n) => { if (['ready', 'answer'].includes(n.kind)) setTimeout(() => qv?.done(), 1500); });
  await fromOld(); look(); makeWindow(); await E.start(); link(); refresh(); check().catch(() => {});
  try { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'img', 'trayTemplate.png'))); tray.on('click', () => tray.popUpContextMenu(trayMenu())); } catch {}
  globalShortcut.register('Control+Alt+Space', openQuick); nativeTheme.on('updated', refresh);
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(mac ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { label: 'View', submenu: [{ label: 'Home', accelerator: 'CommandOrControl+N', click: () => { show(); win.webContents.send('go', { page: 'home' }); } }, { role: 'togglefullscreen' }] }, { role: 'windowMenu' }]));
  // Oyna ochilib, dvigatel yurgach versiya sog'lom hisoblanadi
  if (UP) { win.webContents.once('did-finish-load', () => setTimeout(() => { UP.ok(); if (UP.back) setUpd({ state: 'error', error: 'The new version did not open, so the earlier one was brought back.' }); }, 6000)); if (win.webContents.isLoading() === false) setTimeout(() => UP.ok(), 6000); setTimeout(lookUpdate, 8000); setInterval(lookUpdate, 4 * 3600e3).unref(); }
  app.on('activate', () => show()); app.on('second-instance', () => show());
});
app.on('window-all-closed', () => { if (!mac) app.quit(); });
app.on('before-quit', () => { quitting = true; }); app.on('will-quit', () => { globalShortcut.unregisterAll(); cloud?.stop(); qv?.stop(); away?.kam.drop(); away?.back(); web?.close(); E?.close(); });
