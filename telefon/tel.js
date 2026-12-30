const $ = (q) => document.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { taklif: 'Reja', kutmoqda: 'Kutmoqda', bajarilmoqda: 'Bajarilmoqda', tekshiruvda: 'Tekshiruvda', tayyor: 'Tayyor', toxtadi: 'To‘xtadi', saqlandi: 'Saqlab qo‘yilgan', topshirildi: 'Topshirildi', birlashtirildi: 'Birlashtirildi', qaytarildi: 'Qaytarildi', bekor: 'Bekor qilindi', javob: 'Javob berildi' };
let S = null, tab = 'jamoa', agent = null, live = false, es, last = {}, sure = '';
const drafts = {};
async function post(url, o) { try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }); return await r.json(); } catch { return { error: T('Mac bilan aloqa yo‘q.') }; } }
let tt; const toast = (t) => { $('#toast').textContent = T(t); $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 4000); };
async function act(name, ...args) { const r = await post('/api/call', { name, args }); if (r.error) toast(r.error); return r; }
const put = (el, h) => { if (last[el.id] !== h) { last[el.id] = h; el.innerHTML = h; return true; } };
const name = (id) => T(S.agents[id]?.name || '—');
const active = (id) => S.tasks.find((t) => t.agent === id && ['bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi'].includes(t.status));
function status(id) {
  if (S.perms.some((p) => p.agent === id)) return ['Ruxsatingizni kutmoqda', 'need'];
  const t = id !== 'c' && active(id);
  if (S.busy[id]) return [t?.status === 'tekshiruvda' ? 'Tekshiruvni kutmoqda' : id === 'c' ? 'Tekshiryapti' : 'Ishlayapti', 'work'];
  if (t?.status === 'tayyor') return ['Tasdig‘ingizni kutmoqda', 'need'];
  if (t?.status === 'toxtadi') return ['To‘xtadi', 'need'];
  return ['Bo‘sh', ''];
}
const permHtml = (p) => `<section class="card ask"><div><b>${name(p.agent)}</b> <span class="sig">${T(p.danger ? 'Ehtiyot bo‘ling: xavfli amal' : 'Ruxsatingiz kerak')}</span></div><code>${esc(p.text)}</code><div class="acts">${p.danger ? `<span class="mute">${T('Ruxsatni faqat Mac’da berasiz.')}</span>` : `<button class="btn" data-do="answer" data-a="${p.id}" data-b="bir">${T('Ruxsat berish')}</button>`}<button class="btn alt" data-do="answer" data-a="${p.id}" data-b="rad">${T('Rad etish')}</button></div></section>`;
function team() {
  const n = S.night;
  return `${S.perms.map(permHtml).join('')}${n ? `<section class="card"><b>${T('Tungi smena')}</b><span class="mute">${n.left}/${n.total} ${T('vazifa')}${n.pct != null ? ` · ${n.pct}%` : ''}${n.note ? `<br>${esc(T(n.note))}` : ''}</span></section>` : ''}
  <div>${Object.keys(S.agents).map((id) => { const [t, k] = status(id), x = active(id); return `<button class="row" data-agent="${id}"><div><b>${name(id)}</b><small class="${k === 'need' ? 'sig' : 'mute'}">${T(t)}${x ? ` · ${esc(x.title.split('\n')[0])}` : ''}</small></div><i class="dot ${k}"></i></button>`; }).join('')}</div>
  ${S.projects.length > 1 ? `<h2>${T('Loyihalar')}</h2><div>${S.projects.map((p) => `<button class="row" data-do="switch" data-a="${esc(p.id)}"><div><b>${esc(p.name)}</b></div>${p.cur ? `<span class="mute">${T('tanlangan')}</span>` : p.need ? '<i class="dot need"></i>' : ''}</button>`).join('')}</div>` : ''}`;
}
function chat() {
  const t = active(agent), out = [];
  for (const m of S.log[agent] || []) out.push(m.type === 'tool' ? `<p class="tool">${esc(m.text.slice(0, 160))}</p>` : `<p class="msg ${{ me: 'me', peer: 'peer', error: 'sig', info: 'mute' }[m.type] || ''}">${esc(m.type === 'text' ? m.text.replace(/\n?\**(XULOSA|SABOQ|ESLAB QOL|XABAR [^:\n]+):.*$/gm, '').trim() : T(m.text))}</p>`);
  let foot = '';
  if (t && agent !== 'c' && !S.busy[agent] && t.status === 'tayyor') foot = `<section class="card"><b>${T('Tayyor')}</b><span class="${t.warn ? 'sig' : 'mute'}">${esc(T(t.note || ''))}</span><div class="acts">${sure === t.id ? `<button class="btn" data-do="merge" data-a="${agent}">${T('Ha, birlashtirish')}</button><button class="btn bare" data-sure="">${T('Yo‘q')}</button>` : `<button class="btn" data-sure="${t.id}">${T('Loyihaga birlashtirish')}</button>`}</div></section>`;
  if (t && !S.busy[agent] && t.status === 'toxtadi') foot = `<section class="card"><b>${T('To‘xtadi')}</b><span class="sig">${esc(T(t.note || ''))}</span><div class="acts">${t.over ? `<button class="btn" data-do="more" data-a="${t.id}">${T('Davom ettirish')}</button>` : ''}<button class="btn alt" data-do="give" data-a="${t.id}">${T('Boshqa agentga berish')}</button></div></section>`;
  return `${out.join('') || `<p class="mute">${T('Hali yozishma yo‘q.')}</p>`}${S.perms.filter((p) => p.agent === agent).map(permHtml).join('')}${foot}${S.busy[agent] ? `<div class="acts"><button class="btn alt" data-do="stop" data-a="${agent}">${T('To‘xtatish')}</button></div>` : ''}`;
}
function tasks() {
  const plan = S.tasks.filter((t) => t.status === 'taklif'), rest = S.tasks.filter((t) => t.status !== 'taklif').slice(-40).reverse(), opts = Object.keys(S.agents).filter((k) => k !== 'c').map((k) => `<option value="${k}">${name(k)}</option>`).join('');
  return `<form class="new" data-form="plan"><textarea class="box" name="goal" rows="2" aria-label="${T('Maqsad')}" placeholder="${T('Maqsadni yozing: vazifalarga bo‘linadi')}"></textarea><button class="btn"${S.busy.c ? ' disabled' : ''}>${T(S.busy.c ? 'Band…' : 'Reja tuzish')}</button></form>
  ${plan.length ? `<section class="card"><b>${T('Reja tayyor')}</b>${plan.map((t, i) => `<p class="msg">${i + 1}. ${esc(t.title)}<br><span class="mute">${name(t.agent)}</span></p>`).join('')}<div class="acts"><button class="btn" data-do="approvePlan">${T('Tasdiqlash va boshlash')}</button><button class="btn bare" data-do="rejectPlan">${T('Rad etish')}</button></div></section>` : ''}
  <form class="new" data-form="add"><input name="title" aria-label="${T('Vazifa')}" placeholder="${T('Yoki bitta vazifa')}"><select name="agent" aria-label="${T('Agentlar')}">${opts}</select><button class="btn alt">${T('Qo‘shish')}</button></form>
  <div>${rest.map((t) => `<div class="row"><div><b>${esc(t.title.split('\n')[0].slice(0, 120))}</b><small class="mute">${name(t.agent)} · ${T(LABEL[t.status] || t.status)}</small></div>${t.status === 'kutmoqda' ? `<button class="btn alt" data-do="start" data-a="${t.id}">${T('Boshlash')}</button>` : t.status === 'saqlandi' ? `<button class="btn alt" data-do="unpark" data-a="${t.id}">${T('Ochish')}</button>` : ''}</div>`).join('') || `<p class="mute">${T('Hali vazifa yo‘q.')}</p>`}</div>`;
}
function pairing(err) {
  put($('#top'), `<span class="mark"><img src="/body.png" alt=""><img src="/star.png" alt=""></span><h1>Agentum</h1>`); $('#composer').hidden = true; put($('#tabs'), '');
  put($('#view'), `<p>${T('Mac’dagi Agentum’da Sozlamalar → Telefon bo‘limini oching va u yerdagi kodni kiriting.')}</p><form class="new" data-form="pair"><input name="code" autocapitalize="none" autocomplete="off" autocorrect="off" aria-label="${T('Kod')}" placeholder="${T('Kod')}"><button class="btn">${T('Ulash')}</button></form>${err ? `<p class="sig">${esc(T(err))}</p>` : ''}`);
}
function render() {
  if (!S) return; LANG = S.lang; document.documentElement.lang = LANG;
  if (agent && !S.agents[agent]) agent = null;
  const v = $('#view'), stick = v.scrollHeight - v.scrollTop - v.clientHeight < 90;
  put($('#top'), `${agent ? `<button data-back aria-label="${T('Orqaga')}">‹ ${T('Orqaga')}</button>` : '<span class="mark"><img src="/body.png" alt=""><img src="/star.png" alt=""></span>'}<h1>${agent ? name(agent) : esc(S.project || 'Agentum')}</h1>${live ? '' : `<span class="sig">${T('Aloqa yo‘q')}</span>`}`);
  const n = S.perms.length;
  put($('#tabs'), agent ? '' : [['jamoa', 'Agentlar'], ['vazifa', 'Vazifalar']].map(([k, l]) => `<button data-tab="${k}" aria-current="${tab === k}">${T(l)}${k === 'jamoa' && n ? ` <span class="n">${n}</span>` : ''}</button>`).join(''));
  $('#tabs').hidden = !!agent; $('#composer').hidden = !agent; $('#cmd').placeholder = T(agent === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifani yozing'); $('#send').setAttribute('aria-label', T('Yuborish')); $('#cmd').setAttribute('aria-label', T('Buyruq'));
  if (v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const old = [...v.querySelectorAll('[name]')].map((i) => [i.name, i.value]);
  if (put(v, !S.project ? `<p>${T('Mac’da loyiha ochilmagan.')}</p>` : agent ? chat() : tab === 'jamoa' ? team() : tasks())) { for (const [k, x] of old) { const i = v.querySelector(`[name="${k}"]`); if (i && x) i.value = x; } if (agent && stick) v.scrollTop = 1e9; }
}
function connect() {
  es?.close(); es = new EventSource('/api/events');
  es.onmessage = (e) => { live = true; S = JSON.parse(e.data); render(); };
  es.onerror = async () => { live = false; if (es.readyState === 2 || !S) { es.close(); const r = await post('/api/call', { name: 'ping', args: [] }); if (r.error === 'ulanmagan') { S = null; return pairing(); } setTimeout(connect, 3000); } render(); };
}
async function pair(code) { const r = await post('/api/pair', { code }); if (r.ok) { last = {}; connect(); } else pairing(r.error); }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; $('#view').scrollTop = 0; render(); }
  else if (d.agent) { agent = d.agent; $('#cmd').value = drafts[agent] || ''; render(); $('#view').scrollTop = 1e9; }
  else if ('back' in d) { drafts[agent] = $('#cmd').value; agent = null; $('#cmd').blur(); render(); $('#view').scrollTop = 0; }
  else if ('sure' in d) { sure = d.sure; render(); }
  else if (d.do) { b.disabled = true; const r = await act(d.do, ...[d.a, d.b].filter((x) => x !== undefined)); sure = ''; if (r.ok && d.do === 'unpark') { agent = r.value; } if (b.isConnected) b.disabled = false; render(); }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'composer') { const t = $('#cmd').value.trim(); if (t && (await act('send', agent, t)).ok) { $('#cmd').value = ''; drafts[agent] = ''; $('#cmd').style.height = ''; } return; }
  const d = Object.fromEntries(new FormData(f)), k = f.dataset.form; document.activeElement.blur();
  if (k === 'pair') return pair(d.code);
  const r = k === 'plan' ? await act('plan', d.goal) : await act('add', d.agent, d.title); if (r.ok) document.querySelectorAll(`[data-form="${k}"] input,[data-form="${k}"] textarea`).forEach((i) => { i.value = ''; }); render();
});
$('#cmd').oninput = (e) => { e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px`; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) connect(); });
const code = location.hash.slice(1); if (code) { history.replaceState(null, '', '/'); pair(code); } else connect();
