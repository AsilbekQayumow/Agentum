const $ = (i) => document.getElementById(i);
window.veil.on((o) => { $('t').textContent = o.title; $('s').textContent = o.sub; $('b').textContent = o.button; $('b').hidden = !o.button; });
$('b').onclick = () => window.veil.unlock();
