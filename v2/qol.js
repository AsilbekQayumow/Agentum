// osascript -l JavaScript qol.js : stdin'dan qatorma-qator JSON oladi va sichqoncha, klaviaturani yuritadi. Faqat macOS.
ObjC.import('Cocoa'); ObjC.import('CoreGraphics');
var F = { cmd: 0x100000, shift: 0x20000, ctrl: 0x40000, alt: 0x80000 }, TAP = 0;
function flags(m) { return (m || []).reduce(function (a, k) { return a | F[k]; }, 0); }
function mouse(type, o, btn, n, m) { var e = $.CGEventCreateMouseEvent($(), type, $.CGPointMake(o.x, o.y), btn); if (n) $.CGEventSetIntegerValueField(e, 1, n); if (m && m.length) $.CGEventSetFlags(e, flags(m)); $.CGEventPost(TAP, e); }
function key(c, m) { [true, false].forEach(function (d) { var e = $.CGEventCreateKeyboardEvent($(), c, d); $.CGEventSetFlags(e, flags(m)); $.CGEventPost(TAP, e); }); }
function warp(p) { $.CGWarpMouseCursorPosition($.CGPointMake(p.x, p.y)); $.CGAssociateMouseAndMouseCursorPosition(1); }
var SE = null;
function act(o) {
  var r = o.btn === 'right';
  if (o.k === 'move') mouse(o.drag ? 6 : 5, o, 0);
  else if (o.k === 'click') for (var i = 1; i <= o.n; i++) { mouse(r ? 3 : 1, o, r ? 1 : 0, i, o.mods); mouse(r ? 4 : 2, o, r ? 1 : 0, i, o.mods); }
  else if (o.k === 'down') mouse(1, o, 0, 1); else if (o.k === 'up') mouse(2, o, 0, 1);
  else if (o.k === 'wheel') { if (o.back) warp(o); $.CGEventPost(TAP, $.CGEventCreateScrollWheelEvent($(), 0, 2, o.dy, o.dx)); }
  else if (o.k === 'key') key(o.c, o.mods);
  else if (o.k === 'text') { SE = SE || Application('System Events'); SE.keystroke(o.s); }
  // Ekran jismonan qorayadi, telefonga ketayotgan tasvir esa o'zgarmaydi. Yordamchi yopilsa, macOS o'zi tiklaydi
  else if (o.k === 'dark') { if (o.on) $.CGSetDisplayTransferByFormula($.CGMainDisplayID(), 0, 0, 1, 0, 0, 1, 0, 0, 1); else $.CGDisplayRestoreColorSyncSettings(); }
  if (o.back) { delay(0.03); warp(o.back); }
}
function say(o) { $.NSFileHandle.fileHandleWithStandardOutput.writeData($(JSON.stringify(o) + '\n').dataUsingEncoding(4)); }
function run() {
  say({ ready: true, allowed: !!$.CGPreflightPostEventAccess() });
  var h = $.NSFileHandle.fileHandleWithStandardInput, b = '';
  for (;;) {
    var d = h.availableData; if (d.length == 0) return; b += ObjC.unwrap($.NSString.alloc.initWithDataEncoding(d, 4)) || ''; var i;
    while ((i = b.indexOf('\n')) >= 0) { var l = b.slice(0, i); b = b.slice(i + 1); if (l) { var m = {}; try { m = JSON.parse(l); act(m); } catch (e) { say({ error: String(e) }); } if (m.i) say({ i: m.i }); } }
  }
}
