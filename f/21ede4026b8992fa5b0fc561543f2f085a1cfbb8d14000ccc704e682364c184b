// Mac kamerasi telefonga: faqat barmoq izi bilan ochiladi. Yashirin ko'rib bo'lmaydi: ekranda yozuv va to'xtatish tugmasi turadi, yashil chiroq yonadi
const { BrowserWindow, Notification, ipcMain, screen, session, systemPreferences } = require('electron'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'); const MAC = process.platform === 'darwin';
class Kamera {
  constructor({ tr = (x) => x, note = () => {}, gone = () => {}, changed = () => {} }) {
    Object.assign(this, { tr, note, gone, changed }); this.again = new Map(); this.n = 0; const on = (k, f) => ipcMain.on(`kam:${k}`, (e, v) => { if (this.win && !this.win.isDestroyed() && e.sender === this.win.webContents) f(v); });
    on('answer', (v) => this.wait?.ok(String(v))); on('fail', (v) => this.wait?.no(new Error(String(v)))); on('gone', () => this.gone('gone')); on('log', (t) => this.note(`kamera ${t}`)); on('restarted', (v) => { const w = this.again.get(v.i); this.again.delete(v.i); if (w) v.error ? w.no(new Error(v.error)) : w.ok(String(v.answer)); });
    on('mic', (v) => { this.mic = !!v; this.paint(); this.changed(); }); on('piece', (b) => { if (!this.rec) return; b = Buffer.from(b); this.rec.size += b.length; if (this.rec.size > 6e8) return; fs.appendFileSync(this.rec.f, b); }); on('rec', (v) => this.record(v));
    ipcMain.on('kambelgi', (e) => { if (this.badge && !this.badge.isDestroyed() && e.sender === this.badge.webContents) this.gone('stopped'); });
  }
  static access() { const g = (k) => (MAC ? systemPreferences.getMediaAccessStatus(k) : 'granted'); return { cam: g('camera'), mic: g('microphone') }; }
  static async ask() { if (!MAC) return true; const c = await systemPreferences.askForMediaAccess('camera'); await systemPreferences.askForMediaAccess('microphone'); return c; }
  record(v) { if (v?.on) { this.drop(); this.rec = { f: path.join(os.tmpdir(), `agentum-${crypto.randomBytes(6).toString('hex')}.${v.ext === 'mp4' ? 'mp4' : 'webm'}`), size: 0 }; fs.writeFileSync(this.rec.f, '', { mode: 0o600 }); } else if (this.rec) { this.ready = this.rec; this.rec = null; } this.paint(); }
  // Yozuv telefonga to'liq yetgachgina Mac'dan o'chadi: aloqa uzilsa, qaytadan olinadi
  take() { const r = this.ready; if (!r) throw new Error('There is no recording yet.'); const d = new Date(), z = (n) => String(n).padStart(2, '0'); return { f: r.f, name: `Mac ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}${path.extname(r.f)}`, end: (hammasi) => { if (!hammasi) return; fs.rmSync(r.f, { force: true }); if (this.ready === r) this.ready = null; } }; }
  drop() { for (const r of [this.rec, this.ready]) if (r) fs.rmSync(r.f, { force: true }); this.rec = this.ready = null; }
  async open(offer, ice, phone) {
    if (MAC && Kamera.access().cam !== 'granted') { if (Kamera.access().cam === 'not-determined') Kamera.ask().catch(() => {}); throw new Error('Allow the camera for Agentum on the Mac: Settings, Phone.'); }
    this.shut(); const s = session.fromPartition('agentum-kamera'); s.setPermissionRequestHandler((_w, p, ok) => ok(p === 'media')); s.setPermissionCheckHandler((_w, p) => p === 'media'); this.phone = phone; this.mic = false;
    const w = (this.win = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, 'host-preload.js'), additionalArguments: ['--agentum-kamera'], session: s, sandbox: true, backgroundThrottling: false } })); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('render-process-gone', () => this.gone('gone')); await w.loadFile(path.join(__dirname, 'host.html')); this.sign();
    if (Notification.isSupported()) new Notification({ title: 'Agentum', body: `${this.tr('The camera is watched from the phone')}: ${phone}` }).show();
    return new Promise((ok, no) => { const t = setTimeout(() => this.wait?.no(new Error('The camera did not open in time.')), 20000), end = (f) => (v) => { clearTimeout(t); this.wait = null; f(v); }; this.wait = { ok: end(ok), no: end(no) }; w.webContents.send('kam:open', { offer, ice }); });
  }
  restart(offer) { const i = ++this.n; return new Promise((ok, no) => { const t = setTimeout(() => { this.again.delete(i); no(new Error('The connection did not open in time.')); }, 8000), end = (f) => (v) => { clearTimeout(t); f(v); }; this.again.set(i, { ok: end(ok), no: end(no) }); this.win?.webContents.send('kam:restart', { i, offer }); }); }
  sign() {
    const a = screen.getPrimaryDisplay().workArea, W = 460, b = (this.badge = new BrowserWindow({ x: Math.round(a.x + (a.width - W) / 2), y: a.y + 10, width: W, height: 60, frame: false, transparent: true, backgroundColor: '#00000000', show: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, webPreferences: { preload: path.join(__dirname, 'kamera-preload.js'), sandbox: true } }));
    b.setAlwaysOnTop(true, 'screen-saver', 2); if (MAC) b.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); b.loadFile(path.join(__dirname, 'kamera.html')).then(() => { if (!b.isDestroyed()) { this.paint(); b.showInactive(); } }, () => {});
  }
  paint() { const b = this.badge; if (b && !b.isDestroyed()) b.webContents.send('belgi', { title: this.tr(this.rec ? 'The phone is recording the camera' : this.mic ? 'The phone sees the camera and hears the sound' : 'The camera is watched from the phone'), stop: this.tr('Stop'), rec: !!this.rec }); }
  shut(why = '') { this.wait?.no(new Error('The camera was closed.')); this.mic = false; if (this.rec) this.record({}); for (const k of ['badge', 'win']) { const w = this[k]; this[k] = null; if (!w || w.isDestroyed()) continue; if (k === 'badge') w.destroy(); else { w.webContents.send('kam:close', why); setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, 600); } } }
}
module.exports = { Kamera };
