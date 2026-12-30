const $ = (q) => document.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { kutmoqda: 'Kutmoqda', bajarilmoqda: 'Bajarilmoqda', tekshiruvda: 'Tekshiruvda', tayyor: 'Tayyor', toxtadi: 'To‘xtadi', saqlandi: 'Saqlab qo‘yilgan', topshirildi: 'Topshirildi', birlashtirildi: 'Birlashtirildi', qaytarildi: 'Qaytarildi', bekor: 'Bekor qilindi', javob: 'Javob berildi' };
let S = null, tab = 'team', agent = null, live = false, es, last = {}, sure = '', mode = 'goal', boot = '', hush = '';
const drafts = {};
async function post(url, o) { try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }); return await r.json(); } catch { return { error: 'Mac bilan aloqa yo‘q.' }; } }
let tt; const toast = (t) => { $('#toast').textContent = T(t); $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 4000); };
const CLOUD = typeof BULUT !== 'undefined'; // internet orqali yoki shu Wi-Fi'dagi Mac'dan
async function act(name, ...args) { const r = CLOUD ? await BULUT.call(name, args) : await post('/api/call', { name, args }); if (r.error) toast(r.error); return r; }
const put = (el, h) => { if (last[el.id] !== h) { last[el.id] = h; el.innerHTML = h; return true; } };
const name = (id) => T(S.agents[id]?.name || '—'), iconOf = (id) => PACK[S.agents[id]?.pack] || 'bot';
const ib = (icon, label, o = '', cls = '') => `<button class="ib ${cls}" aria-label="${esc(T(label))}" ${o}>${ic(icon, 21)}</button>`;
const btn = (label, o, cls = '', icon) => `<button class="btn ${cls}" ${o}>${icon ? ic(icon, 17) : ''}${T(label)}</button>`;
const active = (id) => S.tasks.find((t) => t.agent === id && ['bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi'].includes(t.status));
function status(id) {
  if (S.perms.some((p) => p.agent === id)) return ['Ruxsatingizni kutmoqda', 'need'];
  const t = id !== 'c' && active(id);
  if (S.busy[id]) return [t?.status === 'tekshiruvda' ? 'Tekshiruvni kutmoqda' : id === 'c' ? 'Tekshiryapti' : 'Ishlayapti', 'work'];
  if (t?.status === 'tayyor') return ['Tasdig‘ingizni kutmoqda', 'need'];
  if (t?.status === 'toxtadi') return ['To‘xtadi', 'need'];
  return ['', ''];
}
const permHtml = (p) => `<section class="card ask"><b>${ic(p.danger ? 'ban' : 'shield', 17)}${name(p.agent)}</b><code>${esc(p.text)}</code><div class="acts">${p.danger ? `<span class="mute">${T('Ruxsatni faqat Mac’da berasiz.')}</span>` : btn('Ruxsat berish', `data-do="answer" data-a="${p.id}" data-b="bir"`)}${btn('Rad etish', `data-do="answer" data-a="${p.id}" data-b="rad"`, 'alt')}</div></section>`;
function team() {
  const n = S.night;
  return `${S.perms.map(permHtml).join('')}${n ? `<section class="card"><b>${ic('moon', 17)}${T('Tungi smena')}</b><span class="mute">${n.total - n.left}/${n.total}${n.pct != null ? `, ${n.pct}%` : ''}${n.note ? `. ${esc(T(n.note))}` : ''}</span></section>` : ''}
  <div>${Object.keys(S.agents).map((id) => { const [t, k] = status(id), x = active(id), sub = [T(t), x && esc(x.title.split('\n')[0])].filter(Boolean).join(': '); return `<button class="row" data-agent="${id}">${ic(iconOf(id), 22)}<div><b>${name(id)}</b>${sub ? `<small class="${k === 'need' ? 'sig' : ''}">${sub}</small>` : ''}</div>${k ? `<span class="st ${k}">${ic('star', 13)}</span>` : ''}</button>`; }).join('')}</div>`;
}
function chat() {
  const t = active(agent), out = [], l = S.log[agent] || [];
  for (let i = 0; i < l.length; i++) { const m = l[i]; if (m.type === 'tool') { let n = 1; while (l[i + 1]?.type === 'tool') { i++; n++; } out.push(`<p class="tool">${ic('wrench', 15)}${T('Amallar')}: ${n}</p>`); } else out.push(`<p class="msg ${{ me: 'me', peer: 'peer', error: 'sig', info: 'mute' }[m.type] || ''}">${esc(m.type === 'text' ? m.text.replace(/\n?\**(XULOSA|SABOQ|ESLAB QOL|XABAR [^:\n]+):.*$/gm, '').trim() : T(m.text))}</p>`); }
  let foot = '';
  if (t && agent !== 'c' && !S.busy[agent] && t.status === 'tayyor') foot = `<section class="card"><b>${ic(t.warn ? 'ban' : 'check', 17)}${T(t.note || 'Tayyor')}</b><div class="acts">${sure === t.id ? btn('Ha, birlashtirish', `data-do="merge" data-a="${agent}"`, '', 'git-merge') + btn('Yo‘q', 'data-sure=""', 'alt') : btn('Birlashtirish', `data-sure="${t.id}"`, '', 'git-merge')}</div></section>`;
  if (t && !S.busy[agent] && t.status === 'toxtadi') foot = `<section class="card ask"><b>${ic('ban', 17)}${T('To‘xtadi')}</b><span>${esc(T(t.note || ''))}</span><div class="acts">${t.over ? btn('Davom ettirish', `data-do="more" data-a="${t.id}"`) : btn('Boshqa agentga berish', `data-do="give" data-a="${t.id}"`, '', 'arrow-right-left')}</div></section>`;
  return `${out.join('') || `<p class="mute">${T('Hali yozishma yo‘q.')}</p>`}${S.perms.filter((p) => p.agent === agent).map(permHtml).join('')}${foot}`;
}
function tasks() {
  const plan = S.tasks.filter((t) => t.status === 'taklif'), rest = S.tasks.filter((t) => t.status !== 'taklif').slice(-40).reverse(), M = mode === 'goal' ? 'Nima qurmoqchisiz? Vazifalarga bo‘lib beriladi' : 'Bitta agentga bitta vazifa';
  return `<form class="compose" data-form="new"><textarea name="text" rows="2" aria-label="${T(M)}" placeholder="${T(M)}"></textarea><div class="bar"><div class="seg">${[['goal', 'target', 'Maqsad'], ['task', 'check', 'Vazifa']].map(([k, i, l]) => `<button type="button" data-mode="${k}" aria-pressed="${mode === k}" aria-label="${T(l)}">${ic(i, 19)}</button>`).join('')}</div>${mode === 'task' ? `<select name="agent" aria-label="${T('Agentlar')}">${Object.keys(S.agents).filter((k) => k !== 'c').map((k) => `<option value="${k}">${name(k)}</option>`).join('')}</select>` : '<span class="sp"></span>'}<button class="ib send" aria-label="${T('Yuborish')}"${mode === 'goal' && S.busy.c ? ' disabled' : ''}>${ic('arrow-up', 21)}</button></div></form>
  ${plan.length ? `<section class="card"><b>${T('Reja tayyor')}</b><ol>${plan.map((t) => `<li class="msg">${esc(t.title)}<br><span class="mute">${name(t.agent)}</span></li>`).join('')}</ol><div class="acts">${btn('Tasdiqlash va boshlash', 'data-do="approvePlan"')}${btn('Rad etish', 'data-do="rejectPlan"', 'alt')}</div></section>` : ''}
  <div>${rest.map((t) => `<div class="row">${ic(iconOf(t.agent), 21)}<div><b>${esc(t.title.split('\n')[0].slice(0, 120))}</b><small class="${t.status === 'toxtadi' ? 'sig' : ''}">${name(t.agent)}: ${T(LABEL[t.status] || t.status)}</small></div>${t.status === 'kutmoqda' ? ib('play', 'Boshlash', `data-do="start" data-a="${t.id}"`) : t.status === 'saqlandi' ? ib('eye', 'Ko‘rib chiqish', `data-do="unpark" data-a="${t.id}"`) : ''}</div>`).join('') || `<p class="mute">${T('Hali vazifa yo‘q.')}</p>`}</div>`;
}
const bare = (html) => { put($('#top'), ''); $('#top').hidden = true; $('#composer').hidden = true; $('#tabs').hidden = true; put($('#notice'), ''); put($('#view'), html); };
function pairing(err) {
  bare(`<span class="mark"><img src="/body.png" alt=""><img src="/star.png" alt=""></span><h1>${T('Agentum’ni ulang')}</h1><p class="mute">${T('Mac’dagi Agentum’da Sozlamalar → Qurilmalar bo‘limini oching va u yerdagi kodni kiriting.')}</p><form class="pair" data-form="pair"><input name="code" autocapitalize="none" autocomplete="off" autocorrect="off" aria-label="${T('Kod')}" placeholder="${T('Kod')}">${err ? `<p class="sig">${esc(T(err))}</p>` : ''}<button class="btn">${T('Ulash')}</button></form>`);
}
function sheet() {
  const a = S.account, u = S.update, d = $('#sheet');
  d.innerHTML = `${a ? `<div class="row"><span class="face">${esc((a.name || a.email)[0].toUpperCase())}</span><div><b>${esc(a.name || a.email)}</b><small>${esc(a.email)}</small></div></div>` : ''}${S.projects.map((p) => `<button class="row" data-do="switch" data-a="${esc(p.id)}">${ic('folder', 21)}<div><b>${esc(p.name)}</b></div>${p.cur ? `<span class="st">${ic('check', 19)}</span>` : p.need ? `<span class="st need">${ic('star', 13)}</span>` : ''}</button>`).join('')}<div class="row">${ic('download', 21)}<div><b>Agentum ${esc(S.version)}</b><small>${u.state === 'bor' ? `${esc(u.version)} ${T('chiqdi')}` : T('Mac bilan bir xil versiya')}</small></div>${u.state === 'bor' ? btn('Yangilash', 'data-do="update"') : ''}</div>${CLOUD ? `${BULUT.many() ? `<button class="row" data-macs>${ic('monitor', 21)}<div><b>${T('Boshqa Mac')}</b></div></button>` : ''}<button class="row" data-out>${ic('log-out', 21)}<div><b>${T('Chiqish')}</b></div></button>` : ''}`; d.showModal();
}
function render() {
  if (!S) return; LANG = S.lang; document.documentElement.lang = LANG; if (agent && !S.agents[agent]) agent = null;
  const v = $('#view'), stick = v.scrollHeight - v.scrollTop - v.clientHeight < 90, a = S.account, u = S.update;
  $('#top').hidden = false; $('#top').className = agent ? 'in' : '';
  put($('#top'), `${agent ? ib('arrow-left', 'Orqaga', 'data-back') : ''}<h1>${agent ? name(agent) : esc(S.project || 'Agentum')}</h1>${live ? '' : `<span class="ib sig" role="img" aria-label="${T('Aloqa yo‘q')}">${ic('cloud-off', 21)}</span>`}${agent ? '' : `<button class="ib" data-sheet aria-label="${T('Loyihalar va akkaunt')}">${a ? `<span class="face">${esc((a.name || a.email)[0].toUpperCase())}</span>` : ic('ellipsis', 21)}</button>`}`);
  // Mac yangilansa, telefondagi sahifa ham yangilanadi
  const stale = CLOUD ? fresh : boot && boot !== S.version, busy = ['yuklanmoqda', 'ornatilmoqda'].includes(u.state);
  put($('#notice'), stale ? `<div>${ic('refresh-cw', 18)}<span>${T('Yangi versiya tayyor')}</span>${btn('Sahifani yangilash', 'data-reload')}</div>` : busy ? `<div>${ic('download', 18)}<span>${T(u.state === 'yuklanmoqda' ? 'Yuklanmoqda' : 'O‘rnatilmoqda, ilova qayta ochiladi')}${u.state === 'yuklanmoqda' ? ` ${Math.round((u.done || 0) * 100)}%` : ''}</span></div>` : u.state === 'bor' && hush !== u.version ? `<div>${ic('download', 18)}<span>Agentum ${esc(u.version)}</span>${btn('Mac’ni yangilash', 'data-do="update"')}${ib('x', 'Keyinroq', 'data-hush')}</div>` : '');
  put($('#tabs'), [['team', 'message-square', 'Agentlar'], ['tasks', 'list-checks', 'Vazifalar']].map(([k, i, l]) => `<button data-tab="${k}" aria-current="${tab === k}" aria-label="${T(l)}">${ic(i, 24)}${k === 'team' && S.perms.length ? `<em>${S.perms.length}</em>` : ''}</button>`).join(''));
  $('#tabs').hidden = !!agent; $('#composer').hidden = !agent; $('#stop').hidden = !agent || !S.busy[agent]; put($('#stop'), ic('square', 19)); put($('#send'), ic('arrow-up', 21)); $('#stop').setAttribute('aria-label', T('To‘xtatish')); $('#send').setAttribute('aria-label', T('Yuborish'));
  $('#cmd').placeholder = T(agent === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifani yozing'); $('#cmd').setAttribute('aria-label', T('Buyruq'));
  if (v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const old = [...v.querySelectorAll('[name=text]')].map((i) => i.value)[0];
  if (put(v, !S.project ? `<p class="mute">${T('Mac’da loyiha ochilmagan.')}</p>` : agent ? chat() : tab === 'team' ? team() : tasks())) { const i = v.querySelector('[name=text]'); if (i && old) i.value = old; if (agent && stick) v.scrollTop = 1e9; }
}
function connect() {
  es?.close(); es = new EventSource('/api/events');
  es.onmessage = (e) => { live = true; S = JSON.parse(e.data); boot ||= S.version; render(); };
  es.onerror = async () => { live = false; if (es.readyState === 2 || !S) { es.close(); const r = await post('/api/call', { name: 'ping', args: [] }); if (r.error === 'ulanmagan') { S = null; return pairing(); } setTimeout(connect, 3000); } render(); };
}
async function pair(code) { const r = await post('/api/pair', { code }); if (r.ok) { last = {}; connect(); } else pairing(r.error); }
document.addEventListener('click', async (e) => {
  if (e.target === $('#sheet')) return $('#sheet').close();
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; $('#view').scrollTop = 0; render(); } else if (d.mode) { mode = d.mode; render(); }
  else if (d.agent) { agent = d.agent; $('#cmd').value = drafts[agent] || ''; render(); $('#view').scrollTop = 1e9; }
  else if ('back' in d) { drafts[agent] = $('#cmd').value; agent = null; $('#cmd').blur(); render(); $('#view').scrollTop = 0; }
  else if ('macs' in d) { $('#sheet').close(); S = null; last = {}; BULUT.macs(); } else if ('out' in d) { $('#sheet').close(); S = null; last = {}; agent = null; BULUT.out(); }
  else if ('sheet' in d) sheet(); else if ('reload' in d) location.reload(); else if ('hush' in d) { hush = S.update.version; render(); } else if ('sure' in d) { sure = d.sure; render(); }
  else if (d.do) { $('#sheet').open && $('#sheet').close(); b.disabled = true; const r = await act(d.do, ...[d.a, d.b].filter((x) => x !== undefined)); sure = ''; if (r.ok && ['unpark', 'give'].includes(d.do)) agent = r.value; if (b.isConnected) b.disabled = false; render(); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target; if (f.dataset.cloud) return; e.preventDefault();
  if (f.id === 'composer') { const t = $('#cmd').value.trim(); if (t && (await act('send', agent, t)).ok) { $('#cmd').value = ''; drafts[agent] = ''; $('#cmd').style.height = ''; } return; }
  const d = Object.fromEntries(new FormData(f)); document.activeElement.blur(); if (f.dataset.form === 'pair') return pair(d.code); if (!d.text.trim()) return;
  f.reset(); const r = mode === 'goal' ? await act('plan', d.text) : await act('add', d.agent, d.text); if (!r.ok) { const i = $('[name=text]'); if (i) i.value = d.text; } render();
});
$('#stop').onclick = () => act('stop', agent);
$('#cmd').oninput = (e) => { e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px`; };
// Internetdagi ilova yangilansa, xabar beradi
let fresh = false; const look = () => fetch('versiya.json', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.v !== document.documentElement.dataset.v && !fresh) { fresh = true; render(); } }).catch(() => {});
if (CLOUD) {
  LANG = { uz: 'uz', ru: 'ru' }[navigator.language.slice(0, 2)] || 'en'; navigator.serviceWorker?.register('sw.js').catch(() => {});
  BULUT.start({ screen: (x) => { S = null; bare(x); }, state: (s) => { live = true; S = s; render(); }, wait: (n) => { if (S) { live = false; render(); } else bare(`<span class="mark"><img src="body.png" alt=""><img src="star.png" alt=""></span><p class="mute">${n ? `${esc(n)}: ${T('ulanmoqda, bir necha soniya kuting')}` : T('Yuklanmoqda…')}</p>`); }, down: () => { live = false; render(); } });
  setInterval(look, 10 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
} else {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S) connect(); });
  const code = location.hash.slice(1); if (code) { history.replaceState(null, '', '/'); pair(code); } else connect();
}
