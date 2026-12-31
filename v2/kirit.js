// Sichqoncha va klaviatura: macOS'ning CoreGraphics funksiyalari ilovaning o'z ichidan chaqiriladi (alohida dastur yo'q).
// Shuning uchun ruxsat Agentum'niki, kechikish yo'q va ishga tushishni kutish shart emas. Haqiqiy macOS'da sinov/mac-jonli.js tekshiradi
const path = require('path'); const FL = { shift: 0x20000, ctrl: 0x40000, alt: 0x80000, cmd: 0x100000 }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Kirit {
  constructor({ log = () => {} } = {}) {
    const k = require(path.join(__dirname, 'koffi', 'koffi.node')), F = '/System/Library/Frameworks/', A = k.load(`${F}ApplicationServices.framework/ApplicationServices`), C = k.load(`${F}CoreFoundation.framework/CoreFoundation`); if (!Kirit.P) Kirit.P = k.struct('CGPoint', { x: 'double', y: 'double' });
    this.log = log; this.f = { src: A.func('void* CGEventSourceCreate(int32_t)'), hush: A.func('void CGEventSourceSetLocalEventsSuppressionInterval(void*, double)'), mouse: A.func('void* CGEventCreateMouseEvent(void*, uint32_t, CGPoint, uint32_t)'), key: A.func('void* CGEventCreateKeyboardEvent(void*, uint16_t, bool)'), wheel: A.func('void* CGEventCreateScrollWheelEvent2(void*, uint32_t, uint32_t, int32_t, int32_t, int32_t)'), text: A.func('void CGEventKeyboardSetUnicodeString(void*, unsigned long, const uint16_t*)'), int: A.func('void CGEventSetIntegerValueField(void*, uint32_t, int64_t)'), flags: A.func('void CGEventSetFlags(void*, uint64_t)'), post: A.func('void CGEventPost(uint32_t, void*)'), warp: A.func('int32_t CGWarpMouseCursorPosition(CGPoint)'), tie: A.func('int32_t CGAssociateMouseAndMouseCursorPosition(uint32_t)'), pre: A.func('bool CGPreflightPostEventAccess()'), main: A.func('uint32_t CGMainDisplayID()'), dark: A.func('int32_t CGSetDisplayTransferByFormula(uint32_t, float, float, float, float, float, float, float, float, float)'), light: A.func('void CGDisplayRestoreColorSyncSettings()'), rel: C.func('void CFRelease(void*)') };
    this.s = this.f.src(1); if (this.s) this.f.hush(this.s, 0); this.last = null; this.q = Promise.resolve();
  }
  get allowed() { return !!this.f.pre(); }
  put(e, o = {}) { if (!e) return; if (o.n) this.f.int(e, 1, o.n); if (o.mods) this.f.flags(e, o.mods.reduce((a, m) => a | FL[m], 0)); this.f.post(0, e); this.f.rel(e); }
  move(p, drag) { const e = this.f.mouse(this.s, drag ? 6 : 5, { x: p.x, y: p.y }, 0), l = this.last || p; if (e) { this.f.int(e, 4, Math.round(p.x - l.x)); this.f.int(e, 5, Math.round(p.y - l.y)); } this.last = { x: p.x, y: p.y }; this.put(e, drag ? { n: 1 } : {}); }
  tap(p, right, n, mods) { const b = right ? 1 : 0, at = { x: p.x, y: p.y }; return (async () => { this.put(this.f.mouse(this.s, right ? 3 : 1, at, b), { n, mods }); await wait(18); this.put(this.f.mouse(this.s, right ? 4 : 2, at, b), { n, mods }); })(); }
  // Buyruqlar navbat bilan bajariladi, done(o) har biridan keyin chaqiriladi
  send(o, done = () => {}) { this.q = this.q.then(() => this.act(o)).catch((e) => this.log(`kirit: ${e.message}`)).then(() => done(o)); }
  async act(o) {
    if (o.k === 'move') return this.move(o, o.drag);
    if (o.k === 'click') { this.move(o); await wait(12); if (o.n === 2 && !o.again) { await this.tap(o, o.btn === 'right', 1, o.mods); await wait(40); } await this.tap(o, o.btn === 'right', o.n, o.mods); }
    if (o.k === 'down') { this.move(o); await wait(12); this.put(this.f.mouse(this.s, 1, { x: o.x, y: o.y }, 0), { n: 1 }); } if (o.k === 'up') this.put(this.f.mouse(this.s, 2, { x: o.x, y: o.y }, 0), { n: 1 });
    if (o.k === 'wheel') { if (o.back || !this.last || Math.abs(this.last.x - o.x) + Math.abs(this.last.y - o.y) > 2) { this.move(o); await wait(8); } const e = this.f.wheel(this.s, 0, 2, o.dy, o.dx, 0); if (e) this.f.int(e, 88, 1); this.put(e, { mods: o.mods }); }
    if (o.k === 'key') { for (const d of [true, false]) { this.put(this.f.key(this.s, o.c, d), { mods: o.mods }); await wait(8); } }
    // Istalgan til va belgi: klaviatura tartibiga bog'liq emas, qo'shimcha ruxsat ham kerak emas
    if (o.k === 'text') for (const c of o.s.match(/[\s\S]{1,16}(?![\udc00-\udfff])/g) || []) { const u = Uint16Array.from([...Array(c.length)].map((_, i) => c.charCodeAt(i))); for (const d of [true, false]) { const e = this.f.key(this.s, 0, d); this.f.text(e, u.length, u); this.put(e, { mods: [] }); } await wait(6); }
    if (o.k === 'dark') o.on ? this.f.dark(this.f.main(), 0, 0, 1, 0, 0, 1, 0, 0, 1) : this.f.light();
    if (o.back) { await wait(30); this.f.warp({ x: o.back.x, y: o.back.y }); this.f.tie(1); this.last = o.back; }
  }
  // Mac'ni qulflash: menyudagi "Lock Screen" bilan bir xil, ruxsat so'ramaydi. Ochilmasa, Control+Command+Q bosiladi
  static lock() { const k = require(path.join(__dirname, 'koffi', 'koffi.node')); k.load('/System/Library/PrivateFrameworks/login.framework/Versions/Current/login').func('int SACLockScreenImmediate()')(); }
  stop() { try { this.f.light(); if (this.s) this.f.rel(this.s); } catch {} this.s = null; }
}
module.exports = { Kirit };
