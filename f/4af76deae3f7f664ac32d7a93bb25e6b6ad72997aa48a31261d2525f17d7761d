// Tarmoqdan notekis kelgan nuqtalar orasini silliq yuradi
const el = (i) => document.getElementById(i), c = el('c'), b = c.querySelector('b'); let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0, first = true;
function step() { x += (tx - x) * 0.45; y += (ty - y) * 0.45; if (Math.abs(tx - x) + Math.abs(ty - y) < 0.4) { x = tx; y = ty; raf = 0; } else raf = requestAnimationFrame(step); c.style.transform = `translate(${x - 5}px,${y - 4}px)`; const w = b.offsetWidth; b.style.left = x + w + 34 > innerWidth ? `${-w - 2}px` : '23px'; b.style.top = y + 66 > innerHeight ? '-30px' : '26px'; }
window.kursor.on((k, v) => {
  if (k === 'name') el('n').textContent = String(v).slice(0, 24); if (k === 'pos') { tx = v.x; ty = v.y; if (first) { x = tx; y = ty; first = false; } raf ||= requestAnimationFrame(step); }
  if (k === 'click') { const r = el('r'); r.className = ''; void r.offsetWidth; r.className = 'on'; } if (k === 'down' || k === 'up') c.classList.toggle('down', k === 'down');
});
