const $ = (q) => document.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ORDER = ['b', 'a', 'c'];
const writer = (id) => ORDER.includes(id) && id !== 'c';
// Beshta bo'lim va sozlamalar; qolgan hammasi shularning ichida
const NAV = [['chat', 'message-square', 'Agentlar'], ['tasks', 'list-checks', 'Vazifalar'], ['work', 'app-window', 'Loyiha'], ['team', 'users', 'Jamoa'], ['night', 'moon', 'Siz yo‘qligingizda']];
const DONE = ['topshirildi', 'birlashtirildi', 'qaytarildi', 'bekor'];
const LABEL = { bajarilmoqda: 'Bajarilmoqda', tekshiruvda: 'Tekshiruvda', tayyor: 'Tayyor', toxtadi: 'To‘xtadi', saqlandi: 'Saqlab qo‘yilgan', topshirildi: 'Topshirildi', birlashtirildi: 'Birlashtirildi', qaytarildi: 'Qaytarildi', bekor: 'Bekor qilindi', javob: 'Javob berildi', kutmoqda: 'Kutmoqda' };
let S = null, view = 'a', last = 'a', side = true, diff = { task: null, files: [] }, diffKey = '', auth = {}, ask = '', picked = 0, projRoot = '';
let web = { target: 'c', error: '', phone: false, box: '' }, fs = { target: 'c', list: [], q: '', name: '', text: '' }, term = { key: 'test', target: 'c', other: '' }, memo = null, book = null, bye = null;
let tasksTab = 'open', workTab = 'web', teamTab = 'team', setTab = 'account', comp = { mode: 'goal', time: false }, sign = { mode: 'in', error: '', sent: false, busy: '' }, cloud = { list: null, open: null, log: [], chat: '' }, hush = '';
let night = { check: null, mode: 'muvozanat', after: 'hech', minutes: 45, until: '07:00' };
const drafts = {}, seen = new Set(), cache = new WeakMap(), opened = new Set();
const isAgent = () => ORDER.includes(view);
const name = (id) => T(S.agents[id]?.name || '—');
const iconOf = (id) => PACK[S.agents[id]?.pack] || 'bot';
const active = (id) => S.tasks.find((t) => t.agent === id && ['bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi'].includes(t.status));
const need = (id) => S.perms.some((p) => p.agent === id);
const put = (el, html) => { if (cache.get(el) !== html) { cache.set(el, html); el.innerHTML = html; } };
const ib = (icon, label, act, o = {}) => `<button type="${o.submit ? 'submit' : 'button'}" class="ib ${o.cls || ''}" title="${esc(T(label))}" aria-label="${esc(T(label))}"${act ? ` data-act="${act}"` : ''}${o.a !== undefined ? ` data-a="${esc(o.a)}"` : ''}${o.b !== undefined ? ` data-b="${esc(o.b)}"` : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''}${o.off ? ' disabled' : ''}>${ic(icon)}</button>`;
const btn = (label, act, o = {}) => `<button type="${act ? 'button' : 'submit'}" class="btn ${o.cls || ''}"${act ? ` data-act="${act}"` : ''}${o.a !== undefined ? ` data-a="${esc(o.a)}"` : ''}${o.b !== undefined ? ` data-b="${esc(o.b)}"` : ''}${o.off ? ' disabled' : ''}>${o.logo ? LOGO[o.logo] : o.icon ? ic(o.icon, 16) : ''}${T(label)}</button>`;
const seg = (act, cur, l) => `<div class="seg" role="group">${l.map(([k, icon, t]) => `<button type="button" data-act="${act}" data-a="${k}" aria-pressed="${k === cur}">${icon ? ic(icon, 16) : ''}${T(t)}</button>`).join('')}</div>`;
const sw = (k, on, label, act = 'flip') => `<button type="button" class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(T(label))}" data-act="${act}" data-a="${k}"></button>`;
const accName = (n) => `${T('Akkaunt')} ${n}`;

// Qayta chizilganda yozilayotgan matn yo'qolmasin
function keep(el, html) {
  const old = [...el.querySelectorAll('form input, form textarea')].filter((i) => i.name && i.value !== i.defaultValue).map((i) => [i.name, i.value]);
  put(el, html); for (const [n, v] of old) { const i = el.querySelector(`form [name="${n}"]`); if (i && v) i.value = v; }
}
let tt;
function toast(t) { $('#toast').textContent = T(t); $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 5000); }
async function act(n, ...a) { const r = await api.call(n, ...a); if (r.error) toast(r.error); return r; }

function status(id) {
  if (need(id)) return ['Ruxsatingizni kutmoqda', 'need'];
  const t = writer(id) && active(id), rev = t && t.status === 'tekshiruvda';
  if (S.busy[id]) return [rev ? 'Tekshiruvni kutmoqda' : id === 'c' ? 'Tekshiryapti' : 'Ishlayapti', 'work'];
  if (t?.status === 'tayyor') return ['Tasdig‘ingizni kutmoqda', 'need'];
  if (t?.status === 'toxtadi') return ['To‘xtadi', 'need'];
  return ['Bo‘sh', ''];
}
const fresh = (k) => (seen.has(k) ? '' : (setTimeout(() => seen.add(k), 500), ' fresh'));
const clock = (t) => new Date(t).toTimeString().slice(0, 5);

// ---------- suhbat ----------
function logHtml(l, id) {
  let out = '';
  for (let i = 0; i < l.length; i++) {
    const m = l[i];
    if (m.type === 'tool') {
      const g = [m]; while (l[i + 1]?.type === 'tool') g.push(l[++i]);
      const e = g.filter((x) => /^(Edit|Write|MultiEdit) /.test(x.text)).length, o = g.length - e;
      const head = [e && `${T('Tahrir')}: ${e}`, o && `${T('Boshqa amal')}: ${o}`].filter(Boolean).join(', ');
      out += `<details data-k="${m.id}"${opened.has(m.id) ? ' open' : ''}><summary>${ic('wrench', 15)}${head}${ic('chevron-down', 14)}</summary><div class="mono">${g.map((x) => esc(x.text)).join('\n')}</div></details>`;
    } else if (m.type === 'peer') out += `<div class="peer msg"><b>${ic(id === 'c' ? 'eye' : 'users', 14)}${T(id === 'c' ? 'Tekshirishga keldi' : 'Boshqa agentdan')}</b>${esc(m.text)}</div>`;
    else if (m.type === 'me') out += `<p class="msg me">${esc(m.text)}</p>`;
    else out += `<p class="msg ${m.type === 'error' ? 'sig' : m.type === 'info' ? 'mute' : ''}">${esc(m.type === 'text' ? m.text.replace(/\n?\**(XULOSA|ESLAB QOL|XABAR [^:\n]+|SABOQ):.*$/gm, '').trim() || T('Muammo topilmadi.') : T(m.text))}</p>`;
  }
  return out;
}
const askHtml = (p) => `<section class="ask${fresh(p.id)}"><div><b>${ic(p.danger ? 'ban' : 'shield', 16)}${T(p.danger ? 'Ehtiyot bo‘ling: xavfli amal' : 'Ruxsatingiz kerak')}</b><code>${esc(p.text)}</code></div>
  <div class="acts">${btn('Ruxsat berish', 'answer', { a: p.id, b: 'bir' })}${p.danger ? '' : btn('Shu seansda doim', 'answer', { a: p.id, b: 'doim', cls: 'alt' })}${btn('Rad etish', 'answer', { a: p.id, b: 'rad', cls: 'bare' })}</div></section>`;
function chat() {
  const id = view, body = logHtml(S.log[id] || [], id);
  const hint = id === 'c' ? 'Tekshiruvchi kodni o‘qiydi, lekin o‘zgartirmaydi. Boshqa agentlar ishini o‘zi tekshiradi.' : 'U alohida nusxada ishlaydi. Ish tekshiruvdan o‘tadi va siz tasdiqlamaguncha loyihaga qo‘shilmaydi.';
  return `<div class="col chat">${body || `<h1>${T(id === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifa bering')}</h1><p class="mute">${T(hint)}</p>`}${S.perms.filter((p) => p.agent === id).map(askHtml).join('')}</div>`;
}

// ---------- vazifalar ----------
function taskRow(t) {
  const st = t.status, bad = st === 'toxtadi' || (st === 'tayyor' && t.warn), when = t.startAt && st === 'kutmoqda' ? `, ${clock(t.startAt)}` : DONE.includes(st) || st === 'javob' ? `, ${new Date(t.doneAt || t.at).toLocaleDateString('ru', { day: '2-digit', month: '2-digit' })}` : '';
  const b = st === 'kutmoqda' ? ib('play', 'Boshlash', 'start', { a: t.id }) + ib('trash-2', 'O‘chirish', 'remove', { a: t.id, cls: 'bad' }) : st === 'saqlandi' ? ib('eye', 'Ko‘rib chiqish', 'unpark', { a: t.id }) : st === 'birlashtirildi' ? (t.merge ? ib('undo-2', 'Orqaga qaytarish', 'undo', { a: t.id }) : '') : DONE.includes(st) || st === 'javob' ? '' : ib('message-square', 'Ochish', 'open', { a: t.agent });
  return `<div class="row">${ic(PACK[S.agents[t.agent]?.pack] || 'bot')}<div class="t"><p>${esc(t.title)}</p><small class="${bad ? 'sig' : ''}">${name(t.agent)}: ${T(LABEL[st])}${when}</small></div>${b}</div>`;
}
function tasks() {
  const d = S.debate, plan = S.tasks.filter((t) => t.status === 'taklif'), W = ORDER.filter(writer), M = { goal: 'Nima qurmoqchisiz? Vazifalarga bo‘lib beriladi', task: 'Bitta agentga bitta vazifa', ask: 'Qaror savoli: uch xil yechim va tavsiya' };
  const busy = comp.mode === 'goal' ? S.busy.c : comp.mode === 'ask' && d?.busy;
  const form = `<form class="compose" data-form="new"><textarea name="text" rows="2" aria-label="${T(M[comp.mode])}" placeholder="${T(M[comp.mode])}"></textarea><div class="bar">${seg('mode', comp.mode, [['goal', 'target', 'Maqsad'], ['task', 'check', 'Vazifa'], ['ask', 'scale', 'Kengash']])}<div class="acts">${comp.mode === 'task' ? `<select name="agent" aria-label="${T('Agentlar')}">${W.map((id) => `<option value="${id}">${name(id)}</option>`).join('')}</select>${ib('clock', 'Boshlanish vaqti', 'time', { on: comp.time })}${comp.time ? `<input type="time" name="time" aria-label="${T('Boshlanish vaqti')}">` : ''}` : ''}</div>${ib('arrow-up', 'Yuborish', '', { submit: true, cls: 'send', off: busy })}</div></form>`;
  const pl = plan.length ? `<section class="box fresh"><h2>${T('Reja tayyor')}</h2><ol>${plan.map((t) => `<li><div class="msg">${esc(t.title)}</div><small class="mute">${name(t.agent)}${t.after ? `, ${LANG === 'uz' ? `${plan.findIndex((x) => x.id === t.after) + 1}-vazifadan keyin` : `${T('vazifadan keyin')} ${plan.findIndex((x) => x.id === t.after) + 1}`}` : ''}</small></li>`).join('')}</ol><div class="acts">${btn('Tasdiqlash va boshlash', 'approve-plan')}${btn('Rad etish', 'reject-plan', { cls: 'bare' })}</div></section>` : '';
  const deb = d ? `<section class="box"><div class="bar"><h2>${esc(d.q)}</h2>${d.busy ? `<span class="mute">${T('O‘ylashmoqda…')}</span>` : ib('x', 'Yopish', 'close-debate')}</div>${d.why ? `<p class="msg">${esc(d.why)}</p>` : ''}<div class="opts">${d.items.map((x, i) => `<div class="opt${d.best === i ? ' best' : ''}"><b>${d.best === i ? ic('star', 14) : ''}${T(x.name || '')}</b><p class="msg">${esc(x.text)}</p>${d.busy || x.failed ? '' : btn('Shuni tanlash', 'choose', { a: i, cls: d.best === i ? '' : 'alt' })}</div>`).join('')}</div></section>` : '';
  const grp = (h, l) => (l.length ? `<section class="grp"><h2>${T(h)}</h2>${l.map(taskRow).join('')}</section>` : ''), A = (f) => S.tasks.filter(f);
  const open = grp('Sizni kutadi', A((t) => ['tayyor', 'toxtadi', 'saqlandi'].includes(t.status) && !S.busy[t.agent] || t.status === 'saqlandi')) + grp('Jarayonda', A((t) => ['bajarilmoqda', 'tekshiruvda'].includes(t.status))) + grp('Kutmoqda', A((t) => t.status === 'kutmoqda'));
  const old = A((t) => DONE.includes(t.status) || t.status === 'javob').sort((a, b) => (b.doneAt || b.at) - (a.doneAt || a.at)).slice(0, 120);
  const away = S.missed.length ? `<section class="box"><h2>${T('Siz yo‘qligingizda')}</h2>${S.missed.map((m) => `<p>${name(m.agent)}: ${esc(m.text)}</p>`).join('')}</section>` : '';
  return `<div class="wide">${form}${pl}${deb}<div class="bar">${seg('tasks-tab', tasksTab, [['open', '', 'Ochiq'], ['done', '', 'Tugagan']])}${ib('copy', 'Kunlik hisobotni nusxalash', 'report')}</div>${tasksTab === 'open' ? away + (open || `<p class="mute">${T('Hali vazifa yo‘q.')}</p>`) : old.map(taskRow).join('') || `<p class="mute">${T('Hali tarix yo‘q.')}</p>`}</div>`;
}
function report() {
  const day = new Date().toDateString(), today = (t) => new Date(t).toDateString() === day;
  const done = S.tasks.filter((t) => t.status === 'birlashtirildi' && today(t.doneAt)), left = S.tasks.filter((t) => t.status === 'kutmoqda' || active(t.agent) === t), st = S.stats.filter((x) => today(x.at));
  const li = (l) => l.map((t) => `- ${t.title.split('\n')[0]} (${name(t.agent)})`).join('\n') || '- —';
  return `${S.project.name}, ${new Date().toLocaleDateString('ru')}\n\n${T('Bajarildi')}: ${done.length}\n${li(done)}\n\n${T('Qoldi')}: ${left.length}\n${li(left)}\n\n${T('Sarflandi')}: ${st.reduce((a, x) => a + x.tokens, 0).toLocaleString('ru')} ${T('token')}`;
}

// ---------- loyiha: ko'rinish, fayllar, terminal ----------
const targets = (sel, act) => `<select data-pick="${act}" aria-label="${T('Nusxa')}"><option value="c">${T('Asosiy loyiha')}</option>${ORDER.filter(writer).map((id) => `<option value="${id}"${sel === id ? ' selected' : ''}>${name(id)}</option>`).join('')}</select>`;
const fileRows = () => fs.list.filter((f) => f.toLowerCase().includes(fs.q.toLowerCase())).slice(0, 400).map((f) => `<button class="mono" data-act="file" data-a="${esc(f)}" aria-current="${f === fs.name}">${esc(f)}</button>`).join('');
const CMD = { test: 'Test', dev: 'Ishga tushirish', build: 'Yig‘ish', deploy: 'Deploy', boshqa: 'Boshqa' };
function work() {
  const tabs = seg('work-tab', workTab, [['web', 'app-window', 'Ko‘rinish'], ['files', 'file', 'Fayllar'], ['term', 'terminal', 'Terminal']]);
  if (workTab === 'web') return `<div class="wide fill"><div class="bar">${tabs}<div class="acts">${targets(web.target, 'web')}${ib('mouse-pointer-click', 'Joyni ko‘rsatish', 'pick-el')}${ib(web.phone ? 'smartphone' : 'monitor', web.phone ? 'Telefon' : 'Kompyuter', 'phone')}</div></div>
    <form class="addr" data-form="url">${ib('arrow-left', 'Orqaga', 'web-back')}${ib('rotate-cw', 'Sahifani yangilash', 'web-reload')}<input type="text" class="mono" name="url" value="${esc(S.web?.url || '')}" aria-label="${T('Manzil')}" placeholder="${T('Manzil')}" spellcheck="false"></form><div id="webbox" class="${web.phone ? 'phone' : ''}">${web.error ? `<p class="mute">${esc(T(web.error))}</p>` : ''}</div></div>`;
  if (workTab === 'files') return `<div class="wide fill"><div class="bar">${tabs}<div class="acts">${targets(fs.target, 'files')}${ib('folder-open', 'Finder’da ochish', 'finder')}</div></div><div class="split"><div><input id="fq" type="text" aria-label="${T('Fayl qidirish')}" placeholder="${T('Fayl qidirish')}" value="${esc(fs.q)}"><div id="flist">${fileRows()}</div></div><pre class="src">${fs.name ? esc(fs.text) : `<span class="mute">${T('Fayl tanlang')}</span>`}</pre></div></div>`;
  const c = S.cmds[term.key], val = term.key === 'boshqa' ? term.other : S.commands[term.key] || '';
  return `<div class="wide fill"><div class="bar">${tabs}<div class="acts">${targets(term.target, 'term')}</div></div><form class="addr" data-form="exec"><select data-pick="cmd" aria-label="${T('Buyruq')}">${Object.entries(CMD).map(([k, l]) => `<option value="${k}"${k === term.key ? ' selected' : ''}>${T(l)}${S.cmds[k]?.running ? ' ●' : ''}</option>`).join('')}</select><input type="text" class="mono" name="cmd_${term.key}" value="${esc(val)}" aria-label="${T('Buyruq')}" placeholder="${T('Buyruq yozilmagan')}">${c?.running ? ib('square', 'To‘xtatish', 'kill') : ib('play', 'Ishga tushir', '', { submit: true, cls: 'send' })}</form>
    ${ask === 'deploy' ? `<div class="ask"><b>${T('Deploy qilinsinmi? Sayt hammaga ko‘rinadi.')}</b><div class="acts">${btn('Ha, deploy', 'deploy')}${btn('Yo‘q', 'keep', { cls: 'bare' })}</div></div>` : ''}<pre class="out" id="out">${c ? `$ ${esc(c.command)}\n${esc(c.out)}${c.running ? '' : `\n[${c.code}]`}` : ''}</pre></div>`;
}
async function loadFiles() { const r = await act('files', fs.target); fs.list = r.value || []; fs.name = ''; fs.text = ''; if (view === 'work') render(); }
// Brauzer oynaning o'zida chiziladi: joyini shu yerdan beramiz
async function placeWeb(renew) {
  const el = view === 'work' && workTab === 'web' && S.project && !$('#palette').open && !$('#menu').matches(':popover-open') && $('#webbox');
  if (!el) { if (web.box) { web.box = ''; api.call('web', 'hide'); } return; }
  const b = el.getBoundingClientRect(), box = { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 }, k = web.target + projRoot + JSON.stringify(box);
  if (k === web.box && !renew) return; web.box = k;
  const r = await api.call('web', 'show', web.target, box, renew), e = r.error || ''; if (e !== web.error) { web.error = e; if (e) { web.box = ''; api.call('web', 'hide'); } if (view === 'work') put($('#view'), work()); }
}
const loadWeb = () => { web.error = ''; web.box = ''; if (view === 'work' && workTab === 'web') { put($('#view'), work()); placeWeb(true); } };
addEventListener('resize', () => placeWeb());
const enterWork = () => { if (workTab === 'web') setTimeout(loadWeb, 0); if (workTab === 'files') loadFiles(); };

// ---------- jamoa ----------
const TEAMS = { 'Sayt': ['architect', 'designer', 'frontend', 'backend', 'tester'], 'Mobil ilova': ['architect', 'designer', 'mobile', 'backend', 'tester'], 'O‘yin': ['architect', 'game', '3d-artist', 'tester'], 'Nashrga tayyorlash': ['security', 'tester', 'devops', 'docs'] };
const FLOW = { vazifa: 'vazifa berdi', tekshiruv: 'tekshiruvga yubordi', tuzatish: 'tuzatishga qaytardi', tasdiq: 'tasdiqladi', xabar: 'xabar yozdi', topshirish: 'ishni topshirdi' };
const MODELS = [['', 'Odatiy model'], ['auto', 'Avtomatik tanlash'], ['haiku', 'Haiku'], ['sonnet', 'Sonnet'], ['opus', 'Opus']];
const inTeam = (k) => Object.values(S.agents).some((a) => a.pack === k);
function diagram() {
  const l = ORDER.filter(writer), W = 760, H = l.length > 3 ? 370 : 250, at = { c: [W / 2, H / 2] };
  l.forEach((id, i) => { const a = Math.PI + (i * 2 * Math.PI) / l.length; at[id] = [W / 2 + Math.cos(a) * 285, H / 2 + Math.sin(a) * (H / 2 - 34)]; });
  const recent = {}; for (const f of S.flow) if (at[f.from] && at[f.to]) recent[[f.from, f.to].sort().join()] = f;
  const lines = Object.values(recent).map((f) => { const [x1, y1] = at[f.from], [x2, y2] = at[f.to], hot = S.busy[f.to] || Date.now() - f.at < 30000; return `<path class="edge${hot ? ' hot' : ''}" d="M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * 0.12} ${(y1 + y2) / 2 - (x2 - x1) * 0.12} ${x2} ${y2}"/>`; }).join('');
  return `<svg class="team" viewBox="0 0 ${W} ${H}">${lines}${ORDER.map((id) => { const [x, y] = at[id], [t, k] = status(id); return `<g class="node ${k}" data-view="${id}" role="button" tabindex="0" aria-label="${name(id)}: ${T(t)}"><rect x="${x - 86}" y="${y - 28}" width="172" height="56" rx="14"/><g transform="translate(${x - 72} ${y - 10})">${ic(iconOf(id), 20)}</g><text x="${x - 42}" y="${k ? y - 2 : y + 5}">${name(id)}</text>${k ? `<text class="sub" x="${x - 42}" y="${y + 15}">${T(t).slice(0, 20)}</text>` : ''}</g>`; }).join('')}</svg>`;
}
function team() {
  const st = S.settings, top = `<div class="bar">${seg('team-tab', teamTab, [['team', 'users', 'Jamoa'], ['add', 'plus', 'Agent qo‘shish']])}${teamTab === 'add' ? `<select id="acc" aria-label="${T('Akkaunt')}">${[1, 2].map((n) => `<option value="${n}">${accName(n)}</option>`).join('')}</select>` : ''}</div>`;
  if (teamTab === 'team') return `<div class="wide">${top}${diagram()}<section>${ORDER.map((id) => `<div class="row">${ic(iconOf(id))}<div class="t"><p>${name(id)}</p><small>${esc(T(S.catalog.find((c) => c.id === S.agents[id].pack)?.when || ''))}</small></div><select data-set="accounts" data-id="${id}" aria-label="${T('Akkaunt')}: ${name(id)}">${[1, 2].map((n) => `<option value="${n}"${st.accounts[id] === n ? ' selected' : ''}>${accName(n)}</option>`).join('')}</select><select data-set="models" data-id="${id}" aria-label="${T('Model')}: ${name(id)}">${MODELS.map(([v, l]) => `<option value="${v}"${(st.models[id] || '') === v ? ' selected' : ''}>${T(l)}</option>`).join('')}</select>${id === 'c' || ORDER.length < 3 ? '<span class="ib"></span>' : ib('x', 'Olib tashlash', 'rm-agent', { a: id, cls: 'bad' })}</div>`).join('')}</section>
    ${S.flow.length ? `<section class="grp"><h2>${T('Oxirgi harakatlar')}</h2>${S.flow.slice(-6).reverse().map((f) => `<p class="mute">${clock(f.at)}  <span>${name(f.from)} ${T(FLOW[f.kind])}${LANG === 'uz' ? ':' : ''} ${name(f.to)}</span></p>`).join('')}</section>` : ''}</div>`;
  const MODE = { write: 'Kod yozadi', read: 'Faqat o‘qiydi', web: 'O‘qiydi va internetdan qidiradi' };
  return `<div class="wide">${top}<div class="acts"><span class="mute">${T('Tayyor jamoalar')}</span>${Object.keys(TEAMS).map((k) => btn(k, 'add-team', { a: k, cls: 'alt' })).join('')}</div>
    <div class="cat">${S.catalog.map((k) => `<div class="row">${ic(PACK[k.id])}<div class="t"><p>${esc(k.name[LANG] || k.name.uz)}</p><small>${esc(T(k.when))}</small><small>${T(MODE[k.mode])}${k.needs.length ? `. ${T('Kerak')}: ${esc(k.needs.map(T).join(', '))}` : ''}</small></div>${inTeam(k.id) ? `<span class="ib ok" title="${T('Jamoada')}">${ic('check')}</span>` : ib('plus', 'Qo‘shish', 'add-pack', { a: k.id })}</div>`).join('')}</div>
    <form class="addr" data-form="agent"><input type="text" name="aname" aria-label="${T('Nomi')}" placeholder="${T('O‘z agentingiz nomi')}"><input type="text" name="role" aria-label="${T('Nima bilan shug‘ullanadi')}" placeholder="${T('Nima bilan shug‘ullanadi')}">${ib('plus', 'Qo‘shish', '', { submit: true, cls: 'send' })}</form><p class="mute">${T('Agentlar ko‘paysa, limit tezroq tugaydi. 2–3 tadan boshlang.')}</p></div>`;
}

// ---------- siz yo'qligingizda ----------
const POWER = { tejamkor: ['Tejamkor', 'Bir vaqtda 1 agent'], muvozanat: ['Muvozanat', 'Bir vaqtda 2 agent'], toliq: ['To‘liq', 'Bir vaqtda 3 agent, faqat zaryadkada'] };
function nightView() {
  const n = S.night, r = S.nightReport;
  if (n) return `<div class="col"><h1>${T('Tungi smena ishlayapti')}</h1><div class="stats"><div><b>${n.total - n.left}/${n.total}</b><span>${T('vazifa')}</span></div><div><b>${n.pct == null ? '—' : `${n.pct}%`}</b><span>${T(n.ac ? 'zaryadkada' : 'batareyada')}</span></div><div><b>${n.rate == null ? '—' : `${n.rate}%`}</b><span>${T('soatiga sarf')}</span></div><div><b>${clock(n.until)}</b><span>${T('tugaydi')}</span></div></div>
    ${n.note ? `<p class="sig">${T(n.note)}</p>` : ''}${n.lasts ? `<p class="mute">${T('Shu sarfda batareya yetadi')}: ${clock(n.lasts)}</p>` : ''}<p class="mute">${T('Ertalabga qolgan ruxsatlar')}: ${n.deferred}. ${T('Rad etilgan')}: ${n.refused}.</p><div class="acts">${btn('To‘xtatish', 'night-stop', { cls: 'alt', icon: 'square' })}</div></div>`;
  const rep = r ? `<section class="box"><div class="bar"><h2>${T('Tungi hisobot')}, ${clock(r.began)}–${clock(r.ended)}</h2>${ib('x', 'Yopish', 'night-seen')}</div><p class="mute">${T(r.why)}. ${r.pct[0] == null ? '' : `${T('Batareya')}: ${r.pct[0]}–${r.pct[1]}%. `}${T('Sarflandi')}: ${r.tokens.toLocaleString('ru')} ${T('token')}</p><div>
    ${r.tasks.map((t) => { const now = S.tasks.find((x) => x.id === t.id), s = t.parked || t.status; return `<div class="row"><div class="t"><p>${esc(t.title.split('\n')[0])}</p><small class="${s === 'toxtadi' ? 'sig' : ''}">${name(t.agent)}: ${T(s === 'kutmoqda' ? 'Boshlanmadi' : LABEL[s])}${t.note ? `. ${esc(T(t.note))}` : ''}${t.untested ? ` ${T('Test o‘tkazilmadi.')}` : ''}</small></div>${now?.status === 'saqlandi' ? ib('eye', 'Ko‘rib chiqish', 'unpark', { a: t.id }) : ''}</div>`; }).join('')}</div>
    ${r.deferred.length + r.refused.length ? `<h2>${T('Ruxsatlar')}</h2>${[...r.deferred.map((x) => [x, 'Sizni kutadi']), ...r.refused.map((x) => [x, 'Rad etildi'])].map(([x, l]) => `<div><small class="mute">${name(x.agent)}: ${T(l)}</small><br><code>${esc(x.text)}</code></div>`).join('')}` : ''}</section>` : '';
  const c = night.check, bad = c?.filter((x) => !x.ok) || [], opt = (k, l) => l.map(([v, t]) => `<option value="${v}"${String(night[k]) === String(v) ? ' selected' : ''}>${T(t)}</option>`).join(''), ready = c?.find((x) => x.k === 'vazifa');
  const line = (h, d, x) => `<div class="row"><div class="t"><p>${T(h)}</p>${d ? `<small>${T(d)}</small>` : ''}</div>${x}</div>`;
  return `<div class="col">${rep}<section>${line('Men yo‘qman', 'Xavfli amallar rad etiladi, qolgani telefoningizga keladi', sw('away', S.settings.away, 'Men yo‘qman', 'away'))}</section>
    <div class="bar"><h1>${T('Tungi smena')}</h1>${ib('refresh-cw', 'Qayta tekshirish', 'night-check')}</div><p class="mute">${T('Kutayotgan vazifalar tunda ketma-ket bajariladi. Hech narsa o‘zi birlashtirilmaydi: ertalab ko‘rib chiqasiz.')}</p>
    <div class="box">${!c ? `<p class="mute">${T('Tekshirilmoqda…')}</p>` : `${ready?.ok ? `<p class="note"><span class="ok">${ic('check', 16)}</span>${esc(T(ready.text))}</p>` : ''}${bad.length ? bad.map((x) => `<p class="note ${x.must ? 'sig' : 'mute'}">${ic(x.must ? 'ban' : 'battery', 16)}${esc(T(x.text))}</p>`).join('') : `<p class="note"><span class="ok">${ic('check', 16)}</span>${T('Quvvat, internet va akkauntlar tayyor')}</p>`}`}</div>
    <section>${line('Quvvat rejimi', POWER[night.mode][1], `<select data-night="mode" aria-label="${T('Quvvat rejimi')}">${opt('mode', Object.entries(POWER).map(([k, v]) => [k, v[0]]))}</select>`)}${line('Tugash vaqti', '', `<input type="time" data-night="until" value="${night.until}" aria-label="${T('Tugash vaqti')}">`)}${line('Bir vazifaga vaqt', '', `<select data-night="minutes" aria-label="${T('Bir vazifaga vaqt')}">${opt('minutes', [20, 45, 90, 180].map((m) => [m, `${m} ${T('daqiqa')}`]))}</select>`)}${line('Tugagach', '', `<select data-night="after" aria-label="${T('Tugagach')}">${opt('after', [['hech', 'Hech narsa qilmaslik'], ['uxlat', 'Mac’ni uxlatish'], ['ochir', 'Mac’ni o‘chirish']])}</select>`)}</section>
    <details data-k="tun-ruxsat"${opened.has('tun-ruxsat') ? ' open' : ''}><summary>${T('Tunda nimaga ruxsat bor')}${ic('chevron-down', 14)}</summary><p class="msg mute">${T('Avtomatik: o‘qish, agent papkasiga yozish, siz belgilagan test va yig‘ish buyrug‘i.\nErtalabga qoladi: paket o‘rnatish, boshqa saytlar, ro‘yxatda yo‘q buyruqlar.\nDoim rad: o‘chirish, push, deploy, sudo, maxfiy fayllar.\nBatareya 30% ga tushsa yangi vazifa boshlanmaydi, 15% da ish saqlanib to‘xtaydi.')}</p></details>
    <div class="acts">${btn('Smenani boshlash', 'night-start', { icon: 'moon', off: !c || c.some((x) => x.must && !x.ok) })}</div></div>`;
}
async function loadNight() { night.check = null; const r = await api.call('nightCheck'); night.check = r.value || []; if (view === 'night') render(); }

// ---------- akkaunt ----------
const brand = () => `<div class="brand">${$('#brand').innerHTML}</div>`;
function signForm() {
  const m = sign.mode, up = m === 'up', re = m === 'reset';
  if (re && sign.sent) return `<div class="auth"><p>${T('Shu email bilan akkaunt bo‘lsa, parolni yangilash havolasi yuborildi.')}</p>${btn('Kirishga qaytish', 'sign-mode', { a: 'in', cls: 'alt' })}</div>`;
  if (sign.busy) return `<div class="auth"><p>${T('Brauzerda kirishni yakunlang, keyin shu yerga qaytasiz.')}</p>${btn('Bekor qilish', 'social-cancel', { cls: 'alt' })}</div>`;
  const a = S.account, soc = re ? '' : `${a.google ? btn('Google bilan davom etish', 'social', { a: 'google', cls: 'alt', logo: 'google' }) : ''}${a.telegram ? btn('Telegram bilan davom etish', 'social', { a: 'telegram', cls: 'alt', logo: 'telegram' }) : ''}`;
  return `<form class="auth" data-form="sign">${soc}${soc ? `<p class="or">${T('yoki')}</p>` : ''}${up ? `<label>${T('Ism')}<input type="text" name="uname" autocomplete="name"></label>` : ''}<label>${T('Email')}<input type="email" name="email" required autocomplete="username"></label>${re ? '' : `<label>${T('Parol')}<input type="password" name="password" required minlength="${up ? 8 : 1}" autocomplete="${up ? 'new-password' : 'current-password'}"></label>`}${sign.error ? `<p class="sig" role="alert">${esc(T(sign.error))}</p>` : ''}${btn(up ? 'Akkaunt ochish' : re ? 'Havola yuborish' : 'Kirish', '')}
    <div class="bar">${btn(up || re ? 'Akkauntim bor' : 'Akkaunt ochish', 'sign-mode', { a: up || re ? 'in' : 'up', cls: 'bare' })}${m === 'in' ? btn('Parolni unutdim', 'sign-mode', { a: 'reset', cls: 'bare' }) : ''}</div></form>`;
}
const welcome = () => `<div class="col hello">${brand()}<h1>${T(sign.mode === 'up' ? 'Agentum akkaunti oching' : sign.mode === 'reset' ? 'Parolni yangilash' : 'Agentum’ga kiring')}</h1><p class="mute">${T('Chatlaringiz va vazifalar tarixi akkauntingizda saqlanadi va boshqa Mac’ga ham keladi.')}</p>${signForm()}${btn('Akkauntsiz davom etish', 'skip-sign', { cls: 'bare' })}</div>`;
const gate = () => S.account.ready && !S.account.user && !localStorage.getItem('akkauntsiz');
function accountSet() {
  const a = S.account, u = a.user;
  if (!a.ready) return `<h1>${T('Akkaunt')}</h1><div class="box"><p class="note">${ic('cloud-off', 16)}${T('Akkaunt serveri hali ulanmagan. Hozircha chatlar faqat shu Mac’da saqlanadi.')}</p></div>`;
  if (!u) return `<h1>${T('Akkaunt')}</h1><p class="mute">${T('Chatlaringiz va vazifalar tarixi akkauntingizda saqlanadi va boshqa Mac’ga ham keladi.')}</p>${signForm()}`;
  const sync = a.state === 'ishlayapti' ? 'Sinxronlanmoqda…' : a.state === 'xato' ? a.error : S.cloudState === 'boshqa' ? 'Bu loyiha boshqa akkauntga bog‘langan, shuning uchun sinxronlanmaydi.' : a.last ? `${T('Sinxronlandi')}: ${clock(a.last)}` : 'Hali sinxronlanmagan';
  if (cloud.open) return `<div class="bar"><div class="acts">${ib('arrow-left', 'Orqaga', 'cloud-close')}<h1>${esc(cloud.open.name)}</h1></div></div><div class="acts">${cloud.open.chats.map((c) => `<button class="btn ${c.id === cloud.chat ? '' : 'alt'}" data-act="cloud-chat" data-a="${esc(c.id)}">${esc(T(c.title))}</button>`).join('')}</div><div class="col chat">${logHtml(cloud.log, 'x') || `<p class="mute">${T('Hali yozishma yo‘q.')}</p>`}</div>`;
  return `<h1>${T('Akkaunt')}</h1><div class="row"><span class="face">${esc((u.name || u.email)[0].toUpperCase())}</span><div class="t"><p>${esc(u.name || u.email)}</p><small>${u.how === 'telegram' ? 'Telegram' : esc(u.email)}${u.verified ? '' : `. ${T('Email hali tasdiqlanmagan')}`}</small></div>${ib('log-out', 'Chiqish', 'sign-out')}</div>
    <div class="row">${ic(a.state === 'xato' ? 'cloud-off' : 'cloud')}<div class="t"><p>${T('Chatlar sinxronizatsiyasi')}</p><small class="${a.state === 'xato' ? 'sig' : ''}">${esc(T(sync))}</small></div>${ib('refresh-cw', 'Hozir sinxronlash', 'sync', { off: a.state === 'ishlayapti' || !S.project })}</div>
    <h2>${T('Saqlangan loyihalar')}</h2>${!cloud.list ? `<p class="mute">${T('Yuklanmoqda…')}</p>` : cloud.list.length ? `<div>${cloud.list.map((p) => `<div class="row">${ic('folder')}<div class="t"><p>${esc(p.name)}</p><small>${T('Suhbatlar')}: ${p.chats.length}, ${new Date(p.at).toLocaleDateString('ru')}</small></div>${ib('eye', 'Suhbatlarni o‘qish', 'cloud-open', { a: p.id })}${ib('trash-2', 'Buluddan o‘chirish', 'cloud-forget', { a: p.id, cls: 'bad' })}</div>`).join('')}</div>` : `<p class="mute">${T('Hali saqlangan loyiha yo‘q.')}</p>`}
    <p class="mute">${T('Kod fayllari va Claude kirish ma’lumotlari yuborilmaydi. Kalitga o‘xshash matnlar olib tashlanadi.')}</p>
    <details data-k="akk-ochir"${opened.has('akk-ochir') ? ' open' : ''}><summary>${T('Akkauntni o‘chirish')}${ic('chevron-down', 14)}</summary><form class="stack" data-form="remove-account"><p class="mute">${T('Buluddagi hamma chatlar o‘chadi va qaytarib bo‘lmaydi. Shu Mac’dagi nusxa qoladi.')}</p>${u.how === 'password' ? `<input type="password" name="password" required autocomplete="current-password" aria-label="${T('Parol')}" placeholder="${T('Parol')}">` : `<p>${T('Tasdiqlash uchun brauzerda qayta kirasiz.')}</p>`}${btn('Butunlay o‘chirish', '', { cls: 'alt' })}</form></details>`;
}
async function loadCloud() { if (!S.account.user) return; const r = await api.call('account', 'projects'); cloud.list = r.value || []; if (view === 'settings') render(); }

// ---------- sozlamalar ----------
const TABS = [['account', 'user-round', 'Akkaunt'], ['claude', 'bot', 'Claude'], ['work', 'sliders-horizontal', 'Ish tartibi'], ['devices', 'smartphone', 'Qurilmalar'], ['general', 'settings', 'Umumiy']];
const askPhone = (d) => `<section class="ask"><div><b>${ic('smartphone', 16)}${T('Yangi telefon ulanmoqchi')}</b><p>${esc(d.name)}. ${T('Telefondagi kod')}: <code class="code">${d.code}</code></p></div><div class="acts">${btn('Kod bir xil, ruxsat berish', 'cloud', { a: 'allow', b: d.id })}${btn('Rad etish', 'cloud', { a: 'deny', b: d.id, cls: 'bare' })}</div></section>`;
function settings() {
  const st = S.settings, line = (h, d, x) => `<div class="row"><div class="t"><p>${T(h)}</p>${d ? `<small>${T(d)}</small>` : ''}</div>${x}</div>`, flip = (k, h, d) => line(h, d, sw(k, st[k], h));
  const P = {
    account: accountSet,
    claude: () => {
      const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6 + i); return d; }), sum = days.map((d) => [1, 2].map((n) => S.stats.filter((x) => x.acc === n && new Date(x.at).toDateString() === d.toDateString()).reduce((a, x) => a + x.tokens, 0))), max = Math.max(1, ...sum.flat()), total = [0, 1].map((n) => sum.reduce((a, x) => a + x[n], 0));
      return `<h1>${T('Claude akkauntlari')}</h1><div>${[1, 2].map((n) => { const a = auth[n], t = !a ? T('Tekshirilmoqda…') : { kirgan: esc(a.email) || T('Kirilgan'), kirmagan: T('Kirilmagan'), yoq: T('Claude Code o‘rnatilmagan'), nomalum: T('Aniqlab bo‘lmadi') }[a.state]; return `<div class="row">${ic('user-round')}<div class="t"><p>${accName(n)}</p><small>${t}</small></div>${btn('Figma', 'figma', { a: n, cls: 'bare', icon: 'plus' })}${btn(a?.state === 'kirgan' ? 'Almashtirish' : 'Kirish', 'login', { a: n, cls: 'alt' })}</div>`; }).join('')}</div><p class="mute">${T('Kirish Terminal’da, Claude Code’ning o‘zida bo‘ladi. Limit tugasa, ilova akkauntni o‘zi almashtirmaydi.')}</p>
      ${total[0] + total[1] ? `<h2>${T('Oxirgi 7 kun')}</h2><svg class="bars" viewBox="0 0 700 130" role="img" aria-label="${T('Oxirgi 7 kun')}">${sum.map((v, i) => v.map((x, n) => `<rect class="k${n}" x="${i * 100 + 22 + n * 28}" y="${100 - (x / max) * 95}" width="24" height="${(x / max) * 95}" rx="4"/>`).join('') + `<text x="${i * 100 + 48}" y="122">${days[i].getDate()}.${String(days[i].getMonth() + 1).padStart(2, '0')}</text>`).join('')}</svg><p class="mute">${[0, 1].map((n) => `${accName(n + 1)}: ${total[n].toLocaleString('ru')} ${T('token')}`).join('. ')}</p>` : ''}`;
    },
    work: () => `<h1>${T('Ish tartibi')}</h1><div>${flip('review', 'Har bir ishni tekshiruvdan o‘tkazish')}${flip('handoff', 'Tugata olmagan ishni boshqa agentga berish')}${flip('autotest', 'Har ishdan keyin test')}${flip('autonext', 'Rejadagi keyingi vazifani o‘zi boshlash')}${flip('browser', 'Agentlar ichki brauzerdan foydalansin')}${flip('mcp', 'Claude Desktop vositalari (Blender, Unity)')}
      <form class="row" data-form="budget"><div class="t"><p>${T('Bir vazifa byudjeti')}</p><small>${T('0 — cheklovsiz')}</small></div><label><small>${T('daqiqa')}</small><input type="number" min="0" name="minutes" value="${st.budget.minutes}"></label><label><small>${T('token')}</small><input type="number" min="0" step="1000" name="tokens" value="${st.budget.tokens}"></label>${ib('check', 'Saqlash', '', { submit: true })}</form></div>
      ${S.project ? `<h2>${T('Loyiha xotirasi')}</h2><form class="stack" data-form="memory"><textarea name="memory" rows="5" aria-label="${T('Loyiha xotirasi')}">${esc(memo ?? '')}</textarea>${btn('Saqlash', '', { cls: 'alt' })}</form><h2>${T('Xatolar daftari')}</h2><p class="mute">${T('Tekshiruvda topilgan xatolar shu yerga yoziladi va agentlarga har safar eslatiladi.')}</p><form class="stack" data-form="lessons"><textarea name="lessons" rows="5" aria-label="${T('Xatolar daftari')}">${esc(book ?? '')}</textarea>${btn('Saqlash', '', { cls: 'alt' })}</form>` : ''}
      ${st.templates.length ? `<h2>${T('Shablonlar')}</h2><div>${st.templates.map((t, i) => `<div class="row"><div class="t"><p>${esc(t.slice(0, 160))}</p></div>${ib('trash-2', 'O‘chirish', 'rm-tpl', { a: i, cls: 'bad' })}</div>`).join('')}</div>` : ''}`,
    devices: () => {
      const p = S.phone, tg = S.telegram, ts = { ochiq: 'Ulanmagan', aloqa: 'Ulanmoqda…', kod: 'Botga shu kodni yuboring', ulandi: 'Ulangan', token: 'Token noto‘g‘ri' }[tg.state];
      const c = S.cloud, url = 'agentum-uz.web.app/app';
      return `<h1>${T('Telefon ilovasi')}</h1><div>${line('Istalgan joydan boshqarish', S.account.user ? 'Telefonda shu akkaunt bilan kirasiz. Suhbatlar akkauntingiz orqali shifrlangan ulanishda o‘tadi.' : 'Avval akkauntga kiring.', sw(c.on ? 'off' : 'on', c.on, 'Istalgan joydan boshqarish', 'cloud'))}</div>${c.on ? `<p>${T('Telefonda oching')}: <code class="code">${url}</code></p>${c.error ? `<p class="sig">${esc(T(c.error))}</p>` : ''}${c.asking.map(askPhone).join('')}<div>${c.devices.map((d) => `<div class="row">${ic('smartphone')}<div class="t"><p>${esc(d.name)}</p><small>${new Date(d.at).toLocaleDateString('ru')}</small></div>${ib('x', 'Uzish', 'cloud', { a: 'remove', b: d.id, cls: 'bad' })}</div>`).join('')}</div>` : ''}
        <h2>${T('Internetsiz, shu Wi-Fi orqali')}</h2><div>${line('Telefondan boshqarish', 'Telefon shu Wi-Fi’da bo‘lishi kerak. Ulanish shifrlanmagan: faqat ishonchli tarmoqda yoqing.', sw(p ? 'off' : 'on', p, 'Telefondan boshqarish', 'tel'))}</div>
        ${p ? `${p.url ? `<div class="tel">${p.qr}<div><p>${T(p.code ? 'Telefon kamerasi bilan skanerlang yoki brauzerda oching' : 'Kod eskirdi')}</p><code class="code">${esc(p.url)}</code>${p.code ? `<p class="mute">${T('Kod')}: <code class="code">${p.code}</code></p>` : ''}${p.others.length ? `<small class="mute">${T('Boshqa manzillar')}: ${p.others.map(esc).join(', ')}</small>` : ''}<div>${btn('Yangi kod', 'tel', { a: 'code', cls: 'alt', icon: 'refresh-cw' })}</div></div></div>` : `<p class="sig">${T('Mac tarmoqqa ulanmagan.')}</p>`}<div>${p.devices.map((d) => `<div class="row">${ic('smartphone')}<div class="t"><p>${esc(d.name)}</p><small>${new Date(d.at).toLocaleDateString('ru')}</small></div>${ib('x', 'Uzish', 'tel', { a: 'remove', b: d.id, cls: 'bad' })}</div>`).join('')}</div>` : ''}
        <h1 class="lg">${LOGO.telegram}Telegram</h1><p class="${tg.state === 'token' ? 'sig' : 'mute'}">${T(ts)}${tg.state === 'kod' ? `: <code class="code">${esc(tg.code)}</code>` : ''}${tg.name ? ` @${esc(tg.name)}` : ''}</p>${tg.start ? `<p class="sig">${T('Botni oching va Start bosing, shunda u sizga yoza oladi.')}</p>` : ''}${tg.state === 'ochiq' || tg.state === 'token' ? `<form class="addr" data-form="telegram"><input type="password" name="token" autocomplete="off" aria-label="${T('Bot tokeni (@BotFather beradi)')}" placeholder="${T('Bot tokeni (@BotFather beradi)')}">${btn('Ulash', '', { cls: 'alt' })}</form>` : `<div class="acts">${btn('Uzish', 'tg-off', { cls: 'alt' })}</div>`}`;
    },
    general: () => {
      const u = S.update, t = { '': '', tekshirilmoqda: 'Tekshirilmoqda…', yangi: 'Eng yangi versiya o‘rnatilgan', bor: 'Yangi versiya bor', yuklanmoqda: 'Yuklanmoqda', ornatilmoqda: 'O‘rnatilmoqda, ilova qayta ochiladi', xato: u.error }[u.state], busy = ['tekshirilmoqda', 'yuklanmoqda', 'ornatilmoqda'].includes(u.state);
      return `<h1>${T('Umumiy')}</h1><div>${line('Til', '', `<select data-set="lang" aria-label="${T('Til')}">${[['en', 'English'], ['uz', 'O‘zbekcha'], ['ru', 'Русский']].map(([v, l]) => `<option value="${v}"${st.lang === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}${line('Qorong‘i mavzu', '', sw('theme', document.documentElement.dataset.t === 'dark', 'Qorong‘i mavzu', 'theme'))}
        <div class="row"><div class="t"><p>Agentum ${esc(S.version)}</p><small class="${u.state === 'xato' ? 'sig' : ''}">${esc(T(t))}${u.version ? ` ${esc(u.version)}` : ''}${u.state === 'yuklanmoqda' ? ` ${Math.round(u.done * 100)}%` : ''}</small></div>${u.state === 'bor' ? btn('Yangilash', 'update', { icon: 'download' }) : ib('refresh-cw', 'Yangilanishni tekshirish', 'check-update', { off: busy })}</div></div>${u.state === 'bor' && u.notes ? `<p class="msg mute">${esc(u.notes)}</p>` : ''}<div class="acts">${btn('Tayyorgarlikni tekshirish', 'setup', { cls: 'bare', icon: 'check' })}</div>`;
    },
  };
  return `<div class="set"><nav>${TABS.map(([k, i, l]) => `<button data-act="set-tab" data-a="${k}" aria-current="${k === setTab}">${ic(i, 17)}${T(l)}</button>`).join('')}</nav><div>${P[setTab]()}</div></div>`;
}
let check = null;
async function loadCheck() { check = null; if (view === 'setup' || !S.project) render(); const r = await api.call('check'); check = r.value || {}; render(); }
function setup() {
  const c = check, row = (k, l, b, o) => `<div class="row"><span class="${c?.[k] ? 'ok' : 'mute'}">${ic(c?.[k] ? 'check' : c ? 'x' : 'clock')}</span><div class="t"><p>${l}</p><small>${!c ? T('Tekshirilmoqda…') : esc(c[k]) || `${T(k === 'one' || k === 'two' ? 'Kirilmagan' : 'Topilmadi')}${o ? `. ${T('Ixtiyoriy')}` : ''}`}</small></div>${c && !c[k] ? b : ''}</div>`, inst = (k) => btn('O‘rnatish', 'install', { a: k, cls: 'alt' }), log = (n) => btn('Kirish', 'login', { a: n, cls: 'alt' });
  return `<div class="col hello">${brand()}<p class="mute">${T('Bitta maqsad, bir jamoa agent.')}</p><div class="acts">${btn('O‘z loyihamni ochish', 'pick', { icon: 'folder-open' })}${btn('Sinov loyihasida boshlash', 'sample', { cls: 'alt', off: c && !c.git })}</div>
  <div>${row('git', 'Git', inst('git'))}${row('claude', 'Claude Code', inst('claude'))}${row('one', `Claude: ${accName(1)}`, log(1))}${row('two', `Claude: ${accName(2)}`, log(2), true)}</div><div class="acts">${ib('refresh-cw', 'Qayta tekshirish', 'recheck')}</div></div>`;
}

// ---------- o'zgarishlar ----------
const patchHtml = (p) => p.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ |new file|deleted file|\\ No newline)/.test(l)).map((l) => `<div class="${l[0] === '-' ? 'd' : l[0] === '@' ? 'h' : l[0] === '+' ? 'a' : 'c'}">${esc(l) || ' '}</div>`).join('');
function changes() {
  const id = view, t = active(id), top = (h, r = '') => `<div class="top"><h2>${T(h)}</h2>${r}</div>`;
  if (!t) return `${top('O‘zgarishlar')}<div class="in"><p class="mute">${T('Agent ish boshlasa, o‘zgargan fayllar shu yerda ko‘rinadi.')}</p></div>`;
  const mine = diff.task === t.id, f = mine ? diff.files : [], sec = (mine && diff.secrets) || [], idle = !S.busy[id], ready = t.status === 'tayyor' && idle, clash = ready && mine && diff.clash?.length;
  const yes = (a, l) => `${btn(l, a, { a: id })}${btn('Yo‘q', 'keep', { cls: 'bare' })}`;
  const notes = [t.note && [t.warn || t.status === 'toxtadi' ? 'sig' : 'mute', t.warn || t.status === 'toxtadi' ? 'ban' : 'check', T(t.note)], clash && ['sig', 'ban', `${T('To‘qnashuv bor')}: ${diff.clash.join(', ')}`], sec.length && ['sig', 'ban', `${T('Maxfiy kalitga o‘xshash matn')}: ${sec.join(', ')}`]].filter(Boolean);
  const foot = !idle ? '' : ask === 'discard' ? `<p>${T('Bu ish bekor qilinsinmi? Nusxasi zaxira branch’ida qoladi.')}</p>${yes('discard', 'Ha, bekor qilish')}` : ask === 'pr' && ready ? `<p>${T('GitHub’ga yuborilsinmi?')}</p>${yes('pr', 'Ha, yuborish')}`
    : `${ready ? btn(sec.length ? 'Baribir birlashtirish' : 'Birlashtirish', sec.length ? 'force' : 'merge', { a: id, icon: 'git-merge' }) : t.over ? btn('Yana shuncha byudjet berish', 'more', { a: t.id }) : btn('Boshqa agentga berish', 'give', { a: t.id, icon: 'arrow-right-left' })}${ib('ellipsis', 'Yana', 'task-menu', { a: id })}`;
  return `${top(LABEL[t.status], `<span class="mute">${f.length}</span>`)}<div class="in">${notes.map(([c, i, x]) => `<p class="note ${c}">${ic(i, 16)}<span>${esc(x)}</span></p>`).join('')}<div>${f.map((x) => `<details class="file" data-k="f${esc(x.file)}"${opened.has(`f${x.file}`) ? ' open' : ''}><summary class="mono"><span>${esc(x.file)}</span><span class="mute">${x.add === '-' ? T('binar') : `+${x.add} −${x.del}`}</span></summary><pre>${patchHtml(x.patch)}</pre></details>`).join('')}</div></div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
}
async function loadDiff() {
  if (!writer(view) || !S.project) return;
  const t = active(view), k = t && `${view}${t.id}${t.status}${S.busy[view]}${(S.log[view] || []).length}`;
  if (!t || k === diffKey) return;
  diffKey = k; const r = await api.call('diff', view); if (r.ok && k === diffKey) { diff = r.value; put($('#changes'), changes()); }
}

// ---------- menyu ----------
let menuItems = [];
function menu(at, items) {
  menuItems = items.filter(Boolean); const m = $('#menu'), b = at.getBoundingClientRect();
  m.innerHTML = menuItems.map((x, i) => (x === '-' ? '<hr>' : `<button role="menuitem" data-i="${i}" class="${x.bad ? 'bad' : ''}">${ic(x.icon, 17)}<span>${esc(x.label)}</span>${x.on ? ic('check', 16) : ''}</button>`)).join('');
  m.showPopover(); m.style.left = `${Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8))}px`; m.style.top = `${b.bottom + 6 + m.offsetHeight > innerHeight ? b.top - m.offsetHeight - 6 : b.bottom + 6}px`; m.querySelector('button')?.focus(); placeWeb();
}
$('#menu').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { $('#menu').hidePopover(); menuItems[+b.dataset.i].fn(); } };
$('#menu').onkeydown = (e) => { const l = [...$('#menu').querySelectorAll('button')], i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); } };
$('#menu').addEventListener('toggle', () => placeWeb());

function render() {
  if (!S) return;
  LANG = S.settings.lang; document.documentElement.lang = LANG; ORDER = Object.keys(S.agents);
  if (!ORDER.includes(view) && !['tasks', 'work', 'team', 'night', 'settings', 'setup'].includes(view)) view = ORDER.includes(last) ? last : ORDER[0];
  if (isAgent()) last = view;
  const root = S.project?.root || '', G = gate(), P = S.project && !G;
  if (root !== projRoot) { projRoot = root; diffKey = ''; diff = { task: null, files: [] }; web = { ...web, target: 'c', box: '' }; night.check = null; memo = book = null; fs = { ...fs, target: 'c', list: [], name: '' }; term.target = 'c'; enter(); }
  document.body.dataset.v = view; const agentsNeed = ORDER.filter((id) => status(id)[1] === 'need').length, u = S.update, A = S.account.user;
  $('#rail').hidden = G;
  put($('#rail'), `${NAV.map(([k, i, l]) => { const n = k === 'chat' ? agentsNeed : k === 'night' && S.nightReport ? 1 : 0; return `<button class="nav" data-act="nav" data-a="${k}" data-tip="${esc(T(l))}" aria-label="${esc(T(l))}" aria-current="${k === 'chat' ? isAgent() : view === k}"${P ? '' : ' disabled'}>${ic(i, 20)}${n ? `<em>${n}</em>` : k === 'night' && (S.night || S.settings.away) || k === 'chat' && !n && ORDER.some((id) => S.busy[id]) ? '<em class="dot"></em>' : ''}</button>`; }).join('')}<span class="sp"></span>${u.state === 'bor' ? `<button class="nav" data-act="update" data-tip="${T('Yangilash')} ${esc(u.version)}" aria-label="${T('Yangilash')}">${ic('download', 20)}<em class="dot"></em></button>` : ''}<button class="nav" data-act="nav" data-a="settings" data-tip="${T('Sozlamalar')}" aria-label="${T('Sozlamalar')}" aria-current="${view === 'settings'}">${A ? `<span class="face">${esc((A.name || A.email)[0].toUpperCase())}</span>` : ic('settings', 20)}</button>`);
  $('#agents').hidden = !P || !isAgent();
  if (P && isAgent()) put($('#agents'), `<div class="head"><h2>${T('Agentlar')}</h2>${ib('plus', 'Agent qo‘shish', 'go-add')}</div>${ORDER.map((id) => { const [t, k] = status(id); return `<button class="agent" data-view="${id}" aria-current="${view === id}">${ic(iconOf(id), 19)}<div><b>${name(id)}</b>${k ? `<small class="${k === 'need' ? 'sig' : ''}">${T(t)}</small>` : ''}</div>${k ? `<span class="st ${k}">${ic('star', 12)}</span>` : ''}</button>`; }).join('')}<div class="lims">${[1, 2].filter((n) => S.limits[n]).map((n) => { const l = S.limits[n], pct = l.used == null ? null : Math.min(100, Math.round(l.used * 100)), out = l.status === 'rejected'; return `<section title="${l.resetsAt ? `${clock(l.resetsAt * 1000)} ${T('da tiklanadi')}` : ''}"><div class="${out ? 'sig' : ''}"><span>${accName(n)}</span><span>${out ? `${T('tugadi')}, ${clock(l.resetsAt * 1000)}` : pct == null ? '' : `${pct}%`}</span></div>${pct == null ? '' : `<progress max="100" value="${pct}" aria-label="${accName(n)}"></progress>`}</section>`; }).join('')}</div>`);
  $('#project').hidden = !P; put($('#project'), P ? `${esc(S.project.name)}${ic('chevron-down', 16)}` : '');
  const w = P && writer(view); put($('#tools'), P ? `${ib('search', 'Qidirish (⌘K)', 'find')}${w ? ib('panel-right', 'O‘zgarishlar', 'side', { on: side }) : ''}` : '');
  const v = $('#view'), stick = v.scrollHeight - v.scrollTop - v.clientHeight < 80, typing = v.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (G) { if (!typing) keep(v, welcome()); }
  else if (!S.project && view !== 'settings') put(v, setup());
  else if (!typing) keep(v, isAgent() ? chat() : { tasks, work, team, night: nightView, settings, setup }[view]());
  else if (view === 'work' && workTab === 'term') { const c = S.cmds[term.key]; if (c && $('#out')) $('#out').textContent = `$ ${c.command}\n${c.out}`; }
  if ($('#out')) $('#out').scrollTop = 1e9; if (isAgent() && stick) v.scrollTop = v.scrollHeight;
  $('#composer').hidden = !isAgent() || !P;
  $('#cmd').placeholder = isAgent() ? T(S.busy[view] && view !== 'c' ? 'Qo‘shimcha yozing. ⌘Enter ishni to‘xtatib, darrov yetkazadi' : view === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifani yozing yoki fayl tashlang') : ''; $('#q').placeholder = T('Nima qilamiz?');
  for (const [q, i, l] of [['#stop', 'square', 'To‘xtatish'], ['#mic', 'mic', 'Ovoz bilan yozish'], ['#sendb', 'arrow-up', 'Yuborish']]) { put($(q), ic(i)); $(q).title = T(l); $(q).setAttribute('aria-label', T(l)); }
  for (const [q, l] of [['#cmd', 'Buyruq'], ['#q', 'Qidirish'], ['#changes', 'O‘zgarishlar'], ['#agents', 'Agentlar'], ['#rail', 'Menyu'], ['#project', 'Loyihalar']]) $(q).setAttribute('aria-label', T(l));
  $('#stop').hidden = !isAgent() || !S.busy[view]; $('#changes').hidden = !w || !side; if (w && side) { put($('#changes'), changes()); loadDiff(); }
  const busyU = ['yuklanmoqda', 'ornatilmoqda'].includes(u.state);
  const ask1 = S.cloud?.asking[0]; if (ask1 && !G && !(view === 'settings' && setTab === 'devices')) put($('#notice'), askPhone(ask1)); else put($('#notice'), !G && (busyU || (u.state === 'bor' && hush !== u.version)) && !(view === 'work' && workTab === 'web') ? `<div class="fresh">${ic('download', 18)}<span><b>Agentum ${esc(u.version)}</b> ${busyU ? `${T(u.state === 'yuklanmoqda' ? 'Yuklanmoqda' : 'O‘rnatilmoqda, ilova qayta ochiladi')}${u.state === 'yuklanmoqda' ? ` ${Math.round(u.done * 100)}%` : ''}` : T('chiqdi')}</span>${busyU ? '' : btn('Yangilash', 'update') + ib('x', 'Keyinroq', 'hush')}</div>` : '');
  placeWeb(); if (S.web?.note) toast(S.web.note);
}
// Bo'limga kirganda kerakli ma'lumotni yuklaydi
function enter() {
  if (view === 'settings') { loadAuth(); if (setTab === 'account') loadCloud(); if (S.project) { api.call('memory').then((r) => { memo = r.value || ''; if (view === 'settings') render(); }); api.call('lessons').then((r) => { book = r.value || ''; if (view === 'settings') render(); }); } }
  if (!S.project) return; if (view === 'night' && !S.night) loadNight(); if (view === 'work') enterWork();
}
function go(v) {
  if (v === 'chat') v = ORDER.find(need) || (ORDER.includes(last) ? last : ORDER[0]);
  if (isAgent()) drafts[view] = $('#cmd').value;
  view = v; ask = ''; $('#cmd').value = drafts[v] || ''; if (document.activeElement && $('#view').contains(document.activeElement)) document.activeElement.blur();
  enter(); render(); if (isAgent()) { grow(); $('#view').scrollTop = 1e9; $('#cmd').focus(); } else $('#view').scrollTop = 0;
}
async function loadAuth() { for (const n of [1, 2]) api.call('auth', n).then((r) => { auth[n] = r.value; if (view === 'settings') render(); }); }
function grow() { const c = $('#cmd'); c.style.height = 'auto'; c.style.height = `${c.scrollHeight}px`; }
function theme(t) { document.documentElement.dataset.t = t; localStorage.setItem('mavzu', t); }

const actions = {
  nav: (a) => go(a), open: (a) => go(a), pick: () => act('pick'), start: (a) => act('start', a), remove: (a) => act('remove', a), undo: (a) => act('undo', a), merge: (a) => act('merge', a), force: (a) => act('merge', a, true), choose: (a) => act('choose', +a), find: () => palette(), side: () => { side = !side; render(); }, finder: () => act('folder'),
  pr: async (a) => { ask = ''; await act('pr', a); render(); }, keep: () => { ask = ''; render(); }, discard: async (a) => { ask = ''; await act('discard', a); render(); }, link: (a) => act('link', a),
  'task-menu': (id, _b, el) => { const t = active(id), ready = t.status === 'tayyor'; menu(el, [ready && (t.pr ? { icon: 'link', label: T('Pull Request’ni ochish'), fn: () => act('link', t.pr) } : { icon: 'git-pull-request', label: T('Pull Request ochish'), fn: () => { ask = 'pr'; render(); } }), ready && { icon: 'arrow-right-left', label: T('Boshqa agentga berish'), fn: () => actions.give(t.id) }, { icon: 'archive', label: T('Keyinga saqlab qo‘yish'), fn: () => act('park', id) }, '-', { icon: 'trash-2', label: T('Bekor qilish'), bad: true, fn: () => { ask = 'discard'; render(); } }]); },
  figma: (a) => act('figma', +a), login: (a) => act('login', +a), answer: (a, b) => act('answer', a, b), flip: (a) => act('settings', { [a]: !S.settings[a] }),
  away: async () => { const back = S.settings.away; await act('settings', { away: !back }); if (back && S.missed.length) { tasksTab = 'open'; go('tasks'); } },
  'rm-agent': (a) => act('settings', { removeAgent: a }), 'rm-tpl': (a) => act('settings', { removeTemplate: S.settings.templates[+a] }), 'tg-off': () => act('telegram', ''),
  mode: (a) => { comp.mode = a; render(); $('.compose textarea')?.focus(); }, time: () => { comp.time = !comp.time; render(); }, 'tasks-tab': (a) => { tasksTab = a; render(); }, 'work-tab': (a) => { workTab = a; render(); enterWork(); }, 'team-tab': (a) => { teamTab = a; render(); }, 'set-tab': (a) => { setTab = a; cloud.open = null; if (a === 'account') loadCloud(); render(); $('#view').scrollTop = 0; }, 'go-add': () => { teamTab = 'add'; go('team'); },
  phone: () => { web.phone = !web.phone; render(); placeWeb(); }, 'web-back': () => act('web', 'back'), 'web-reload': () => (web.error ? loadWeb() : act('web', 'reload')),
  'pick-el': async () => { toast('Sahifada kerakli joyni bosing. Bekor qilish: Esc'); const id = writer(web.target) ? web.target : ORDER.find(writer), r = await act('web', 'pick'); if (r.value) { const v = r.value; drafts[id] = `${T('Sahifadagi joy')}: ${v.sel}${v.text ? ` («${v.text}»)` : ''}, ${v.url}\n`; go(id); } },
  unpark: async (a) => { const r = await act('unpark', a); if (r.ok) go(r.value); }, more: (a) => act('more', a), give: async (a) => { const r = await act('give', a); if (r.ok) go(r.value); },
  'approve-plan': () => act('approvePlan'), 'reject-plan': () => act('rejectPlan'), 'close-debate': () => act('closeDebate'),
  'add-pack': (a) => act('settings', { addAgent: { pack: a, account: +$('#acc').value } }), 'add-team': async (a) => { const n = +$('#acc').value; for (const k of TEAMS[a]) if (!inTeam(k)) { const r = await act('settings', { addAgent: { pack: k, account: n } }); if (r.error) break; } },
  'night-check': loadNight, 'night-stop': () => act('nightStop'), 'night-seen': () => act('nightSeen'), 'night-start': () => { const x = new Date(), [h, m] = night.until.split(':').map(Number); x.setHours(h, m, 0, 0); if (x <= new Date()) x.setDate(x.getDate() + 1); return act('nightStart', { mode: night.mode, after: night.after, minutes: +night.minutes, until: +x }); },
  cloud: (a, b) => act('cloud', a, b), tel: (a, b) => act('phone', a, b), 'check-update': () => act('checkUpdate'), update: () => act('update'), hush: () => { hush = S.update.version; render(); }, 'bye-stop': () => { act('byeStop'); $('#bye').close(); },
  install: (a) => act('install', a), recheck: loadCheck, setup: () => { go('setup'); loadCheck(); }, sample: async () => { const r = await act('sample'); if (r.ok) go('chat'); }, report: async () => { if ((await act('copy', report())).ok) toast('Hisobot nusxalandi'); }, kill: () => act('stopCmd', term.key), deploy: () => { ask = ''; return act('exec', 'deploy', S.commands.deploy, term.target); },
  file: async (a) => { const r = await act('file', fs.target, a); if (r.ok) { fs.name = a; fs.text = r.value; render(); } }, theme: () => { theme(document.documentElement.dataset.t === 'dark' ? 'light' : 'dark'); render(); },
  'sign-mode': (a) => { sign = { mode: a, error: '', sent: false }; render(); }, social: async (a) => { sign.busy = a; sign.error = ''; render(); const r = await api.call('account', 'signInWith', a); sign.busy = ''; sign.error = r.error && r.error !== 'Kirish bekor qilindi.' ? r.error : ''; if (r.ok) { localStorage.removeItem('akkauntsiz'); if (!S.project) loadCheck(); loadCloud(); } render(); }, 'social-cancel': () => api.call('account', 'cancel'),
  'skip-sign': () => { localStorage.setItem('akkauntsiz', '1'); render(); if (!S.project) loadCheck(); }, 'sign-out': async () => { await act('account', 'signOut'); localStorage.setItem('akkauntsiz', '1'); cloud = { list: null, open: null, log: [] }; render(); }, sync: async () => { await act('account', 'sync'); loadCloud(); },
  'cloud-open': (a) => { cloud.open = cloud.list.find((p) => p.id === a); return actions['cloud-chat'](cloud.open.chats[0].id); }, 'cloud-chat': async (a) => { cloud.chat = a; cloud.log = []; render(); const r = await act('account', 'chat', a); if (cloud.chat === a) { cloud.log = r.value || []; render(); } }, 'cloud-close': () => { cloud.open = null; render(); },
  'cloud-forget': (a, _b, el) => menu(el, [{ icon: 'trash-2', label: T('Buluddan butunlay o‘chirish'), bad: true, fn: async () => { await act('account', 'forget', a); loadCloud(); } }]),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button,[role=button]'); if (!b || b.closest('#menu,#hits')) return;
  if (b.dataset.view) go(b.dataset.view); else if (b.dataset.act) { b.disabled = true; Promise.resolve(actions[b.dataset.act](b.dataset.a, b.dataset.b, b)).finally(() => { if (b.isConnected) b.disabled = false; }); }
});
$('#project').onclick = (e) => menu(e.currentTarget, [...S.projects.map((p) => ({ icon: 'folder', label: p.name + (p.need && p.root !== projRoot ? ` (${p.need})` : ''), on: p.root === projRoot, fn: () => act('switch', p.root) })), '-', { icon: 'plus', label: T('Loyihani ochish'), fn: () => act('pick') }, { icon: 'folder-open', label: T('Finder’da ochish'), fn: () => act('folder') }, { icon: 'x', label: T('Loyihani yopish'), fn: () => act('closeProject') }]);
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.k; if (k) e.target.open ? opened.add(k) : opened.delete(k); }, true);
document.addEventListener('change', (e) => { const d = e.target.dataset, v = e.target.value;
  if (d.night) { night[d.night] = v; e.target.blur(); render(); return; }
  if (d.pick) { e.target.blur(); if (d.pick === 'web') { web.target = v; loadWeb(); } if (d.pick === 'files') { fs.target = v; loadFiles(); } if (d.pick === 'term') { term.target = v; render(); } if (d.pick === 'cmd') { term.key = v; ask = ''; render(); } return; }
  if (d.set) { e.target.blur(); act('settings', d.set === 'lang' ? { lang: v } : { [d.set]: { [d.id]: d.set === 'accounts' ? +v : v } }); } });
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'composer') { const t = $('#cmd').value.trim(), id = view, now = sendNow; sendNow = false; if (!t) return; if ((await act('send', id, t, now)).ok) { drafts[id] = ''; if (view === id) { $('#cmd').value = ''; grow(); } $('#view').scrollTop = 1e9; } return; }
  const d = Object.fromEntries(new FormData(f)), k = f.dataset.form; f.contains(document.activeElement) && document.activeElement.blur(); let r;
  if (k === 'new') {
    if (!d.text.trim()) return;
    if (comp.mode === 'goal') { f.reset(); r = await act('plan', d.text); } else if (comp.mode === 'ask') r = await act('debate', d.text);
    else { let at; if (d.time) { const x = new Date(); x.setHours(...d.time.split(':').map(Number), 0, 0); if (x <= new Date()) x.setDate(x.getDate() + 1); at = +x; } r = await act('add', d.agent, d.text, at); }
    if (r.ok) document.querySelectorAll('.compose textarea,.compose input').forEach((i) => { i.value = ''; }); else if (comp.mode === 'goal' && $('.compose textarea')) $('.compose textarea').value = d.text; return render();
  }
  if (k === 'sign') {
    const b = f.querySelector('[type=submit]'); b.disabled = true; r = await api.call('account', sign.mode === 'up' ? 'signUp' : sign.mode === 'reset' ? 'reset' : 'signIn', d.email, d.password, d.uname); b.disabled = false; sign.error = r.error || ''; if (r.ok && sign.mode === 'reset') sign.sent = true;
    if (r.ok && sign.mode !== 'reset') { localStorage.removeItem('akkauntsiz'); f.reset(); if (!S.project) loadCheck(); loadCloud(); } return render();
  }
  if (k === 'remove-account') { r = await act('account', 'remove', d.password); f.reset(); if (r.ok) { localStorage.setItem('akkauntsiz', '1'); toast('Akkaunt o‘chirildi'); } return render(); }
  if (k === 'agent') r = await act('settings', { addAgent: { name: d.aname, role: d.role } });
  if (k === 'telegram') r = await act('telegram', d.token);
  if (k === 'budget') { if ((await act('settings', { budget: d })).ok) toast('Saqlandi'); return; }
  if (k === 'url') { if (d.url.trim()) await act('web', 'go', d.url); return; }
  if (k === 'memory' || k === 'lessons') { r = await act(k === 'memory' ? 'setMemory' : 'setLessons', d[k]); if (k === 'memory') memo = d.memory; else book = d.lessons; if (r.ok) toast('Saqlandi'); return render(); }
  if (k === 'exec') { const c = d[`cmd_${term.key}`].trim(); if (term.key === 'boshqa') term.other = c; else await act('command', term.key, c); if (term.key === 'deploy' && c) ask = 'deploy'; else await act('exec', term.key, c, term.target); return render(); }
  if (r?.ok) document.querySelectorAll(`form[data-form="${k}"] input`).forEach((i) => { i.value = ''; }); render();
});
let sendNow = false;
document.addEventListener('input', (e) => { if (e.target.id === 'fq') { fs.q = e.target.value; $('#flist').innerHTML = fileRows(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.compose textarea') && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === 'Enter' && e.target.matches?.('g[data-view]')) go(e.target.dataset.view); });
$('#mic').onclick = () => { $('#cmd').focus(); act('dictate'); };
async function attach(list) {
  if (!isAgent() || !S.project) return;
  for (const f of list) { const r = await act('attach', f.name || 'rasm.png', new Uint8Array(await f.arrayBuffer())); if (r.ok) { const c = $('#cmd'); c.value = `${c.value}${c.value && !c.value.endsWith('\n') ? '\n' : ''}${r.value}\n`; grow(); c.focus(); } }
}
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); attach([...e.dataTransfer.files]); });
$('#cmd').addEventListener('paste', (e) => { if (e.clipboardData.files.length) { e.preventDefault(); attach([...e.clipboardData.files]); } });
$('#stop').onclick = () => act('stop', view);
$('#cmd').oninput = grow;
$('#cmd').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendNow = e.metaKey || e.ctrlKey; $('#composer').requestSubmit(); } };

// ⌘K
const fill = (t) => { if (!isAgent()) go('chat'); $('#cmd').value = t; grow(); $('#cmd').focus(); };
const tab = (v, f) => () => { f?.(); go(v); };
const commands = () => [
  ...S.perms.map((p) => [`${T('Ruxsatingiz kerak')}: ${name(p.agent)}`, () => go(p.agent)]), ...ORDER.map((id) => [name(id), () => go(id)]),
  ...ORDER.filter((id) => writer(id) && active(id)?.status === 'tayyor' && !S.busy[id]).map((id) => [`${T('Birlashtirish')}: ${name(id)}`, () => { go(id); act('merge', id); }]), ...ORDER.filter((id) => S.busy[id]).map((id) => [`${T('To‘xtatish')}: ${name(id)}`, () => act('stop', id)]),
  [T('Vazifalar'), tab('tasks')], [T('Ko‘rinish'), tab('work', () => { workTab = 'web'; })], [T('Fayllar'), tab('work', () => { workTab = 'files'; })], [T('Terminal'), tab('work', () => { workTab = 'term'; })], [T('Jamoa'), tab('team', () => { teamTab = 'team'; })], [T('Agent qo‘shish'), actions['go-add']], [T('Tungi smena'), tab('night')], ...TABS.map(([k, , l]) => [`${T('Sozlamalar')}: ${T(l)}`, tab('settings', () => { setTab = k; })]),
  ...(isAgent() && $('#cmd').value.trim() ? [[T('Yozilgan matnni shablon qilish'), () => act('settings', { addTemplate: $('#cmd').value })]] : []), ...S.settings.templates.map((t) => [`${T('Shablon')}: ${t.slice(0, 70)}`, () => fill(t)]), ...S.projects.filter((p) => p.root !== projRoot).map((p) => [p.name, () => act('switch', p.root)]),
  [T(S.settings.away ? 'Qaytdim' : 'Men yo‘qman'), actions.away], [T('Qorong‘i mavzu'), actions.theme], [T('Loyihani ochish'), () => act('pick')],
];
const norm = (s) => s.toLowerCase().replace(/[‘’'`]/g, ''), hits = () => commands().filter(([l]) => norm(l).includes(norm($('#q').value)));
function drawHits() { const h = hits(); picked = Math.max(0, Math.min(picked, h.length - 1)); $('#hits').innerHTML = h.map(([l], i) => `<button class="${i === picked ? 'on' : ''}" data-i="${i}">${esc(l)}</button>`).join('') || `<p class="mute">${T('Hech narsa topilmadi')}</p>`; $('#hits .on')?.scrollIntoView({ block: 'nearest' }); }
function palette() { if (!S?.project || gate() || $('#palette').open) return; $('#q').value = ''; picked = 0; drawHits(); $('#palette').showModal(); placeWeb(); }
$('#palette').addEventListener('close', () => placeWeb());
const choose = (i) => { const h = hits()[i]; if (h) { $('#palette').close(); h[1](); } };
$('#q').oninput = () => { picked = 0; drawHits(); };
$('#q').onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); picked += e.key === 'ArrowDown' ? 1 : -1; drawHits(); } if (e.key === 'Enter') { e.preventDefault(); choose(picked); } };
$('#hits').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) choose(+b.dataset.i); };
$('#palette').onclick = (e) => { if (e.target === $('#palette')) $('#palette').close(); };
document.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) return; if (e.key === 'k') { e.preventDefault(); palette(); } if (e.key === ',') { e.preventDefault(); go('settings'); } if ('12345'.includes(e.key) && S?.project && !gate() && !$('#palette').open) { e.preventDefault(); go(NAV[e.key - 1][0]); } });

theme(localStorage.getItem('mavzu') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
api.onState((s) => { const was = S?.account.user?.email; S = s; render(); if (was !== s.account.user?.email && view === 'settings') loadCloud(); }); api.onGo(go);
api.onBye((x) => { $('#bye').innerHTML = `<h2>${T(x.k === 'uxlat' ? 'Mac bir daqiqadan keyin uxlaydi' : 'Mac bir daqiqadan keyin o‘chadi')}</h2><div class="acts">${btn('Bekor qilish', 'bye-stop')}</div>`; api.call('web', 'hide'); $('#bye').showModal(); });
window.addEventListener('focus', () => { if (view === 'settings') loadAuth(); if (S && (!S.project || view === 'setup') && check) loadCheck(); });
api.call('state').then((r) => { S = r.value; for (const l of Object.values(S.log)) l.forEach((m) => seen.add(m.id)); ORDER = Object.keys(S.agents); go(S.nightReport ? 'night' : ORDER.find(need) || (ORDER.includes('a') ? 'a' : ORDER[0])); if (!S.project) loadCheck(); });
