// "Ketdim" rejimi: Mac uxlamaydi, ekran parda bilan yopiladi, telefon boshqaruvni ola oladi. Electron asosiy jarayoni.
const { BrowserWindow, desktopCapturer, globalShortcut, ipcMain, net, powerMonitor, powerSaveBlocker, screen, session, systemPreferences } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');
const { Remote, Hands } = require('./masofa');
const KEY = 'Control+Alt+U'; const MAC = process.platform === 'darwin', at = (f) => path.join(__dirname, f).replace('app.asar/', 'app.asar.unpacked/');

class Away {
  // busy(): {working, need}; notify(kalit, matn); hold(on): ekranga tegadigan agentlarni to'xtatadi; hands: sinov uchun
  constructor({ store, origins, approve, busy = () => ({ working: 0, need: 0 }), notify = () => {}, hold = () => {}, changed = () => {}, shutdown = () => {}, tr = (x) => x, hands, idle }) {
    Object.assign(this, { busy, notify, hold, changed, shutdown, tr, fake: hands }); this.mode = 'home'; this.opts = { cover: true, off: false }; this.veils = [];
    this.remote = new Remote({ store, origins, approve, idle, state: () => this.mode, changed: () => this.sync(), host: { open: (o, i) => this.open(o, i), close: (w) => this.shut(w), info: () => { const b = screen.getPrimaryDisplay().bounds, c = this.checks(); return { w: b.width, h: b.height, hands: c.hands, screen: c.screen }; } } });
    const mine = (e) => this.win && !this.win.isDestroyed() && e.sender === this.win.webContents;
    ipcMain.on('host:hand', (e, m) => { if (!mine(e) || !this.remote.session) return; const p = this.hands?.take(m); if (p) { this.remote.touch(); this.win.webContents.send('host:back', p); } });
    ipcMain.on('host:gone', (e) => { if (mine(e)) this.remote.close('gone'); });
    ipcMain.on('host:answer', (e, s) => { if (mine(e)) this.wait?.ok(String(s)); }); ipcMain.on('host:fail', (e, s) => { if (mine(e)) this.wait?.no(new Error(String(s))); });
    ipcMain.on('host:dark', (e) => { if (mine(e) && this.mode === 'control' && this.veils.length && !this.black) { this.black = true; this.hands?.send({ k: 'dark', on: 1 }); this.through(); } });
    ipcMain.on('veil:unlock', (e) => { if (this.veils.some((v) => !v.isDestroyed() && v.webContents === e.sender)) this.unlock(); });
    powerMonitor.on('on-battery', () => { if (this.mode !== 'home') this.notify('power', 'The Mac is on battery now.'); }); powerMonitor.on('on-ac', () => { if (this.mode !== 'home') this.notify('power', 'The Mac is on power again.'); });
    powerMonitor.on('suspend', () => this.remote.close('sleep'));
    for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => { if (this.mode !== 'home') this.cover(); });
  }
  // Sinovda ruxsatlar holatini berish mumkin: AB_RUXSAT="screen,hands" (berilganlari)
  checks() { const fake = process.env.AB_RUXSAT; if (fake !== undefined) return { ...this.real(), screen: fake.includes('screen'), hands: fake.includes('hands') }; return this.real(); }
  real() { const phones = this.remote.view().phones; return { power: !powerMonitor.isOnBatteryPower(), online: net.isOnline(), phone: phones.length > 0, phoneName: phones[0]?.name || '', screen: !MAC || systemPreferences.getMediaAccessStatus('screen') === 'granted', hands: !MAC || systemPreferences.isTrustedAccessibilityClient(false) }; }
  view() { return { mode: this.mode, opts: this.opts, checks: this.checks(), remote: this.remote.view() }; }
  set(o) { for (const k of ['cover', 'off']) if (typeof o[k] === 'boolean') this.opts[k] = o[k]; if (this.mode !== 'home') this.cover(); this.changed(); }
  leave() { if (this.mode !== 'home') return; this.mode = 'away'; this.block = powerSaveBlocker.start(MAC ? 'prevent-display-sleep' : 'prevent-app-suspension'); this.cover(); this.sync(); }
  back() { if (this.mode === 'home') return; this.remote.close('back'); this.mode = 'home'; if (this.block !== undefined) powerSaveBlocker.stop(this.block); this.block = undefined; this.clear(); this.through(); this.changed(); }
  // Touch ID bo'lmasa parda olinadi, lekin macOS'ning o'z qulfi yoqiladi: parolni macOS so'raydi
  async unlock() {
    if (this.asking) return; this.asking = true;
    try { if (MAC && systemPreferences.canPromptTouchID()) await systemPreferences.promptTouchID('open this Mac'); else if (MAC) await new Promise((ok, no) => execFile('osascript', ['-e', 'tell application "System Events" to keystroke "q" using {control down, command down}'], (e) => (e ? no(e) : ok()))); else return; this.back(); } catch {} finally { this.asking = false; }
  }
  clear() { for (const v of this.veils) if (!v.isDestroyed()) v.destroy(); this.veils = []; }
  cover() {
    this.clear(); if (!this.opts.cover) return;
    this.veils = screen.getAllDisplays().map((d) => { const w = new BrowserWindow({ ...d.bounds, frame: false, show: false, movable: false, resizable: false, minimizable: false, closable: false, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, backgroundColor: '#08070c', webPreferences: { preload: path.join(__dirname, 'parda-preload.js'), sandbox: true } }); w.setAlwaysOnTop(true, 'screen-saver'); if (MAC) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); w.setContentProtection(true); w.loadFile(path.join(__dirname, 'parda.html')).then(() => { if (!w.isDestroyed()) { this.paint(w); w.show(); } }, () => {}); return w; });
    this.through();
  }
  // Boshqaruv paytida telefondan kelgan bosishlar pardadan pastdagi oynaga o'tishi kerak
  through() {
    // Shunda parda bosilmaydi, uydagi odam uchun tugma o'rniga tezkor tugmalar ishlaydi
    const c = this.mode === 'control'; if (c && !globalShortcut.isRegistered(KEY)) globalShortcut.register(KEY, () => this.unlock()); if (!c) { globalShortcut.unregister(KEY); this.guard = false; this.black = false; }
    // Uydagi odam sichqonchani yuritsa, parda uning bosishini to'sadi. Telefonning har bir bosishi uchun bir lahza ochiladi
    for (const v of this.veils) if (!v.isDestroyed()) { v.setIgnoreMouseEvents(c && !this.guard); if (c && this.black && !this.guard) v.hide(); else if (!v.isVisible()) v.showInactive(); }
  }
  pass(f) { if (!this.guard) return f(); for (const v of this.veils) if (!v.isDestroyed()) v.setIgnoreMouseEvents(true); f(); clearTimeout(this.shutT); this.shutT = setTimeout(() => this.through(), 220); }
  paint(w) { const b = this.busy(), c = this.mode === 'control', t = this.tr; w.webContents.send('veil:view', { title: t(c ? 'Controlled from your phone' : b.working ? 'Agentum is working' : 'All done'), sub: c ? t('Press Control, Option and U to take the Mac back') : b.working ? t(b.working === 1 ? '{} goal in progress' : '{} goals in progress').replace('{}', b.working) : '', button: c ? '' : t(MAC && systemPreferences.canPromptTouchID() ? 'Unlock with Touch ID' : 'Unlock') }); }
  sync() { const c = !!this.remote.session; if (c && this.mode !== 'control') { this.was = this.mode; this.mode = 'control'; this.hold(true); } else if (!c && this.mode === 'control') { this.mode = this.was || 'away'; this.hold(false); } this.through(); for (const v of this.veils) if (!v.isDestroyed()) this.paint(v); this.changed(); }
  // Hamma ish tugaganda dvigatel chaqiradi
  done() { if (this.mode === 'away' && this.opts.off) { this.notify('off', 'Everything is done. The Mac turns off in one minute.'); this.offTimer = setTimeout(() => { if (this.mode === 'away' && this.opts.off && !this.busy().working) this.shutdown(); }, 60000); } }
  start() {
    if (this.fake) { this.helper = null; return (o) => { this.fake(o); if (o.i) setTimeout(() => this.hands?.done(o.i), 5); }; } const h = (this.helper = spawn('/usr/bin/osascript', ['-l', 'JavaScript', at('qol.js')], { stdio: ['pipe', 'pipe', 'ignore'] })); h.on('error', () => this.remote.close('hands')); h.stdin.on('error', () => {});
    h.on('exit', () => { if (this.helper === h && this.remote.session && this.hands && (this.falls = (this.falls || 0) + 1) < 5) { this.hands.wait.clear(); this.hands.send = this.start(); } });
    let b = ''; h.stdout.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { let o = {}; try { o = JSON.parse(b.slice(0, i)); } catch {} b = b.slice(i + 1); if (o.i) this.hands?.done(o.i); if (o.allowed === false) { this.notify('hands', 'Allow Accessibility for Agentum in System Settings.'); this.tell({ warn: 'hands' }); } } });
    return (o) => { if (h.exitCode === null && h.stdin.writable) h.stdin.write(`${JSON.stringify(o)}\n`); };
  }
  tell(o) { if (this.win && !this.win.isDestroyed()) this.win.webContents.send('host:back', o); }
  // Uyda kimdir sichqonchaga tegsa, boshqaruv uzilmaydi: kursorlar ajraladi, parda esa uning bosishini to'sadi
  watch() { clearInterval(this.eye); this.eye = setInterval(() => { const a = !!this.hands?.look(); if (a !== this.apart) { this.apart = a; this.point('apart', a); } if (a !== !!this.guard && this.mode === 'control' && this.veils.length) { this.guard = a; this.through(); } }, 120); }
  // Telefonning alohida kursori: shaffof, bosilmaydigan oyna, hammasidan tepada
  pointer(name) {
    this.unpoint(); const d = screen.getPrimaryDisplay(), w = (this.pt = new BrowserWindow({ ...d.bounds, frame: false, transparent: true, backgroundColor: '#00000000', show: false, focusable: false, resizable: false, movable: false, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, webPreferences: { preload: path.join(__dirname, 'kursor-preload.js'), sandbox: true, backgroundThrottling: false } }));
    w.setIgnoreMouseEvents(true); w.setAlwaysOnTop(true, 'screen-saver', 1); if (MAC) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); w.setContentProtection(true); w.loadFile(path.join(__dirname, 'kursor.html')).then(() => { if (w.isDestroyed()) return; w.webContents.send('kursor', 'name', name); const p = this.hands?.cur || screen.getCursorScreenPoint(); this.point('pos', p); w.showInactive(); }, () => {});
  }
  point(k, v) { const w = this.pt; if (!w || w.isDestroyed()) return; if (k === 'pos') { const b = screen.getPrimaryDisplay().bounds; v = { x: v.x - b.x, y: v.y - b.y }; } w.webContents.send('kursor', k, v); }
  unpoint() { const w = this.pt; this.pt = null; if (w && !w.isDestroyed()) w.destroy(); }
  async open(offer, ice) {
    if (!this.win || this.win.isDestroyed()) {
      const s = session.fromPartition('agentum-host'); s.setPermissionRequestHandler((_w, p, ok) => ok(p === 'media' || p === 'display-capture')); s.setDisplayMediaRequestHandler((_q, ok) => desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then((l) => { const id = String(screen.getPrimaryDisplay().id), v = l.find((x) => x.display_id === id) || l[0]; v ? ok({ video: v }) : ok({}); }, () => ok({})));
      this.win = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, 'host-preload.js'), session: s, sandbox: true, backgroundThrottling: false } }); this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); this.win.webContents.on('will-navigate', (e) => e.preventDefault()); await this.win.loadFile(path.join(__dirname, 'host.html'));
    }
    this.hands = new Hands({ screen: () => screen.getPrimaryDisplay().bounds, pos: () => screen.getCursorScreenPoint(), send: () => {}, act: (f) => this.pass(f), show: (k, v) => this.point(k, v) }); this.falls = 0; this.hands.send = this.start(); this.apart = false;
    // Ekran o'chib qolgan bo'lsa yonadi va boshqaruv tugaguncha o'chmaydi
    if (MAC) execFile('/usr/bin/caffeinate', ['-u', '-t', '2'], () => {}); if (this.awake === undefined) this.awake = powerSaveBlocker.start('prevent-display-sleep'); this.pointer(this.remote.phones[this.remote.session?.phone]?.name || 'Phone');
    return new Promise((ok, no) => { const t = setTimeout(() => this.wait?.no(new Error('The Mac screen did not open in time.')), 20000), end = (f) => (v) => { clearTimeout(t); this.wait = null; f(v); }; this.wait = { ok: end(ok), no: end(no) }; this.win.webContents.send('host:open', { offer, ice }); this.watch(); setTimeout(() => { if (this.mode === 'control' && this.veils.length && this.win && !this.win.isDestroyed()) this.win.webContents.send('host:look'); }, 2500); });
  }
  shut(why) { clearInterval(this.eye); clearTimeout(this.shutT); this.unpoint(); if (this.awake !== undefined) { powerSaveBlocker.stop(this.awake); this.awake = undefined; } this.wait?.no(new Error('Control was closed.')); this.hands?.reset(); this.hands = null; const hp = this.helper; this.helper = null; hp?.stdin.end(); const w = this.win; this.win = null; if (w && !w.isDestroyed()) { w.webContents.send('host:close', why); setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, 600); } }
}
module.exports = { Away };
