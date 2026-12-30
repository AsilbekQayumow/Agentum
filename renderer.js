const $ = (q) => document.querySelector(q);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ORDER = ['b', 'a', 'c'];
const writer = (id) => ORDER.includes(id) && id !== 'c';
const PAGES = ['doska', 'jamoa', 'korinish', 'fayllar', 'terminal', 'tarix', 'tun', 'sozlamalar'];
const PNAME = { doska: 'Doska', jamoa: 'Jamoa', tun: 'Tungi smena', korinish: 'Ko‘rinish', fayllar: 'Fayllar', terminal: 'Terminal', tarix: 'Tarix', sozlamalar: 'Sozlamalar' };
const DONE = ['topshirildi', 'birlashtirildi', 'qaytarildi', 'bekor'];
const LABEL = { bajarilmoqda: 'Bajarilmoqda', tekshiruvda: 'Tekshiruvda', tayyor: 'Tayyor', toxtadi: 'To‘xtadi', saqlandi: 'Saqlab qo‘yilgan', topshirildi: 'Topshirildi', birlashtirildi: 'Birlashtirildi', qaytarildi: 'Qaytarildi', bekor: 'Bekor qilindi' };
let S = null, view = 'a', side = true, diff = { task: null, files: [] }, diffKey = '', auth = {}, ask = '', picked = 0, projRoot = '';
let web = { target: 'c', error: '', phone: false, box: '' }, book = null, night = { check: null, mode: 'muvozanat', after: 'hech', minutes: 45, until: '07:00' }, bye = null, fs = { target: 'c', list: [], q: '', name: '', text: '' }, term = { key: 'test', target: 'c', other: '' }, memo = null;
const drafts = {}, seen = new Set(), cache = new WeakMap(), opened = new Set();
const isAgent = () => ORDER.includes(view);
const name = (id) => T(S.agents[id]?.name || '—');
const active = (id) => S.tasks.find((t) => t.agent === id && ['bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi'].includes(t.status));
const need = (id) => S.perms.some((p) => p.agent === id);
const put = (el, html) => { if (cache.get(el) !== html) { cache.set(el, html); el.innerHTML = html; } };

// Qayta chizilganda yozilayotgan matn yo'qolmasin
function keep(el, html) {
  const old = [...el.querySelectorAll('form input, form textarea')].map((i) => [i.name, i.value]);
  put(el, html);
  for (const [n, v] of old) { const i = el.querySelector(`form [name="${n}"]`); if (i && v) i.value = v; }
}
let tt;
function toast(t) { $('#toast').textContent = T(t); $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 6000); }
async function act(n, ...a) { const r = await api.call(n, ...a); if (r.error) toast(r.error); return r; }

function status(id) {
  if (need(id)) return ['Ruxsatingizni kutmoqda', 'need'];
  const t = writer(id) && active(id), rev = t && t.status === 'tekshiruvda';
  if (S.busy[id]) return [rev ? 'Tekshiruvni kutmoqda' : id === 'c' ? 'Tekshiryapti' : 'Ishlayapti', rev ? '' : 'work'];
  if (t?.status === 'tayyor') return ['Tasdig‘ingizni kutmoqda', 'need'];
  if (t?.status === 'toxtadi') return ['To‘xtadi', 'need'];
  return ['Bo‘sh', ''];
}
// Bir marta paydo bo'lgan narsa qayta animatsiya qilinmaydi
const fresh = (k) => (seen.has(k) ? '' : (setTimeout(() => seen.add(k), 500), ' fresh'));

function logHtml(id) {
  const l = S.log[id] || []; let out = '';
  for (let i = 0; i < l.length; i++) {
    const m = l[i];
    if (m.type === 'tool') {
      const g = [m]; while (l[i + 1]?.type === 'tool') g.push(l[++i]);
      const edits = g.filter((x) => /^(Edit|Write|MultiEdit) /.test(x.text)).length;
      const head = [edits && `${edits} ${T('ta tahrir')}`, g.length - edits && `${g.length - edits} ${T('ta boshqa amal')}`].filter(Boolean).join(', ');
      out += `<details data-k="${m.id}"${opened.has(m.id) ? ' open' : ''}><summary>${head}</summary><div class="mono">${g.map((x) => esc(x.text)).join('\n')}</div></details>`;
    } else if (m.type === 'peer') out += `<div class="peer msg"><b>${T(id === 'c' ? 'Tekshirishga keldi' : 'Boshqa agentdan')}</b>${esc(m.text)}</div>`;
    else if (m.type === 'me') out += `<p class="msg me${m.text.length > 160 ? ' long' : ''}">${esc(m.text)}</p>`;
    else out += `<p class="msg ${m.type === 'error' ? 'sig' : m.type === 'info' ? 'mute' : ''}">${esc(m.type === 'text' ? m.text.replace(/\n?\**(XULOSA|ESLAB QOL|XABAR [^:\n]+|SABOQ):.*$/gm, '').trim() || T('Muammo topilmadi.') : T(m.text))}</p>`;
  }
  return out;
}
const askHtml = (p) => `<section class="ask${fresh(p.id)}"><div><div class="sig">${T(p.danger ? 'Ehtiyot bo‘ling: xavfli amal' : 'Ruxsatingiz kerak')}</div><code>${esc(p.text)}</code></div>
  <div class="acts"><button class="btn" data-act="answer" data-a="${p.id}" data-b="bir">${T('Ruxsat berish')}</button>${p.danger ? '' : `<button class="btn alt" data-act="answer" data-a="${p.id}" data-b="doim">${T('Shu seansda doim')}</button>`}<button class="btn bare" data-act="answer" data-a="${p.id}" data-b="rad">${T('Rad etish')}</button></div></section>`;

function chat() {
  const id = view, body = logHtml(id);
  const empty = T(id === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifa bering');
  const hint = id === 'c' ? 'Tekshiruvchi kodni o‘qiydi, lekin o‘zgartirmaydi. Boshqa agentlar ishini o‘zi tekshiradi.' : 'U alohida nusxada ishlaydi. Ish tekshiruvdan o‘tadi va siz tasdiqlamaguncha loyihaga qo‘shilmaydi.';
  return `<div class="col">${body || `<h1>${empty}</h1><p class="msg mute">${T(hint)}</p>`}${S.perms.filter((p) => p.agent === id).map(askHtml).join('')}</div>`;
}
function taskCard(t) {
  const who = `<small>${name(t.agent)}${t.status !== 'kutmoqda' ? ` · ${T(LABEL[t.status])}` : t.startAt ? ` · ${new Date(t.startAt).toTimeString().slice(0, 5)}` : ''}</small>`;
  let b = '';
  if (t.status === 'saqlandi') b = `<button class="ghost" data-act="unpark" data-a="${t.id}">${T('Ko‘rib chiqish')}</button>`;
  else if (t.status === 'kutmoqda') b = `<button class="ghost" data-act="start" data-a="${t.id}">${T('Boshlash')}</button><button class="ghost mute" data-act="remove" data-a="${t.id}">${T('O‘chirish')}</button>`;
  else if (t.status === 'birlashtirildi') b = `<button class="ghost mute" data-act="undo" data-a="${t.id}">${T('Orqaga qaytarish')}</button>`;
  else if (!DONE.includes(t.status)) b = `<button class="ghost" data-view="${t.agent}">${T('Ochish')}</button>`;
  return `<div class="task"><p>${esc(t.title)}</p>${who}<div class="acts">${b}</div></div>`;
}
function board() {
  const cols = [['Kutmoqda', S.tasks.filter((t) => t.status === 'kutmoqda')], ['Jarayonda', S.tasks.filter((t) => LABEL[t.status] && !DONE.includes(t.status))], ['Yakunlangan', S.tasks.filter((t) => DONE.includes(t.status)).reverse().slice(0, 20)]];
  const d = S.debate, opts = ORDER.filter(writer).map((id) => `<option value="${id}">${name(id)}</option>`).join(''), plan = S.tasks.filter((t) => t.status === 'taklif');
  const deb = d ? `<section class="debate"><div class="wide"><h2>${esc(d.q)}</h2>${d.busy ? `<span class="mute">${T('O‘ylashmoqda…')}</span>` : `<button class="ghost mute" data-act="close-debate">${T('Yopish')}</button>`}</div>${d.why ? `<p class="msg wide">${esc(d.why)}</p>` : ''}<div class="two">${d.items.map((x, i) => `<div class="peer msg${d.best === i ? ' best' : ''}"><b>${T(x.name || name(x.agent))}${d.best === i ? ` · ${T('tavsiya')}` : ''}</b>${esc(x.text)}${d.busy || x.failed ? '' : `<div class="acts"><button class="btn${d.best === i ? '' : ' alt'}" data-act="choose" data-a="${i}">${T('Shuni tanlash')}</button></div>`}</div>`).join('')}</div></section>` : '';
  const pl = plan.length ? `<section class="plan"><div class="wide"><h2>${T('Reja tayyor')}</h2><div class="acts"><button class="btn" data-act="approve-plan">${T('Tasdiqlash va boshlash')}</button><button class="btn bare" data-act="reject-plan">${T('Rad etish')}</button></div></div><ol>${plan.map((t) => `<li><div class="msg">${esc(t.title)}</div><small class="mute">${name(t.agent)}${t.after ? ` · ${LANG === 'uz' ? `${plan.findIndex((x) => x.id === t.after) + 1}-vazifadan keyin` : `${T('vazifadan keyin')} ${plan.findIndex((x) => x.id === t.after) + 1}`}` : ''}</small> <button class="ghost mute" data-act="remove" data-a="${t.id}">${T('O‘chirish')}</button></li>`).join('')}</ol></section>` : '';
  return `<div class="wide"><h1>${T('Doska')}</h1></div>
  <form class="new" data-form="plan"><input name="goal" aria-label="${T('Maqsad')}" placeholder="${T('Maqsadni yozing: vazifalarga bo‘linadi')}"><button class="btn"${S.busy.c ? ' disabled' : ''}>${T(S.busy.c ? 'Band…' : 'Reja tuzish')}</button></form>${pl}
  <form class="new" data-form="add"><input name="title" aria-label="${T('Vazifa')}" placeholder="${T('Yoki bitta vazifa')}"><input class="time" type="time" name="time" aria-label="${T('Boshlanish vaqti')}" title="${T('Boshlanish vaqti')}"><select name="agent" aria-label="${T('Agentlar')}">${opts}</select><button class="btn alt">${T('Qo‘shish')}</button></form>
  <form class="new" data-form="debate"><input name="question" aria-label="${T('Savol')}" placeholder="${T('Kengashdan so‘rang: uch xil yechim va tavsiya')}"><button class="btn alt"${d?.busy ? ' disabled' : ''}>${T('Solishtirish')}</button></form>${deb}
  <div class="board">${cols.map(([h, l]) => `<section><h2 class="mute">${T(h)} · ${l.length}</h2>${l.map(taskCard).join('')}</section>`).join('')}</div>`;
}
const targets = (sel, act) => `<select data-pick="${act}" aria-label="${T('Loyihalar')}"><option value="c">${T('Asosiy loyiha')}</option>${ORDER.filter(writer).map((id) => `<option value="${id}"${sel === id ? ' selected' : ''}>${name(id)}</option>`).join('')}</select>`;
function preview() {
  return `<div class="bar"><h1>${T('Ko‘rinish')}</h1><div class="acts">${targets(web.target, 'web')}<button class="btn alt" data-act="phone">${T(web.phone ? 'Telefon' : 'Kompyuter')}</button><button class="btn alt" data-act="pick-el">${T('Joyni ko‘rsatish')}</button></div></div>
  <form class="new full" data-form="url"><button type="button" class="btn alt" data-act="web-back" aria-label="${T('Orqaga')}">‹</button><button type="button" class="btn alt" data-act="web-reload">${T('Yangilash')}</button><input class="mono" name="url" value="${esc(S.web?.url || '')}" aria-label="${T('Manzil')}" placeholder="${T('Manzil')}" spellcheck="false"></form>
  <div id="webbox" class="${web.phone ? 'phone' : ''}">${web.error ? `<p class="msg mute">${esc(T(web.error))}</p>` : ''}</div>`;
}
// Brauzer oynaning o'zida chiziladi: joyini shu yerdan beramiz
async function placeWeb(fresh) {
  const el = view === 'korinish' && S.project && !$('#palette').open && $('#webbox');
  if (!el) { if (web.box) { web.box = ''; api.call('web', 'hide'); } return; }
  const b = el.getBoundingClientRect(), box = { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 }, k = web.target + projRoot + JSON.stringify(box);
  if (k === web.box && !fresh) return; web.box = k;
  const r = await api.call('web', 'show', web.target, box, fresh); const e = r.error || ''; if (e !== web.error) { web.error = e; if (e) { web.box = ''; api.call('web', 'hide'); } if (view === 'korinish') put($('#view'), preview()); }
}
const loadWeb = () => { web.error = ''; web.box = ''; if (view === 'korinish') { put($('#view'), preview()); placeWeb(true); } };
addEventListener('resize', () => placeWeb());

// ---------- jamoa: jonli sxema va katalog ----------
const TEAMS = { 'Sayt': ['architect', 'designer', 'frontend', 'backend', 'tester'], 'Mobil ilova': ['architect', 'designer', 'mobile', 'backend', 'tester'], 'O‘yin': ['architect', 'game', '3d-artist', 'tester'], 'Nashrga tayyorlash': ['security', 'tester', 'devops', 'docs'] };
const FLOW = { vazifa: 'vazifa berdi', tekshiruv: 'tekshiruvga yubordi', tuzatish: 'tuzatishga qaytardi', tasdiq: 'tasdiqladi', xabar: 'xabar yozdi', topshirish: 'ishni topshirdi' };
function team() {
  const W = 760, H = 400, l = ORDER.filter(writer), at = { c: [W / 2, H / 2] };
  l.forEach((id, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / l.length + (l.length === 2 ? Math.PI / 2 : 0); at[id] = [W / 2 + Math.cos(a) * 285, H / 2 + Math.sin(a) * 155]; });
  const recent = {}; for (const f of S.flow) if (at[f.from] && at[f.to]) recent[[f.from, f.to].sort().join()] = f;
  const lines = Object.values(recent).map((f) => { const [x1, y1] = at[f.from], [x2, y2] = at[f.to], hot = Date.now() - f.at < 60000 || S.busy[f.to] && f.at === Math.max(...S.flow.filter((x) => x.to === f.to).map((x) => x.at)); return `<path class="edge${hot ? ' hot' : ''}" d="M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * 0.12} ${(y1 + y2) / 2 - (x2 - x1) * 0.12} ${x2} ${y2}"/>`; }).join('');
  const nodes = ORDER.map((id) => { const [x, y] = at[id], [t, k] = status(id); return `<g class="node ${k}" data-view="${id}" role="button" tabindex="0" aria-label="${name(id)}: ${T(t)}"><rect x="${x - 84}" y="${y - 27}" width="168" height="54" rx="14"/><circle cx="${x - 66}" cy="${y - 7}" r="4"/><text x="${x - 54}" y="${y - 3}">${name(id)}</text><text class="sub" x="${x - 54}" y="${y + 15}">${T(t).slice(0, 21)}</text></g>`; }).join('');
  return `<div class="wide"><h1>${T('Jamoa')}</h1><button class="btn alt" data-view="katalog">+ ${T('Agent qo‘shish')}</button></div><svg class="team" viewBox="0 0 ${W} ${H}">${lines}${nodes}</svg>
  <div class="wide flow"><h2>${T('Oxirgi harakatlar')}</h2>${S.flow.slice(-12).reverse().map((f) => `<p><span class="mute">${new Date(f.at).toTimeString().slice(0, 5)}</span> ${name(f.from)} → ${name(f.to)} <span class="mute">${T(FLOW[f.kind])}</span></p>`).join('') || `<p class="mute">${T('Hali harakat yo‘q.')}</p>`}</div>`;
}
const inTeam = (k) => Object.values(S.agents).some((a) => a.pack === k);
function catalog() {
  const L = S.settings.lang, nm = (k) => esc(k.name[L] || k.name.uz), MODE = { write: 'Kod yozadi', read: 'Faqat o‘qiydi', web: 'O‘qiydi va internetdan qidiradi' };
  return `<div class="wide"><h1>${T('Agent qo‘shish')}</h1><select id="acc" aria-label="${T('akkaunt')}">${[1, 2].map((n) => `<option value="${n}">${n}-${T('akkaunt')}</option>`).join('')}</select></div>
  <div class="wide teams"><span class="mute">${T('Tayyor jamoalar')}</span><div class="acts">${Object.keys(TEAMS).map((k) => `<button class="btn alt" data-act="add-team" data-a="${k}">${T(k)}</button>`).join('')}</div></div>
  <div class="cat">${S.catalog.map((k) => `<section><h2>${nm(k)}</h2><p class="mute">${esc(T(k.when))}</p><small class="mute">${T(MODE[k.mode])}${k.needs.length ? ` · ${T('kerak')}: ${esc(k.needs.map(T).join(', '))}` : ''}</small>${inTeam(k.id) ? `<span class="mute">${T('Jamoada')}</span>` : `<button class="btn alt" data-act="add-pack" data-a="${k.id}">${T('Qo‘shish')}</button>`}</section>`).join('')}</div>
  <div class="wide"><h2>${T('O‘zingizniki')}</h2></div><form class="new" data-form="agent"><input name="aname" aria-label="${T('Nomi')}" placeholder="${T('Yangi agent')}"><input name="role" aria-label="${T('Nima bilan shug‘ullanadi')}" placeholder="${T('Nima bilan shug‘ullanadi')}"><button class="btn alt">${T('Qo‘shish')}</button></form><p class="wide mute">${T('Agentlar ko‘paysa, limit tezroq tugaydi. 2–3 tadan boshlang.')}</p>`;
}

// ---------- tungi smena ----------
const MODE = { tejamkor: ['Tejamkor', 'Bir vaqtda 1 agent'], muvozanat: ['Muvozanat', 'Bir vaqtda 2 agent'], toliq: ['To‘liq', 'Bir vaqtda 3 agent, faqat zaryadkada'] };
const clock = (t) => new Date(t).toTimeString().slice(0, 5);
function nightView() {
  const n = S.night, r = S.nightReport;
  if (n) return `<div class="col"><h1>${T('Tungi smena ishlayapti')}</h1><div class="stats"><div><b>${n.total - n.left}/${n.total}</b><span>${T('vazifa')}</span></div><div><b>${n.pct == null ? '—' : `${n.pct}%`}</b><span>${T(n.ac ? 'zaryadkada' : 'batareyada')}</span></div><div><b>${n.rate == null ? '—' : `${n.rate}%`}</b><span>${T('soatiga sarf')}</span></div><div><b>${clock(n.until)}</b><span>${T('tugaydi')}</span></div></div>
    ${n.note ? `<p class="msg sig">${T(n.note)}</p>` : ''}${n.lasts ? `<p class="msg mute">${T('Shu sarfda batareya yetadi')}: ${clock(n.lasts)}</p>` : ''}<p class="msg mute">${T(MODE[n.mode][0])}. ${n.deferred} ${T('ta ruxsat ertalabga qoldi')}, ${n.refused} ${T('tasi rad etildi')}.</p><div class="acts"><button class="btn alt" data-act="night-stop">${T('To‘xtatish')}</button></div></div>`;
  const rep = r ? `<section class="peer rep"><div class="wide"><h2>${T('Tungi hisobot')}, ${clock(r.began)}–${clock(r.ended)}</h2><button class="ghost mute" data-act="night-seen">${T('Yopish')}</button></div><p class="mute">${T(r.why)}. ${r.pct[0] == null ? '' : `${T('Batareya')}: ${r.pct[0]}% → ${r.pct[1]}%. `}${T('Sarflandi')}: ${r.tokens.toLocaleString('ru')} ${T('token')}</p>
    ${r.tasks.map((t) => { const now = S.tasks.find((x) => x.id === t.id); return `<div class="set"><span>${esc(t.title.split('\n')[0])}<br><small class="${(t.parked || t.status) === 'toxtadi' ? 'sig' : 'mute'}">${name(t.agent)} · ${T(LABEL[t.parked || t.status] || (t.status === 'javob' ? 'Javob berildi' : 'Boshlanmadi'))}${t.note ? `. ${esc(T(t.note))}` : ''}${t.untested ? ` ${T('Test o‘tkazilmadi.')}` : ''}</small></span><span></span>${now?.status === 'saqlandi' ? `<button class="btn alt" data-act="unpark" data-a="${t.id}">${T('Ko‘rib chiqish')}</button>` : '<span></span>'}</div>`; }).join('')}
    ${r.deferred.length + r.refused.length ? `<h2>${T('Ruxsatlar')}</h2>${[...r.deferred.map((x) => [x, 'Sizni kutadi']), ...r.refused.map((x) => [x, 'Rad etildi'])].map(([x, l]) => `<div><small class="mute">${name(x.agent)} · ${T(l)}</small><code class="mono">${esc(x.text)}</code></div>`).join('')}` : ''}</section>` : '';
  const c = night.check, opt = (k, l) => l.map(([v, t]) => `<option value="${v}"${String(night[k]) === String(v) ? ' selected' : ''}>${T(t)}</option>`).join('');
  return `<div class="col"><h1>${T('Tungi smena')}</h1><p class="msg mute">${T('Doskadagi kutayotgan vazifalar tunda ketma-ket bajariladi. Hech narsa o‘zi birlashtirilmaydi: ertalab ko‘rib chiqasiz.')}</p>${rep}
  <div class="checks">${c ? c.map((x) => `<div class="set"><span><i class="tick ${x.ok ? 'ok' : ''}"></i><span class="${!x.ok && x.must ? 'sig' : ''}">${esc(T(x.text))}</span></span></div>`).join('') : `<p class="mute">${T('Tekshirilmoqda…')}</p>`}</div>
  <div class="set"><span>${T('Quvvat rejimi')}<br><small class="mute">${T(MODE[night.mode][1])}</small></span><span></span><select data-night="mode" aria-label="${T('Quvvat rejimi')}">${opt('mode', Object.entries(MODE).map(([k, v]) => [k, v[0]]))}</select></div>
  <div class="set"><span>${T('Tugash vaqti')}</span><span></span><input class="time" type="time" data-night="until" value="${night.until}" aria-label="${T('Tugash vaqti')}"></div>
  <div class="set"><span>${T('Bir vazifaga vaqt')}</span><span></span><select data-night="minutes" aria-label="${T('Bir vazifaga vaqt')}">${opt('minutes', [20, 45, 90, 180].map((m) => [m, `${m} ${T('daqiqa')}`]))}</select></div>
  <div class="set"><span>${T('Tugagach')}</span><span></span><select data-night="after" aria-label="${T('Tugagach')}">${opt('after', [['hech', 'Hech narsa qilmaslik'], ['uxlat', 'Mac’ni uxlatish'], ['ochir', 'Mac’ni o‘chirish']])}</select></div>
  <details data-k="tun-ruxsat"${opened.has('tun-ruxsat') ? ' open' : ''}><summary>${T('Tunda nimaga ruxsat bor')}</summary><p class="msg mute">${T('Avtomatik: o‘qish, agent papkasiga yozish, siz belgilagan test va yig‘ish buyrug‘i.\nErtalabga qoladi: paket o‘rnatish, boshqa saytlar, ro‘yxatda yo‘q buyruqlar.\nDoim rad: o‘chirish, push, deploy, sudo, maxfiy fayllar.\nBatareya 30% ga tushsa yangi vazifa boshlanmaydi, 15% da ish saqlanib to‘xtaydi.')}</p></details>
  <div class="acts"><button class="btn" data-act="night-start"${!c || c.some((x) => x.must && !x.ok) ? ' disabled' : ''}>${T('Smenani boshlash')}</button><button class="btn bare" data-act="night-check">${T('Qayta tekshirish')}</button></div></div>`;
}
async function loadNight() { night.check = null; const r = await api.call('nightCheck'); night.check = r.value || []; if (view === 'tun') render(); }
const fileRows = () => fs.list.filter((f) => f.toLowerCase().includes(fs.q.toLowerCase())).slice(0, 400).map((f) => `<button class="row mono" data-act="file" data-a="${esc(f)}" aria-current="${f === fs.name}">${esc(f)}</button>`).join('');
function filesView() {
  return `<div class="bar"><h1>${T('Fayllar')}</h1><div class="acts">${targets(fs.target, 'files')}</div></div><div class="split"><div><input id="fq" type="text" aria-label="${T('Fayl qidirish')}" placeholder="${T('Fayl qidirish')}" value="${esc(fs.q)}"><div id="flist">${fileRows()}</div></div><pre class="file">${fs.name ? esc(fs.text) : T('Fayl tanlang')}</pre></div>`;
}
async function loadFiles() { const r = await act('files', fs.target); fs.list = r.value || []; fs.name = ''; fs.text = ''; if (view === 'fayllar') render(); }
const CMD = { test: 'Test', dev: 'Ishga tushirish', build: 'Yig‘ish', deploy: 'Deploy', boshqa: 'Boshqa' };
function terminal() {
  const c = S.cmds[term.key], val = term.key === 'boshqa' ? term.other : S.commands[term.key] || '';
  return `<div class="bar"><h1>${T('Terminal')}</h1><div class="acts">${targets(term.target, 'term')}</div></div>
  <div class="tabs">${Object.entries(CMD).map(([k, l]) => `<button class="ghost" data-act="tab" data-a="${k}" aria-current="${k === term.key}">${T(l)}${S.cmds[k]?.running ? ' ●' : ''}</button>`).join('')}</div>
  <form class="new full" data-form="exec"><input class="mono" name="cmd_${term.key}" value="${esc(val)}" aria-label="${T('Buyruq')}" placeholder="${T('Buyruq yozilmagan')}">${c?.running ? `<button type="button" class="btn alt" data-act="kill">${T('To‘xtatish')}</button>` : `<button class="btn">${T('Ishga tushir')}</button>`}</form>
  ${ask === 'deploy' ? `<div class="ask"><div>${T('Deploy qilinsinmi? Sayt hammaga ko‘rinadi.')}</div><div class="acts"><button class="btn" data-act="deploy">${T('Ha, deploy')}</button><button class="btn bare" data-act="keep">${T('Yo‘q')}</button></div></div>` : ''}
  <pre class="out" id="out">${c ? `$ ${esc(c.command)}\n${esc(c.out)}${c.running ? '' : `\n[${c.code}]`}` : ''}</pre>`;
}
function history() {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6 + i); return d; });
  const sum = days.map((d) => [1, 2].map((n) => S.stats.filter((x) => x.acc === n && new Date(x.at).toDateString() === d.toDateString()).reduce((a, x) => a + x.tokens, 0)));
  const max = Math.max(1, ...sum.flat()), total = [0, 1].map((n) => sum.reduce((a, x) => a + x[n], 0));
  const bars = `<svg class="bars" viewBox="0 0 700 130" role="img" aria-label="${T('Oxirgi 7 kun')}: ${total.join(', ')} ${T('token')}">${sum.map((v, i) => v.map((x, n) => `<rect class="k${n}" x="${i * 100 + 18 + n * 30}" y="${100 - (x / max) * 95}" width="26" height="${(x / max) * 95}" rx="3"/>`).join('') + `<text x="${i * 100 + 46}" y="122">${days[i].getDate()}.${String(days[i].getMonth() + 1).padStart(2, '0')}</text>`).join('')}</svg>`;
  const l = S.tasks.filter((t) => t.status !== 'kutmoqda' && LABEL[t.status]).map((t) => [t.doneAt || t.at, t]).sort((a, b) => b[0] - a[0]).slice(0, 80);
  return `<div class="col"><div class="bar"><h1>${T('Tarix')}</h1><button class="btn alt" data-act="report">${T('Kunlik hisobotni nusxalash')}</button></div>${S.missed.length ? `<section class="peer msg"><b>${T('Siz yo‘qligingizda')}</b>${S.missed.map((m) => `${name(m.agent)}. ${esc(m.text)}`).join('\n')}</section>` : ''}
  ${total[0] + total[1] ? `<h2>${T('Oxirgi 7 kun')}</h2>${bars}<p class="msg mute legend"><i class="k0"></i>1-${T('akkaunt')}: ${total[0].toLocaleString('ru')} ${T('token')} <i class="k1"></i>2-${T('akkaunt')}: ${total[1].toLocaleString('ru')} ${T('token')}</p>` : ''}
  ${l.map(([at, t]) => `<div class="set"><span>${esc(t.title.slice(0, 160))}<br><small class="mute">${new Date(at).toLocaleString('ru', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${name(t.agent)} · ${T(LABEL[t.status])}</small></span><span></span>${t.status === 'birlashtirildi' ? `<button class="btn alt" data-act="undo" data-a="${t.id}">${T('Orqaga qaytarish')}</button>` : '<span></span>'}</div>`).join('') || `<p class="msg mute">${T('Hali tarix yo‘q.')}</p>`}</div>`;
}
function settings() {
  const st = S.settings, sw = (k, l) => `<div class="set"><span>${T(l)}</span><span></span><button class="btn alt" aria-pressed="${!!st[k]}" data-act="flip" data-a="${k}">${T(st[k] ? 'Yoqilgan' : 'O‘chirilgan')}</button></div>`;
  const acc = [1, 2].map((n) => { const a = auth[n]; const t = !a ? T('Tekshirilmoqda…') : { kirgan: esc(a.email) || T('Kirilgan'), kirmagan: T('Kirilmagan'), yoq: T('Claude Code o‘rnatilmagan'), nomalum: T('Aniqlab bo‘lmadi') }[a.state];
    return `<div class="set"><div>${n}-${T('akkaunt')}<br><span class="mute">${t}</span></div><button class="btn bare" data-act="figma" data-n="${n}">+ Figma</button><button class="btn alt" data-act="login" data-n="${n}">${T('Kirish')}</button></div>`; }).join('');
  const models = [['', T('Odatiy model')], ['auto', T('Avtomatik tanlash')], ['haiku', 'Haiku'], ['sonnet', 'Sonnet'], ['opus', 'Opus']];
  const ag = ORDER.map((id) => `<div class="set"><span>${name(id)}${id !== 'c' && ORDER.length > 2 ? ` <button class="ghost mute" data-act="rm-agent" data-a="${id}">${T('Olib tashlash')}</button>` : ''}</span><select data-set="accounts" data-id="${id}" aria-label="${name(id)}">${[1, 2].map((n) => `<option value="${n}"${st.accounts[id] === n ? ' selected' : ''}>${n}-${T('akkaunt')}</option>`).join('')}</select><select data-set="models" data-id="${id}" aria-label="${name(id)}">${models.map(([v, l]) => `<option value="${v}"${(st.models[id] || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`).join('');
  const tg = S.telegram, ts = { ochiq: 'Ulanmagan', aloqa: 'Ulanmoqda…', kod: 'Botga shu kodni yuboring', ulandi: 'Ulangan', token: 'Token noto‘g‘ri' }[tg.state];
  return `<div class="col"><h1>${T('Sozlamalar')}</h1>${acc}<p class="msg mute">${T('Kirish Terminal’da, Claude Code’ning o‘zida bo‘ladi. Limit tugasa, ilova akkauntni o‘zi almashtirmaydi.')}</p>
  <h2>${T('Agentlar')}</h2>${ag}<div class="acts"><button class="btn alt" data-view="katalog">+ ${T('Agent qo‘shish')}</button></div>
  <h2>${T('Ish tartibi')}</h2>${sw('review', 'Har bir ishni tekshiruvdan o‘tkazish')}${sw('handoff', 'Tugata olmagan ishni boshqa agentga berish')}${sw('browser', 'Agentlar ichki brauzerdan foydalansin')}${sw('autotest', 'Har ishdan keyin test')}${sw('autonext', 'Rejadagi keyingi vazifani o‘zi boshlash')}${sw('away', 'Men yo‘qman: xavfli amallar rad etiladi')}${sw('mcp', 'Claude Desktop vositalari (Blender, Unity)')}
  <form class="set budget" data-form="budget"><span>${T('Bir vazifa byudjeti')}<br><small class="mute">${T('0 — cheklovsiz')}</small></span><label>${T('daqiqa')}<input type="number" min="0" name="minutes" value="${st.budget.minutes}"></label><label>${T('token')}<input type="number" min="0" step="1000" name="tokens" value="${st.budget.tokens}"></label><button class="btn alt">${T('Saqlash')}</button></form>
  ${phoneSet()}
  ${S.project ? `<h2>${T('Xatolar daftari')}</h2><p class="msg mute">${T('Tekshiruvda topilgan xatolar shu yerga yoziladi va agentlarga har safar eslatiladi.')}</p><form class="stack" data-form="lessons"><textarea name="lessons" rows="5" aria-label="${T('Xatolar daftari')}">${esc(book ?? '')}</textarea><div class="acts"><button class="btn alt">${T('Saqlash')}</button></div></form>` : ''}
  ${S.project ? `<h2>${T('Loyiha xotirasi')}</h2><form class="stack" data-form="memory"><textarea name="memory" rows="6" aria-label="${T('Loyiha xotirasi')}">${esc(memo ?? '')}</textarea><div class="acts"><button class="btn alt">${T('Saqlash')}</button></div></form>` : ''}
  <h2>Telegram</h2><p class="msg ${tg.state === 'token' ? 'sig' : 'mute'}">${T(ts)}${tg.state === 'kod' ? `: <code class="code">${esc(tg.code)}</code>` : ''}</p>${tg.state === 'ochiq' || tg.state === 'token' ? `<form class="new full" data-form="telegram"><input type="password" name="token" autocomplete="off" aria-label="${T('Bot tokeni (@BotFather beradi)')}" placeholder="${T('Bot tokeni (@BotFather beradi)')}"><button class="btn alt">${T('Ulash')}</button></form>` : `<div class="acts"><button class="btn alt" data-act="tg-off">${T('Uzish')}</button></div>`}
  ${st.templates.length ? `<h2>${T('Shablonlar')}</h2>${st.templates.map((t, i) => `<div class="set"><span>${esc(t.slice(0, 120))}</span><span></span><button class="btn bare" data-act="rm-tpl" data-a="${i}">${T('O‘chirish')}</button></div>`).join('')}` : ''}
  <h2>${T('Ko‘rinish')}</h2><div class="set"><span>${T('Til')}</span><span></span><select data-set="lang" aria-label="${T('Til')}">${[['uz', 'O‘zbekcha'], ['ru', 'Русский'], ['en', 'English']].map(([v, l]) => `<option value="${v}"${st.lang === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="set"><span>${T('Mavzu')}</span><span></span><button class="btn alt" data-act="theme">${T(document.documentElement.dataset.t === 'dark' ? 'Qorong‘i' : 'Yorug‘')}</button></div>${updateSet()}</div>`;
}
function phoneSet() {
  const p = S.phone; if (!p) return `<h2>${T('Telefon')}</h2><p class="msg mute">${T('Agentlarni telefondan kuzating va boshqaring. Telefon shu Wi-Fi’da bo‘lishi kerak. Faqat o‘zingiz ishonadigan tarmoqda yoqing: ulanish shifrlanmagan.')}</p><div class="acts"><button class="btn alt" data-act="tel" data-a="on">${T('Telefonni ulash')}</button></div>`;
  return `<h2>${T('Telefon')}</h2>${p.url ? `<div class="tel">${p.qr}<div><p class="msg">${T(p.code ? 'Telefon kamerasi bilan skanerlang yoki brauzerda oching' : 'Kod eskirdi')}</p><code class="code">${esc(p.url)}</code>${p.code ? `<p class="mute">${T('Kod')}: <code class="code">${p.code}</code></p>` : ''}${p.others.length ? `<small class="mute">${T('Boshqa manzillar')}: ${p.others.map(esc).join(', ')}</small>` : ''}</div></div>` : `<p class="msg sig">${T('Mac tarmoqqa ulanmagan.')}</p>`}
  ${p.devices.map((d) => `<div class="set"><span>${esc(d.name)}<br><small class="mute">${new Date(d.at).toLocaleDateString('ru')}</small></span><span></span><button class="btn bare" data-act="tel" data-a="remove" data-b="${d.id}">${T('Uzish')}</button></div>`).join('')}<div class="acts"><button class="btn alt" data-act="tel" data-a="code">${T('Yangi kod')}</button><button class="btn bare" data-act="tel" data-a="off">${T('Telefonni uzish')}</button></div>`;
}
function updateSet() {
  const u = S.update, t = { '': '', tekshirilmoqda: 'Tekshirilmoqda…', yangi: 'Eng yangi versiya o‘rnatilgan', bor: 'Yangi versiya bor', yuklanmoqda: 'Yuklanmoqda', ornatilmoqda: 'O‘rnatilmoqda, ilova qayta ochiladi', xato: u.error }[u.state];
  return `<h2>${T('Yangilanish')}</h2><div class="set"><span>Agentum ${esc(S.version)}<br><small class="${u.state === 'xato' ? 'sig' : 'mute'}">${esc(T(t))}${u.version ? ` ${esc(u.version)}` : ''}${u.state === 'yuklanmoqda' ? ` ${Math.round(u.done * 100)}%` : ''}</small></span><span></span>${u.state === 'bor' ? `<button class="btn" data-act="update">${T('Yuklab o‘rnatish')}</button>` : `<button class="btn alt" data-act="check-update"${['tekshirilmoqda', 'yuklanmoqda', 'ornatilmoqda'].includes(u.state) ? ' disabled' : ''}>${T('Tekshirish')}</button>`}</div>${u.state === 'bor' && u.notes ? `<p class="msg mute">${esc(u.notes)}</p>` : ''}`;
}
let check = null;
const brand = (c) => `<div class="brand ${c}">${$('#brand').innerHTML}</div>`;
async function loadCheck() { check = null; if (view === 'tayyorgarlik' || !S.project) render(); const r = await api.call('check'); check = r.value || {}; render(); }
function setup() {
  const c = check, row = (k, l, btn, opt) => `<div class="set"><span><i class="tick ${c?.[k] ? 'ok' : ''}"></i>${l}${opt ? ` <span class="mute">(${T('ixtiyoriy')})</span>` : ''}</span><span class="mute">${!c ? T('Tekshirilmoqda…') : esc(c[k]) || T(k === 'one' || k === 'two' ? 'Kirilmagan' : 'Topilmadi')}</span>${c && !c[k] ? btn : '<span></span>'}</div>`;
  const inst = (k) => `<button class="btn alt" data-act="install" data-a="${k}">${T('O‘rnatish')}</button>`, log = (n) => `<button class="btn alt" data-act="login" data-n="${n}">${T('Kirish')}</button>`;
  return `<div class="col hello">${brand('big')}<p class="msg lead">${T('Bitta maqsad, bir jamoa agent.')}</p>
  <div class="acts"><button class="btn" data-act="sample"${c && !c.git ? ' disabled' : ''}>${T('Sinov loyihasida boshlash')}</button><button class="btn alt" data-act="pick">${T('O‘z loyihamni ochish')}</button></div><p class="msg mute small">${T('Sinov loyihasi uy papkangizda Agentum-sinov nomi bilan yaratiladi.')}</p>
  <div class="checks">${row('git', 'Git', inst('git'))}${row('claude', 'Claude Code', inst('claude'))}${row('one', `1-${T('akkaunt')}`, log(1))}${row('two', `2-${T('akkaunt')}`, log(2), true)}</div><button class="btn bare" data-act="recheck">${T('Qayta tekshirish')}</button></div>`;
}
function report() {
  const day = new Date().toDateString(), today = (t) => new Date(t).toDateString() === day;
  const done = S.tasks.filter((t) => t.status === 'birlashtirildi' && today(t.doneAt)), left = S.tasks.filter((t) => t.status === 'kutmoqda' || active(t.agent) === t), st = S.stats.filter((x) => today(x.at));
  const li = (l) => l.map((t) => `- ${t.title.split('\n')[0]} (${name(t.agent)})`).join('\n') || '- —';
  return `${S.project.name}, ${new Date().toLocaleDateString('ru')}\n\n${T('Bajarildi')}: ${done.length}\n${li(done)}\n\n${T('Qoldi')}: ${left.length}\n${li(left)}\n\n${T('Sarflandi')}: ${st.reduce((a, x) => a + x.tokens, 0).toLocaleString('ru')} ${T('token')}`;
}
const patchHtml = (p) => p.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ |new file|deleted file|\\ No newline)/.test(l)).map((l) => `<div class="${l[0] === '-' ? 'd' : l[0] === '@' ? 'h' : l[0] === '+' ? '' : 'c'}">${esc(l) || ' '}</div>`).join('');
function changes() {
  const id = view, t = active(id);
  const last = S.tasks.filter((x) => x.agent === id && DONE.includes(x.status)).pop();
  if (!t) return last?.status === 'birlashtirildi'
    ? `<h2><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path class="${fresh(`m${last.id}`) ? 'draw' : ''}" d="M5 12.5l4.5 4.5L19 7.5"/></svg> ${T('Birlashtirildi')}</h2><p class="msg mute">${esc(last.title.slice(0, 200))}</p><button class="btn alt" data-act="undo" data-a="${last.id}">${T('Orqaga qaytarish')}</button>`
    : `<h2>${T('O‘zgarishlar')}</h2><p class="msg mute">${T('Agent ish boshlasa, o‘zgargan fayllar shu yerda ko‘rinadi.')}</p>`;
  const mine = diff.task === t.id, f = mine ? diff.files : [], sec = (mine && diff.secrets) || [];
  const off = S.busy[id] ? ' disabled' : '', ready = t.status === 'tayyor' && !S.busy[id];
  const yes = (q, a, l) => `<p class="msg">${T(q)}</p><button class="btn" data-act="${a}" data-a="${id}">${T(l)}</button><button class="btn bare" data-act="keep">${T('Yo‘q')}</button>`;
  const foot = ask === 'discard' && !S.busy[id] ? yes('Bu ish bekor qilinsinmi? Nusxasi zaxira branch’ida qoladi.', 'discard', 'Ha, bekor qilish')
    : ask === 'pr' && ready ? yes('GitHub’ga yuborilsinmi?', 'pr', 'Ha, yuborish')
    : `<button class="btn" data-act="${sec.length ? 'force' : 'merge'}" data-a="${id}"${ready ? '' : ' disabled'}>${T(sec.length ? 'Baribir birlashtirish' : 'Loyihaga birlashtirish')}</button>${t.pr ? `<button class="btn bare" data-act="link" data-a="${esc(t.pr)}">Pull Request ↗</button>` : `<button class="btn bare" data-act="ask-pr"${ready ? '' : ' disabled'}>${T('Pull Request ochish')}</button>`}<button class="btn bare" data-act="ask-discard"${off}>${T('Bekor qilish')}</button>`;
  const extra = !S.busy[id] && !ask ? `${t.over ? `<button class="btn alt" data-act="more" data-a="${t.id}">${T('Yana shuncha byudjet berish')}</button>` : ''}${t.status === 'toxtadi' || t.warn ? `<button class="btn alt" data-act="give" data-a="${t.id}">${T('Boshqa agentga berish')}</button>` : ''}<button class="btn bare" data-act="park" data-a="${id}">${T('Keyinga saqlab qo‘yish')}</button>` : '';
  const clash = ready && mine && diff.clash ? (diff.clash.length ? `<p class="msg sig">${T('To‘qnashuv bor')}: ${esc(diff.clash.join(', '))}</p>` : `<p class="msg mute">${T('To‘qnashuv yo‘q')}</p>`) : '';
  return `<div class="wide"><h2>${T(LABEL[t.status])}</h2><span class="mute">${f.length} ${T('fayl')}</span></div>${t.note ? `<p class="msg ${t.warn || t.status === 'toxtadi' ? 'sig' : 'mute'}">${esc(T(t.note))}</p>` : ''}${clash}${sec.length ? `<p class="msg sig">${T('Maxfiy kalitga o‘xshash matn')}: ${esc(sec.join(', '))}</p>` : ''}
  <div id="files">${f.map((x) => `<details data-k="f${esc(x.file)}"${opened.has(`f${x.file}`) ? ' open' : ''}><summary class="mono"><span>${esc(x.file)}</span><span class="mute">${x.add === '-' ? T('binar') : `+${x.add} −${x.del}`}</span></summary><pre>${patchHtml(x.patch)}</pre></details>`).join('')}</div><div class="stack">${foot}${extra}</div>`;
}
async function loadDiff() {
  if (!writer(view) || !S.project) return;
  const t = active(view), k = t && `${view}${t.id}${t.status}${S.busy[view]}${(S.log[view] || []).length}`;
  if (!t || k === diffKey) return;
  diffKey = k; const r = await api.call('diff', view); if (r.ok && k === diffKey) { diff = r.value; put($('#changes'), changes()); }
}

function render() {
  if (!S) return;
  LANG = S.settings.lang; document.documentElement.lang = LANG; ORDER = Object.keys(S.agents);
  if (!ORDER.includes(view) && !PAGES.includes(view) && !['tayyorgarlik', 'katalog'].includes(view)) view = ORDER[0];
  const root = S.project?.root || '';
  if (root !== projRoot) { projRoot = root; diffKey = ''; diff = { task: null, files: [] }; web = { ...web, target: 'c', box: '' }; night.check = null; book = null; fs = { ...fs, target: 'c', list: [], name: '' }; term.target = 'c'; memo = null; enter(); }
  put($('#projects'), S.projects.map((p) => `<button class="row project" data-act="switch" data-a="${esc(p.root)}" aria-current="${S.projects.length > 1 && p.root === root}"><b>${esc(p.name)}</b>${p.need && p.root !== root ? '<i class="dot need"></i>' : p.busy && p.root !== root ? '<i class="dot work"></i>' : ''}</button>`).join('') + `<button class="row mute" data-act="pick">+ ${T('Loyihani ochish')}</button>`);
  put($('#agents'), ORDER.map((id) => { const [t, k] = status(id); return `<button class="row agent" data-view="${id}" aria-current="${view === id}"><div><b>${name(id)}</b><span class="${k === 'need' ? 'sig' : 'mute'}">${T(t)}</span></div><i class="dot ${k}"></i></button>`; }).join('') + (S.project ? `<button class="row mute" data-view="katalog" aria-current="${view === 'katalog'}">+ ${T('Agent qo‘shish')}</button>` : ''));
  $('#relay').hidden = ORDER.length > 4; document.body.dataset.v = view;
  $('#brand').classList.toggle('live', S.projects.some((p) => p.busy)); $('#brand').hidden = !S.project;
  const wait = S.tasks.filter((t) => t.status === 'kutmoqda').length;
  put($('#sections'), PAGES.map((v) => `<button class="row mute" data-view="${v}" aria-current="${view === v}">${T(PNAME[v])}${v === 'doska' && wait ? ` · ${wait}` : ''}${v === 'tun' && S.night ? ' ●' : v === 'tun' && S.nightReport ? ' · 1' : ''}${v === 'sozlamalar' && S.update.state === 'bor' ? ' · 1' : ''}${v === 'tarix' && S.missed.length ? ` · ${S.missed.length}` : ''}</button>`).join('') + `<button class="row ${S.settings.away ? 'sig' : 'mute'}" data-act="away">${T(S.settings.away ? 'Qaytdim' : 'Men yo‘qman')}</button>`);
  put($('#limits'), [1, 2].filter((n) => S.limits[n]).map((n) => { const l = S.limits[n]; const pct = l.used == null ? null : Math.min(100, Math.round(l.used * 100)); const at = l.resetsAt ? new Date(l.resetsAt * 1000).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
    return `<section><div class="${l.status === 'rejected' ? 'sig' : ''}"><span>${n}-${T('akkaunt')}</span><span>${l.status === 'rejected' ? `${T('tugadi')}${at ? `, ${at} ${T('da tiklanadi')}` : ''}` : pct == null ? T('limit bor') : `${pct}%`}</span></div>${pct == null ? '' : `<progress max="100" value="${pct}" aria-label="${n}-${T('akkaunt')}"></progress>`}</section>`; }).join(''));
  const n = S.busy.c ? ORDER.length - 1 : ORDER.findIndex((id) => S.busy[id]);
  $('#relay').style.gridTemplateColumns = `repeat(${ORDER.length}, 1fr)`; $('#relay').style.width = `${ORDER.length * 110}px`;
  put($('#names'), `${ORDER.map((id) => `<span class="${S.busy[id] && active(id)?.status !== 'tekshiruvda' ? 'on' : ''}">${name(id)}</span>`).join('')}`);
  { const i = $('#relay i'); i.style.width = `${100 / ORDER.length}%`; i.style.opacity = n < 0 ? 0 : 1; if (n >= 0) i.style.transform = `translateX(${n * 100}%)`; }

  const v = $('#view'), stick = v.scrollHeight - v.scrollTop - v.clientHeight < 80;
  const typing = v.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (!S.project && view !== 'sozlamalar') put(v, setup());
  else if (!typing) keep(v, isAgent() ? chat() : { doska: board, korinish: preview, fayllar: filesView, terminal, tarix: history, sozlamalar: settings, tayyorgarlik: setup, jamoa: team, katalog: catalog, tun: nightView }[view]());
  else if (view === 'terminal') { const c = S.cmds[term.key]; if (c && $('#out')) $('#out').textContent = `$ ${c.command}\n${c.out}`; }
  if (view === 'terminal' && $('#out')) $('#out').scrollTop = 1e9;
  if (isAgent() && stick) v.scrollTop = v.scrollHeight;
  $('#composer').hidden = !isAgent() || !S.project;
  $('#cmd').placeholder = isAgent() ? T(S.busy[view] && view !== 'c' ? 'Qo‘shimcha yozing. ⌘Enter ishni to‘xtatib, darrov yetkazadi' : view === 'c' ? 'Loyiha haqida so‘rang' : 'Vazifani yozing yoki fayl tashlang') : '';
  $('#find').textContent = `${T('Qidirish')} ⌘K`; $('#toggle').textContent = T('O‘zgarishlar'); $('#stop').textContent = T('To‘xtatish'); $('#q').placeholder = T('Nima qilamiz?');
  for (const [q, l] of [['#cmd', 'Buyruq'], ['#mic', 'Ovoz bilan yozish'], ['#sendb', 'Yuborish'], ['#q', 'Qidirish'], ['#changes', 'O‘zgarishlar'], ['#agents', 'Agentlar'], ['#projects', 'Loyihalar']]) $(q).setAttribute('aria-label', T(l));
  $('#stop').hidden = !isAgent() || !S.busy[view];
  const w = writer(view) && S.project;
  $('#toggle').hidden = !w; $('#toggle').setAttribute('aria-pressed', side); $('#changes').hidden = !w || !side;
  if (w && side) { put($('#changes'), changes()); loadDiff(); }
  placeWeb(); if (S.web?.note) toast(S.web.note);
}
// Bo'limga kirganda kerakli ma'lumotni yuklaydi
function enter() {
  if (view === 'sozlamalar') { loadAuth(); if (S.project) api.call('memory').then((r) => { memo = r.value || ''; if (view === 'sozlamalar') render(); }); if (S.project) api.call('lessons').then((r) => { book = r.value || ''; if (view === 'sozlamalar') render(); }); }
  if (!S.project) return;
  if (view === 'tun' && !S.night) loadNight(); if (view === 'korinish') setTimeout(loadWeb, 0); if (view === 'fayllar') loadFiles();
}
function go(v) {
  if (isAgent()) drafts[view] = $('#cmd').value;
  view = v; ask = ''; $('#cmd').value = drafts[v] || '';
  if (document.activeElement && $('#view').contains(document.activeElement)) document.activeElement.blur();
  enter();
  render(); if (isAgent()) { grow(); $('#view').scrollTop = 1e9; $('#cmd').focus(); } else $('#view').scrollTop = 0;
}
async function loadAuth() { for (const n of [1, 2]) api.call('auth', n).then((r) => { auth[n] = r.value; if (view === 'sozlamalar') render(); }); }
function grow() { const c = $('#cmd'); c.style.height = 'auto'; c.style.height = `${c.scrollHeight}px`; }
function theme(t) { document.documentElement.dataset.t = t; localStorage.setItem('mavzu', t); }

const actions = {
  pick: () => act('pick'), switch: (a) => act('switch', a), start: (a) => act('start', a), remove: (a) => act('remove', a), undo: (a) => act('undo', a), merge: (a) => act('merge', a), force: (a) => act('merge', a, true), choose: (a) => act('choose', +a),
  pr: async (a) => { ask = ''; await act('pr', a); render(); }, 'ask-pr': () => { ask = 'pr'; render(); }, link: (a) => act('link', a), figma: (_a, _b, d) => act('figma', +d.n),
  answer: (a, b) => act('answer', a, b), login: (_a, _b, d) => act('login', +d.n), flip: (a) => act('settings', { [a]: !S.settings[a] }),
  away: async () => { const back = S.settings.away; await act('settings', { away: !back }); if (back && S.missed.length) go('tarix'); },
  'rm-agent': (a) => act('settings', { removeAgent: a }), 'rm-tpl': (a) => act('settings', { removeTemplate: S.settings.templates[+a] }), 'tg-off': () => act('telegram', ''),
  phone: () => { web.phone = !web.phone; render(); placeWeb(); }, 'web-back': () => act('web', 'back'), 'web-reload': () => (web.error ? loadWeb() : act('web', 'reload')),
  'pick-el': async () => { toast('Sahifada kerakli joyni bosing. Bekor qilish: Esc'); const id = writer(web.target) ? web.target : ORDER.find(writer), r = await act('web', 'pick'); if (r.value) { const v = r.value; drafts[id] = `${T('Sahifadagi joy')}: ${v.sel}${v.text ? ` («${v.text}»)` : ''}, ${v.url}\n`; go(id); } },
  unpark: async (a) => { const r = await act('unpark', a); if (r.ok) go(r.value); }, park: (a) => act('park', a), more: (a) => act('more', a), give: async (a) => { const r = await act('give', a); if (r.ok) go(r.value); },
  'approve-plan': () => act('approvePlan'), 'reject-plan': () => act('rejectPlan'), 'close-debate': () => act('closeDebate'),
  'add-pack': (a) => act('settings', { addAgent: { pack: a, account: +$('#acc').value } }), 'add-team': async (a) => { const n = +$('#acc').value; for (const k of TEAMS[a]) if (!inTeam(k)) { const r = await api.call('settings', { addAgent: { pack: k, account: n } }); if (r.error) { toast(r.error); break; } } },
  'night-check': loadNight, 'night-stop': () => act('nightStop'), 'night-seen': () => act('nightSeen'), 'night-start': () => { const x = new Date(), [h, m] = night.until.split(':').map(Number); x.setHours(h, m, 0, 0); if (x <= new Date()) x.setDate(x.getDate() + 1); return act('nightStart', { mode: night.mode, after: night.after, minutes: +night.minutes, until: +x }); },
  tel: (a, b) => act('phone', a, b), 'check-update': () => act('checkUpdate'), update: () => act('update'), 'bye-stop': () => { act('byeStop'); $('#bye').close(); }, install: (a) => act('install', a), recheck: loadCheck, sample: async () => { const r = await act('sample'); if (r.ok) go(ORDER.includes('a') ? 'a' : ORDER[0]); }, report: async () => { if ((await act('copy', report())).ok) toast('Hisobot nusxalandi'); }, tab: (a) => { term.key = a; ask = ''; render(); }, kill: () => act('stopCmd', term.key), deploy: () => { ask = ''; return act('exec', 'deploy', S.commands.deploy, term.target); },
  file: async (a) => { const r = await act('file', fs.target, a); if (r.ok) { fs.name = a; fs.text = r.value; render(); } },
  theme: () => { theme(document.documentElement.dataset.t === 'dark' ? 'light' : 'dark'); render(); },
  'ask-discard': () => { ask = 'discard'; render(); }, keep: () => { ask = ''; render(); },
  discard: async (a) => { ask = ''; await act('discard', a); render(); },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button,[role=button]'); if (!b) return;
  if (b.dataset.view) go(b.dataset.view); else if (b.dataset.act) { b.disabled = true; Promise.resolve(actions[b.dataset.act](b.dataset.a, b.dataset.b, b.dataset)).finally(() => { if (b.isConnected) b.disabled = false; }); }
});
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.k; if (k) e.target.open ? opened.add(k) : opened.delete(k); }, true);
document.addEventListener('change', (e) => { const d = e.target.dataset, v0 = e.target.value;
  if (d.night) { night[d.night] = v0; e.target.blur(); render(); return; }
  if (d.pick) { e.target.blur(); if (d.pick === 'web') { web.target = v0; loadWeb(); } if (d.pick === 'files') { fs.target = v0; loadFiles(); } if (d.pick === 'term') { term.target = v0; render(); } return; }
  if (d.set === 'lang') { e.target.blur(); act('settings', { lang: v0 }); return; }
  if (d.set) { const v = d.set === 'accounts' ? +e.target.value : e.target.value; e.target.blur(); act('settings', { [d.set]: { [d.id]: v } }); } });
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'composer') { const t = $('#cmd').value.trim(), id = view, now = sendNow; sendNow = false; if (!t) return; if ((await act('send', id, t, now)).ok) { drafts[id] = ''; if (view === id) { $('#cmd').value = ''; grow(); } $('#view').scrollTop = 1e9; } return; }
  const d = Object.fromEntries(new FormData(f)), k = f.dataset.form; f.contains(document.activeElement) && document.activeElement.blur();
  let r;
  if (k === 'plan') r = await act('plan', d.goal);
  if (k === 'debate') r = await act('debate', d.question);
  if (k === 'agent') r = await act('settings', { addAgent: { name: d.aname, role: d.role } });
  if (k === 'telegram') r = await act('telegram', d.token);
  if (k === 'budget') { if ((await act('settings', { budget: { minutes: d.minutes, tokens: d.tokens } })).ok) toast('Saqlandi'); return; }
  if (k === 'url') { if (d.url.trim()) await act('web', 'go', d.url); return; }
  if (k === 'lessons') { r = await act('setLessons', d.lessons); book = d.lessons; if (r.ok) toast('Saqlandi'); render(); return; }
  if (k === 'memory') { r = await act('setMemory', d.memory); memo = d.memory; if (r.ok) toast('Saqlandi'); render(); return; }
  if (k === 'add') { let at; if (d.time) { const x = new Date(); x.setHours(...d.time.split(':').map(Number), 0, 0); if (x <= new Date()) x.setDate(x.getDate() + 1); at = +x; } r = await act('add', d.agent, d.title, at); }
  if (k === 'exec') { const c = d[`cmd_${term.key}`].trim(); if (term.key === 'boshqa') term.other = c; else await act('command', term.key, c); if (term.key === 'deploy' && c) ask = 'deploy'; else await act('exec', term.key, c, term.target); render(); return; }
  if (r?.ok) document.querySelectorAll(`form[data-form="${k}"] input`).forEach((i) => { i.value = ''; });
  render();
});
let sendNow = false;
document.addEventListener('input', (e) => { if (e.target.id === 'fq') { fs.q = e.target.value; $('#flist').innerHTML = fileRows(); } });
$('#mic').onclick = () => { $('#cmd').focus(); act('dictate'); };
async function attach(list) {
  if (!isAgent() || !S.project) return;
  for (const f of list) { const r = await act('attach', f.name || 'rasm.png', new Uint8Array(await f.arrayBuffer())); if (r.ok) { const c = $('#cmd'); c.value = `${c.value}${c.value && !c.value.endsWith('\n') ? '\n' : ''}${r.value}\n`; grow(); c.focus(); } }
}
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); attach([...e.dataTransfer.files]); });
$('#cmd').addEventListener('paste', (e) => { if (e.clipboardData.files.length) { e.preventDefault(); attach([...e.clipboardData.files]); } });
$('#toggle').onclick = () => { side = !side; render(); };
$('#stop').onclick = () => act('stop', view);
$('#cmd').oninput = grow;
$('#cmd').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendNow = e.metaKey || e.ctrlKey; $('#composer').requestSubmit(); } };

// ⌘K
const fill = (t) => { if (!isAgent()) go(ORDER[0]); $('#cmd').value = t; grow(); $('#cmd').focus(); };
const commands = () => [
  ...S.perms.map((p) => [`${T('Ruxsatingiz kerak')}: ${name(p.agent)}`, () => go(p.agent)]),
  ...ORDER.map((id) => [name(id), () => go(id)]),
  ...ORDER.filter((id) => writer(id) && active(id)?.status === 'tayyor' && !S.busy[id]).map((id) => [`${T('Loyihaga birlashtirish')}: ${name(id)}`, () => { go(id); act('merge', id); }]),
  ...ORDER.filter((id) => S.busy[id]).map((id) => [`${T('To‘xtatish')}: ${name(id)}`, () => act('stop', id)]),
  ...PAGES.map((v) => [T(PNAME[v]), () => go(v)]),
  ...(isAgent() && $('#cmd').value.trim() ? [[T('Yozilgan matnni shablon qilish'), () => act('settings', { addTemplate: $('#cmd').value })]] : []),
  ...S.settings.templates.map((t) => [`${T('Shablon')}: ${t.slice(0, 70)}`, () => fill(t)]),
  ...S.projects.filter((p) => p.root !== projRoot).map((p) => [p.name, () => act('switch', p.root)]),
  [T(S.settings.away ? 'Qaytdim' : 'Men yo‘qman'), actions.away], [T('Mavzu'), actions.theme], [T('Tayyorgarlik'), () => { go('tayyorgarlik'); loadCheck(); }], [T('Loyihani ochish'), () => act('pick')],
  ...(S.project ? [[T('Finder’da ochish'), () => act('folder')], [T('Loyihani yopish'), () => act('closeProject')]] : []),
];
const norm = (s) => s.toLowerCase().replace(/[‘’'`]/g, '');
const hits = () => commands().filter(([l]) => norm(l).includes(norm($('#q').value)));
function drawHits() { const h = hits(); picked = Math.max(0, Math.min(picked, h.length - 1)); $('#hits').innerHTML = h.map(([l], i) => `<button class="row${i === picked ? ' on' : ''}" data-i="${i}">${esc(l)}</button>`).join('') || `<p class="row mute">${T('Hech narsa topilmadi')}</p>`; }
function palette() { if (!S || $('#palette').open) return; $('#q').value = ''; picked = 0; drawHits(); $('#palette').showModal(); placeWeb(); }
$('#palette').addEventListener('close', () => placeWeb());
const choose = (i) => { const h = hits()[i]; if (h) { $('#palette').close(); h[1](); } };
$('#find').onclick = palette; $('#q').oninput = () => { picked = 0; drawHits(); };
$('#q').onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); picked += e.key === 'ArrowDown' ? 1 : -1; drawHits(); } if (e.key === 'Enter') { e.preventDefault(); choose(picked); } };
$('#hits').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) choose(+b.dataset.i); };
$('#palette').onclick = (e) => { if (e.target === $('#palette')) $('#palette').close(); };
document.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) return; if (e.key === 'k') { e.preventDefault(); palette(); } if ('12345'.includes(e.key) && ORDER[e.key - 1] && !$('#palette').open) { e.preventDefault(); go(ORDER[e.key - 1]); } });

theme(localStorage.getItem('mavzu') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
api.onState((s) => { S = s; render(); }); api.onGo(go); api.onBye((x) => { $('#bye').innerHTML = `<h2>${T(x.k === 'uxlat' ? 'Mac bir daqiqadan keyin uxlaydi' : 'Mac bir daqiqadan keyin o‘chadi')}</h2><div class="acts"><button class="btn" data-act="bye-stop">${T('Bekor qilish')}</button></div>`; api.call('web', 'hide'); $('#bye').showModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('g[data-view]')) go(e.target.dataset.view); });
window.addEventListener('focus', () => { if (view === 'sozlamalar') loadAuth(); if (S && (!S.project || view === 'tayyorgarlik') && check) loadCheck(); });
api.call('state').then((r) => { S = r.value; for (const l of Object.values(S.log)) l.forEach((m) => seen.add(m.id)); S.tasks.forEach((t) => seen.add(`m${t.id}`)); ORDER = Object.keys(S.agents); go(ORDER.find(need) || (S.nightReport ? 'tun' : ORDER.includes('a') ? 'a' : ORDER[0])); if (!S.project) loadCheck(); });
