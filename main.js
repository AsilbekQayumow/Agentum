const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, globalShortcut, safeStorage, powerSaveBlocker, clipboard, powerMonitor, net, nativeTheme } = require('electron');
const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Core, accountDir } = require('./core');
const { Telegram } = require('./telegram');
const { Bot, COMMANDS } = require('./bot');
const { Night, macPower } = require('./tun');
const { Browser } = require('./brauzer');
const { Phone } = require('./telefon');
const update = require('./yangilash');
const { Account } = require('./hisob');
const { Cloud } = require('./bulut');
const i18n = require('./i18n');
const L = (s) => i18n.T(s, first?.settings.lang || 'en');

let win, tray, first, cur, timer, blocker = null, tg = null, tgState = 'ochiq', tgCode = '', tgName = '', tgStart = false, browser, night, phone = null, cloud, account, told = '', upd = { state: '' };
const cores = new Map(); // loyiha papkasi -> Core
const file = (n) => path.join(app.getPath('userData'), n);
const read = (n, d) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return d; } };
const write = (n, v) => fs.writeFileSync(file(n), JSON.stringify(v), { mode: 0o600 });
const all = () => [...cores.values()];

// Har bir amal {ok, value} yoki {error} qaytaradi: xato matni oynada ko'rinadi
const on = (name, fn) => ipcMain.handle(name, async (_e, ...a) => {
  try { return { ok: true, value: await fn(...a) }; } catch (e) { return { error: e.message || String(e) }; }
});
const need = () => { if (!cur?.project) throw new Error('Avval loyihani oching.'); return cur; };
const packs = path.join(__dirname, 'agentlar').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
const waiting = (c) => c.perms.size + (c.project ? c.project.tasks.filter((t) => t.status === 'tayyor' && !c.busy[t.agent]).length : 0);

function snapshot() {
  return { ...(cur || first).snapshot(), telegram: { state: tgState, code: tgCode, name: tgName, start: tgStart }, account: account.view(), cloudState: (cur || first).cloud || '', version: app.getVersion(), update: upd, phone: phone?.view() || null, cloud: cloud?.view() || null, web: browser?.state() || null, night: night?.view() || null, nightCore: night?.on?.core.project.root,
    projects: all().map((c) => ({ root: c.project.root, name: path.basename(c.project.root), need: waiting(c), busy: Object.values(c.busy).some(Boolean) })) };
}
function push() {
  timer = null; if (!win || win.isDestroyed()) return;
  win.webContents.send('state', snapshot()); phone?.push();
  const n = all().reduce((s, c) => s + waiting(c), 0);
  tray?.setTitle(n ? ` ${n}` : ''); app.dock?.setBadge(n ? String(n) : '');
  // Ish ketayotganda yoki jadval bo'lsa, Mac uxlab qolmasin
  const awake = night?.on || first.settings.away || phone?.streams.size || cloud?.on || all().some((c) => Object.values(c.busy).some(Boolean) || c.project.tasks.some((t) => t.status === 'kutmoqda' && t.startAt));
  if (awake && blocker == null) blocker = powerSaveBlocker.start('prevent-app-suspension');
  if (!awake && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; }
}
const refresh = () => { timer ||= setTimeout(push, 40); };

function show(root, agent) { if (win.isDestroyed()) return; win.show(); win.focus(); if (root && cores.has(root)) { cur = cores.get(root); refresh(); } if (agent) win.webContents.send('go', agent); }
function makeCore() {
  const c = new Core({ home: app.getPath('userData'), bin: process.env.AB_CLAUDE || 'claude', settings: first?.settings, limits: first?.limits, packs });
  c.on('state', () => { refresh(); account?.schedule(c); });
  c.on('reply', (r) => { const m = bot.reply(c, r); if (m) tg?.send(m); });
  c.on('notify', (n) => {
    if (win.isDestroyed()) return; const far = bot.wait.has(`${c.project.root}|${n.agent}`), seen = win.isFocused() && !c.settings.away; if (seen && !far) return;
    const name = path.basename(c.project.root), task = c.active(n.agent);
    if (n.perm || !far) tg?.send({ text: `${name}\n${L(n.title)}\n\n${n.body}${n.danger ? `\n\n${L('Xavfli amal: faqat Mac’da ruxsat berasiz.')}` : ''}`,
      rows: n.perm ? [[...(n.danger ? [] : [[L('Ruxsat berish'), `p:${n.perm}:bir`]]), [L('Rad etish'), `p:${n.perm}:rad`]]] : [[...(task ? [[L('Birlashtirish'), `m:${task.id}`]] : []), [L('Menyu'), 'menu']]] });
    if (seen) return;
    if (!Notification.isSupported()) return;
    const x = new Notification({ title: L(n.title), subtitle: name, body: n.body }); x.on('click', () => show(c.project.root, n.agent)); x.show();
  });
  return c;
}
async function openProject(dir) {
  const c = makeCore(); await c.open(dir); const root = c.project.root;
  if (cores.has(root)) { clearTimeout(c.saving); c.saving = 1; cur = cores.get(root); } else { cores.set(root, c); cur = c; browser.attach(c); if (account.user) account.sync(c, true).catch(() => {}); }
  write('loyihalar.json', { list: [...cores.keys()], cur: root }); refresh();
}

// ---------- Telegram ----------
const bot = new Bot({ cores: all, cur: () => cur, pick: (i) => { if (all()[i]) { cur = all()[i]; refresh(); } }, night: () => night.view(), away: (v) => first.setSettings({ away: v }), L });
const hello = () => ({ text: L('Agentum ulandi. Endi agentlarni shu yerdan boshqarasiz.'), rows: [[[L('Menyu'), 'menu']]] });
function startTelegram(token, chat) {
  tg?.stop(); tgCode = chat ? '' : crypto.randomBytes(4).toString('hex'); tgState = 'aloqa'; tgName = '';
  const me = (tg = new Telegram({ token, chat, code: tgCode, base: process.env.AB_TG || undefined, commands: COMMANDS.map(([command, d]) => ({ command, description: L(d) })),
    onStatus: (s) => { if (tgState !== s && tg === me) { tgState = s; refresh(); } },
    onPair: (id) => { tgCode = ''; saveTelegram(token, id); }, onButton: (d) => bot.button(d), onText: (s, f) => bot.text(s, f) }));
  me.call('getMe', {}).then((u) => { if (tg === me) { tgName = u.username; refresh(); } }).catch(() => {});
  if (!chat) linkTelegram();
}
// Agentum'ga Telegram orqali kirilgan bo'lsa, bot o'sha odamning chatiga darrov ulanadi
function linkTelegram() { const id = account.user?.telegram; if (id && tg && !tg.chat) tg.pair(id, hello()).then((ok) => { tgStart = !ok; refresh(); }); }
function saveTelegram(token, chat) {
  if (!safeStorage.isEncryptionAvailable()) return; // shifrlab bo'lmasa, token faqat xotirada qoladi
  write('telegram.json', { chat, token: safeStorage.encryptString(token).toString('base64') });
}

// ---------- Telefon ----------
// Telefondan faqat shu amallar; xavfli ruxsat Mac'da qoladi
function phoneState() {
  const c = cur || first, s = c.snapshot(), cut = (l) => (l || []).slice(-60).map((m) => ({ type: m.type, text: m.text.slice(0, 4000) }));
  return { lang: s.settings.lang, version: app.getVersion(), update: { state: upd.state, version: upd.version, done: upd.done }, account: account.view().user, project: s.project?.name || '', agents: s.agents, busy: s.busy, night: night.on?.core === c ? night.view() : null, log: Object.fromEntries(Object.keys(s.agents).map((k) => [k, cut(s.log[k])])),
    perms: s.perms.map(({ id, agent, text, danger }) => ({ id, agent, text: text.slice(0, 2000), danger })), tasks: s.tasks.slice(-120).map(({ id, agent, title, status, note, warn, over }) => ({ id, agent, title: title.slice(0, 1500), status, note, warn, over })),
    projects: all().map((x, i) => ({ id: String(i), name: path.basename(x.project.root), need: waiting(x) > 0, cur: x === cur })) };
}
async function phoneCall(name, a) {
  if (name === 'ping' || name === 'hi') return 1;
  if (name === 'update') { doUpdate().catch(() => {}); return; }
  if (name === 'switch') { const c = all()[+a[0]]; if (c) { cur = c; refresh(); } return; }
  if (name === 'answer') { const c = all().find((x) => x.perms.has(a[0])); if (!c) throw new Error('Eskirgan so‘rov'); if (c.perms.get(a[0]).danger && a[1] !== 'rad') throw new Error('Ruxsatni faqat Mac’da berasiz.'); return c.answer(a[0], a[1] === 'bir' ? 'bir' : 'rad'); }
  const m = { send: 'send', add: 'addTask', start: 'start', stop: 'stop', merge: 'merge', plan: 'plan', approvePlan: 'approvePlan', rejectPlan: 'rejectPlan', unpark: 'unpark', give: 'give', more: 'more' }[name]; if (!m) throw new Error('Noma’lum amal');
  const v = await need()[m](...a.slice(0, name === 'add' || name === 'send' ? 2 : 1).map(String)); return ['unpark', 'give', 'plan'].includes(name) ? v : null;
}
async function startPhone() { const d = read('telefon.json', { devices: [] }), x = new Phone({ port: +process.env.AB_PORT || 8790, devices: d.devices, state: phoneState, call: phoneCall, save: (l) => write('telefon.json', { on: true, devices: l }), changed: refresh }); await x.start(); phone = x; write('telefon.json', { on: true, devices: x.devices }); }
// ---------- Tungi smena ----------
const power = async () => ({ ...(process.platform === 'darwin' ? await macPower() : { pct: null, ac: true, lid: false }), heat: powerMonitor.getCurrentThermalState?.() || 'unknown' });
let bye = null;
// Uxlatish yoki o'chirishdan oldin bir daqiqa kutadi, bekor qilsa bo'ladi
function finish(k) {
  if (process.platform !== 'darwin' || !['uxlat', 'ochir'].includes(k)) return;
  bye = { k, at: Date.now() + 60000, t: setTimeout(() => { bye = null; if (all().some((c) => Object.values(c.busy).some(Boolean))) return; k === 'uxlat' ? execFile('pmset', ['sleepnow'], () => {}) : execFile('osascript', ['-e', 'tell application "System Events" to shut down'], () => {}); }, 60000) }; win.webContents.send('bye', { k, at: bye.at });
}
// ---------- Yangilash ----------
const updDir = () => file('yangilash');
async function checkUpdate(loud) {
  if (['yuklanmoqda', 'ornatilmoqda'].includes(upd.state)) return;
  try { if (loud) { upd = { state: 'tekshirilmoqda' }; refresh(); } const u = await update.check(app.getVersion(), { base: process.env.AB_GH }); upd = u ? { state: 'bor', ...u } : { state: loud ? 'yangi' : '' };
    // Yangi versiya haqida bir marta xabar beradi
    if (u && told !== u.version) { told = u.version; if (Notification.isSupported()) { const x = new Notification({ title: `Agentum ${u.version} ${L('chiqdi')}`, body: L('Yangilash uchun bosing') }); x.on('click', () => show()); x.show(); } } }
  catch (e) { upd = { state: loud ? 'xato' : '', error: e.message }; }
  refresh();
}
async function doUpdate() {
  if (upd.state !== 'bor') throw new Error('Yangi versiya yo‘q.'); if (all().some((c) => Object.values(c.busy).some(Boolean)) || night.on) throw new Error('Avval agentlar ishini yakunlang.');
  const u = upd; let p = 0;
  try { upd = { ...u, state: 'yuklanmoqda', done: 0 }; refresh(); const z = await update.download(u, updDir(), (x) => { if (x - p > 0.02) { p = x; upd.done = x; refresh(); } }); upd = { ...u, state: 'ornatilmoqda' }; refresh(); await update.install(z, { version: u.version, dir: updDir(), quit: () => app.quit() }); }
  catch (e) { upd = { ...u, state: 'bor' }; refresh(); throw e; }
}

const inTerminal = (cmd) => execFile('osascript', ['-e', `tell application "Terminal" to do script ${JSON.stringify(cmd)}`, '-e', 'tell application "Terminal" to activate'], () => {});
// Finder'dan ochilganda PATH qisqa bo'ladi: claude, git va gh topilishi uchun terminalnikini olamiz
const loadPath = () => (!app.isPackaged || process.platform !== 'darwin' ? Promise.resolve() : new Promise((ok) => execFile(process.env.SHELL || '/bin/zsh', ['-ilc', 'printf "\\n__P__%s" "$PATH"'], { timeout: 8000 }, (_e, out) => { const m = String(out).match(/__P__(.+)/); if (m) process.env.PATH = [...new Set([...m[1].split(':'), path.join(app.getPath('home'), '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin'])].join(':'); ok(); })));
function wire() {
  on('state', snapshot);
  on('pick', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] }); if (!r.canceled) await openProject(r.filePaths[0]); });
  on('switch', (root) => { if (cores.has(root)) { cur = cores.get(root); write('loyihalar.json', { list: [...cores.keys()], cur: root }); refresh(); } });
  on('closeProject', () => { const c = need(); if (Object.values(c.busy).some(Boolean)) throw new Error("Avval ishlayotgan agentlarni to'xtating."); if (night.on?.core === c) throw new Error('Avval tungi smenani to‘xtating.'); browser.detach(c); account.stop(c); c.close(); cores.delete(c.project.root); cur = all()[0] || null; write('loyihalar.json', { list: [...cores.keys()], cur: cur?.project.root }); refresh(); });
  const pass = { send: 'send', add: 'addTask', remove: 'removeTask', start: 'start', stop: 'stop', diff: 'diff', merge: 'merge', undo: 'undoMerge', discard: 'discard', plan: 'plan', pr: 'pullRequest', choose: 'chooseDebate', command: 'setCommand', stopCmd: 'stopCmd', files: 'files', file: 'file', attach: 'attach', preview: 'preview', memory: 'memory', setMemory: 'setMemory', lessons: 'lessons', setLessons: 'setLessons', give: 'give', park: 'park', unpark: 'unpark', more: 'more', approvePlan: 'approvePlan', rejectPlan: 'rejectPlan', closeDebate: 'closeDebate' };
  for (const [k, m] of Object.entries(pass)) on(k, async (...a) => { const v = await need()[m](...a); return ['add', 'start', 'send'].includes(k) ? null : v; });
  on('debate', (q) => { const p = need().startDebate(q); return Promise.race([p, new Promise((r) => setTimeout(r, 50))]); });
  on('nightCheck', () => night.check(need())); on('nightStart', (o) => night.start(need(), o || {})); on('nightStop', () => night.end(undefined, true)); on('nightSeen', () => { need().project.nightReport = null; cur.changed(); });
  on('byeStop', () => { if (bye) clearTimeout(bye.t); bye = null; });
  on('web', async (op, ...a) => { if (op === 'show') return browser.show(need(), ...a); if (op === 'hide') return browser.hide(); if (['go', 'back', 'reload', 'pick'].includes(op)) return browser[op](...a); });
  on('phone', async (v, id) => { if (v === 'on' && !phone) await startPhone(); if (v === 'off' && phone) { const d = phone.devices; phone.stop(); phone = null; write('telefon.json', { on: false, devices: d }); } if (v === 'code') phone?.newCode(); if (v === 'remove') phone?.remove(id); refresh(); });
  on('account', async (op, ...a) => {
    if (op === 'signIn' || op === 'signUp') { await account[op](...a); all().forEach((c) => account.sync(c, true).catch(() => {})); return; }
    if (op === 'signInWith') { await account.signInWith(a[0]); show(); linkTelegram(); all().forEach((c) => account.sync(c, true).catch(() => {})); return; } if (op === 'cancel') return account.cancel?.();
    if (op === 'reset') return account.reset(a[0]); if (op === 'signOut') { if (cloud.on) { await cloud.drop().catch(() => {}); cloud.active = 0; cloud.asking = []; } return account.signOut(); } if (op === 'remove') { if (cloud.on) cloud.set(false); await cloud.drop().catch(() => {}); await account.remove(a[0]); all().forEach((c) => { c.project.owner = null; c.cloud = ''; c.changed(); }); return; }
    if (op === 'sync') { await account.sync(need(), true); return; } if (['projects', 'chat', 'forget'].includes(op)) return account[op](a[0]);
  });
  on('cloud', (op, id) => { if (op === 'on' && !account.user) throw new Error('Avval akkauntga kiring.'); if (op === 'on' || op === 'off') return cloud.set(op === 'on'); if (op === 'allow' || op === 'deny') return cloud.allow(id, op === 'allow'); if (op === 'remove') return cloud.remove(id); });
  on('checkUpdate', () => checkUpdate(true)); on('update', doUpdate);
  on('exec', (k, c, t) => { const p = need().exec(k, c, t); return Promise.race([p.then(() => null), new Promise((r) => setTimeout(r, 50))]); });
  on('answer', (id, v) => all().find((c) => c.perms.has(id))?.answer(id, v));
  on('settings', (s) => { (cur || first).setSettings(s); refresh(); });
  on('copy', (t) => clipboard.writeText(String(t)));
  on('check', async () => {
    await loadPath();
    const ver = (bin) => new Promise((ok) => execFile(bin, ['--version'], { timeout: 15000 }, (e, out) => ok(e ? '' : String(out).trim().split('\n')[0].slice(0, 60))));
    const [git, claude] = await Promise.all([ver('git'), ver(first.bin)]);
    const [one, two] = claude ? await Promise.all([first.auth(1), first.auth(2)]) : [];
    return { git, claude, one: one?.state === 'kirgan' ? one.email || '✓' : '', two: two?.state === 'kirgan' ? two.email || '✓' : '' };
  });
  on('install', (k) => { const c = { git: 'xcode-select --install', claude: 'curl -fsSL https://claude.ai/install.sh | bash' }[k]; if (c) inTerminal(c); });
  // Xavfsiz sinash uchun kichik sayt
  on('sample', async () => {
    const d = path.join(app.getPath('home'), 'Agentum-sinov');
    if (!fs.existsSync(path.join(d, '.git'))) {
      if (fs.existsSync(d) && fs.readdirSync(d).length) throw new Error('Agentum-sinov papkasi band.');
      fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width">\n  <title>Sample site</title>\n  <link rel="stylesheet" href="uslub.css">\n</head>\n<body>\n  <h1>Hello!</h1>\n  <p>This is a sample site for Agentum.</p>\n</body>\n</html>\n');
      fs.writeFileSync(path.join(d, 'uslub.css'), 'body {\n  font-family: system-ui, sans-serif;\n  max-width: 640px;\n  margin: 80px auto;\n  padding: 0 20px;\n}\n');
      await first.git(d, 'init', '-q'); await first.git(d, 'add', '-A'); await first.git(d, ...(await first.who(d)), 'commit', '-q', '-m', 'Boshlanish');
    }
    await openProject(d);
  });
  on('auth', (n) => first.auth(n === 2 ? 2 : 1));
  on('folder', () => shell.openPath(need().project.root));
  on('dictate', () => { if (process.platform === 'darwin') Menu.sendActionToFirstResponder('startDictation:'); });
  on('link', (u) => { if (/^https:\/\/github\.com\//.test(u)) shell.openExternal(u); });
  on('telegram', (token) => {
    if (!token) { tg?.stop(); tg = null; tgState = 'ochiq'; tgCode = ''; fs.rmSync(file('telegram.json'), { force: true }); refresh(); return; }
    token = String(token).trim(); if (!/^\d{5,}:[\w-]{20,}$/.test(token)) throw new Error('Bot tokeni noto‘g‘ri.');
    startTelegram(token, null); refresh();
  });
  // Login va Figma ulanishi Claude Code'ning o'zida, Terminal'da o'tadi: ilova parol va tokenni ko'rmaydi
  const terminal = (n, args) => { const d = accountDir(n === 2 ? 2 : 1); const cmd = `${d ? `CLAUDE_CONFIG_DIR='${d.replace(/'/g, "'\\''")}' ` : ''}claude ${args}`; inTerminal(cmd); };
  on('login', (n) => terminal(n, 'auth login'));
  on('figma', (n) => terminal(n, 'mcp add --scope user --transport http figma https://mcp.figma.com/mcp'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  await loadPath();
  // 0.3 (Agent boshqaruv) sozlamalarini ko'chirish
  for (const n of ['Agent boshqaruv', 'agent-boshqaruv']) for (const f of ['sozlamalar.json', 'loyihalar.json']) {
    const from = path.join(app.getPath('appData'), n, f);
    if (fs.existsSync(from) && !fs.existsSync(file(f))) { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.copyFileSync(from, file(f)); }
  }
  if (!app.isPackaged) app.dock?.setIcon(path.join(__dirname, 'img', 'icon.png'));
  let kept = null; const f = 'akkaunt.json';
  account = new Account({ config: process.env.AB_FB ? { apiKey: 'demo', projectId: process.env.AB_FB, google: true, telegram: 'http://127.0.0.1:9' } : require('./hisob.json'), auth: process.env.AB_FB && 'http://127.0.0.1:9099', db: process.env.AB_FB && 'http://127.0.0.1:8085', open: (u) => (process.env.AB_FB ? fs.writeFileSync(file('havola.txt'), u) : shell.openExternal(u)), lang: () => first.settings.lang, changed: () => refresh(),
    store: { get: () => { try { const s = read(f); return s ? { user: s.user, refresh: safeStorage.decryptString(Buffer.from(s.refresh, 'base64')) } : kept; } catch { return kept; } }, set: (v) => { kept = v; if (!v) return fs.rmSync(file(f), { force: true }); if (safeStorage.isEncryptionAvailable()) write(f, { user: v.user, refresh: safeStorage.encryptString(v.refresh).toString('base64') }); } } });
  first = makeCore(); wire();
  cloud = new Cloud({ account, store: read('bulut.json', {}), save: (v) => write('bulut.json', v), state: phoneState, call: phoneCall, name: require('os').hostname().replace(/\.local$/, ''), changed: refresh, ...(process.env.AB_FB ? { fast: 300, slow: 600 } : {}) });
  cloud.onAsk = (d) => { if (win.isFocused() || !Notification.isSupported()) return; const x = new Notification({ title: L('Yangi telefon ulanmoqchi'), body: `${d.name}: ${d.code}` }); x.on('click', () => show()); x.show(); }; const back = update.opened(updDir());
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 940, minHeight: 620, title: 'Agentum', show: false,
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 12, y: 20 }, backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1b23' : '#ffffff',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  browser = new Browser(win, refresh);
  night = new Night({ power, online: () => net.isOnline(), finish, changed: refresh, tr: L, report: (t) => tg?.send(t), every: +process.env.AB_TUN || 60000 });
  powerMonitor.on?.('thermal-state-change', () => night.beat()); powerMonitor.on('on-battery', () => night.beat()); powerMonitor.on('on-ac', () => night.beat());
  win.once('ready-to-show', () => win.show());
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  try { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'img', 'trayTemplate.png'))); tray.on('click', () => show()); } catch {}
  try { globalShortcut.register('Control+Alt+Space', () => (win.isFocused() ? win.hide() : show())); } catch {}
  const old = read('loyihalar.json', { list: [] });
  for (const d of process.env.AB_LOYIHA ? process.env.AB_LOYIHA.split(':') : old.list || []) await openProject(d).catch(() => {});
  if (cores.has(old.cur)) cur = cores.get(old.cur);
  const t = read('telegram.json'); if (t?.token) try { startTelegram(safeStorage.decryptString(Buffer.from(t.token, 'base64')), t.chat); } catch {}
  if (read('telefon.json')?.on) await startPhone().catch(() => {});
  if (back) upd = { state: 'xato', error: back }; else setTimeout(() => app.isPackaged && checkUpdate(), 5000); setInterval(() => app.isPackaged && checkUpdate(), 2 * 3600000);
  setInterval(() => all().forEach((c) => c.tick()), 15000);
  account.restore().then((ok) => ok && all().forEach((c) => account.sync(c, true).catch(() => {}))); setInterval(() => { if (account.user && win.isFocused()) all().forEach((c) => account.sync(c, true).catch(() => {})); }, 120000);
  win.loadFile('index.html');
});
app.on('second-instance', () => show());
app.on('activate', () => show());
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { tg?.stop(); cloud?.stop(); phone?.stop(); browser?.close(); if (bye) clearTimeout(bye.t); all().forEach((c) => c.close()); });
