// Telegram botdagi boshqaruv: menyu, agent tanlash, vazifa, reja, ruxsat va birlashtirish. Xavfli ruxsat faqat Mac'da.
const path = require('path');
const COMMANDS = [['menu', 'Menyu'], ['goal', 'Maqsaddan reja tuzish'], ['tasks', 'Vazifalar'], ['away', 'Men yo‘qman'], ['back', 'Qaytdim'], ['night', 'Tungi smena']];

class Bot {
  // cores(): ochiq loyihalar; cur(): tanlangani; pick(i): tanlash; L: tarjima
  constructor({ cores, cur, pick, night, away, L }) { Object.assign(this, { cores, cur, pick, night, away, L }); this.agent = null; this.wait = new Set(); this.goal = false; }
  need() { const c = this.cur(); if (!c?.project) throw new Error('Loyiha ochilmagan.'); return c; }
  who(c) { const a = c.agents(); if (!a[this.agent]) this.agent = c.writers().find((w) => c.mode(w) === 'write') || c.writers()[0]; return this.agent; }
  state(c, id) { const L = this.L, t = id !== 'c' && c.active(id); return L([...c.perms.values()].some((p) => p.agent === id) ? 'Ruxsatingizni kutmoqda' : c.busy[id] ? 'Ishlayapti' : t ? (t.status === 'tayyor' ? 'Tasdig‘ingizni kutmoqda' : 'To‘xtadi') : 'Bo‘sh'); }
  menu() {
    const c = this.need(), L = this.L, at = this.who(c), a = c.agents(), many = this.cores().length > 1;
    const rows = Object.keys(a).map((id) => [[`${id === at ? '● ' : ''}${L(a[id].name)}: ${this.state(c, id)}`, `a:${id}`]]);
    rows.push([[L('Maqsad'), 'goal'], [L('Vazifalar'), 'tasks']]); if (many) rows.push([[L('Loyihalar'), 'projects']]);
    return { text: `${path.basename(c.project.root)}\n${L('Yozganingiz shu agentga boradi')}: ${L(a[at].name)}`, rows };
  }
  card(c, id) {
    const L = this.L, t = id !== 'c' && c.active(id), rows = [], idle = !c.busy[id];
    if (!idle) rows.push([[L('To‘xtatish'), `stop:${id}`]]);
    if (t && idle && t.status === 'tayyor') rows.push([[L('Birlashtirish'), `m:${t.id}`]]);
    if (t && idle) rows.push([...(t.over ? [[L('Davom ettirish'), `more:${t.id}`]] : []), [L('Boshqa agentga berish'), `give:${t.id}`]], [[L('Keyinga saqlab qo‘yish'), `park:${id}`]]);
    rows.push([[`‹ ${L('Menyu')}`, 'menu']]);
    return { text: `${L(c.ag(id).name)}: ${this.state(c, id)}${t ? `\n\n${t.title.slice(0, 600)}${t.note ? `\n${L(t.note)}` : ''}` : ''}\n\n${L('Vazifani yozing')}`, rows };
  }
  plan(c) { const l = c.project.tasks.filter((t) => t.status === 'taklif'); return l.length ? { text: `${this.L('Reja tayyor')}\n\n${l.map((t, i) => `${i + 1}. ${t.title.slice(0, 400)}\n   ${this.L(c.ag(t.agent).name)}`).join('\n\n')}`, rows: [[[this.L('Tasdiqlash va boshlash'), 'plan:ok'], [this.L('Rad etish'), 'plan:no']]] } : null; }
  tasks(c) {
    const L = this.L, S = { kutmoqda: 'Kutmoqda', bajarilmoqda: 'Bajarilmoqda', tekshiruvda: 'Tekshiruvda', tayyor: 'Tayyor', toxtadi: 'To‘xtadi', saqlandi: 'Saqlab qo‘yilgan' }, l = c.project.tasks.filter((t) => S[t.status]).slice(-12);
    const rows = l.filter((t) => ['kutmoqda', 'saqlandi'].includes(t.status)).slice(0, 8).map((t) => [[`${L(t.status === 'kutmoqda' ? 'Boshlash' : 'Ko‘rib chiqish')}: ${t.title.split('\n')[0].slice(0, 40)}`, `${t.status === 'kutmoqda' ? 'start' : 'open'}:${t.id}`]]); rows.push([[`‹ ${L('Menyu')}`, 'menu']]);
    return { text: l.map((t) => `${L(c.ag(t.agent).name)}: ${L(S[t.status])}\n${t.title.split('\n')[0].slice(0, 120)}`).join('\n\n') || L('Hali vazifa yo‘q.'), rows };
  }
  async text(s, file) {
    const L = this.L, m = s.match(/^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/), k = m?.[1], rest = m?.[2]?.trim();
    try {
      if (k === 'away' || k === 'yoqman') { this.away(true); return L('Yoqildi.'); } if (k === 'back' || k === 'keldim') { this.away(false); return L('Xush kelibsiz.'); }
      if (k === 'night' || k === 'tun') { const v = this.night(); return v ? `${L('Tungi smena')}: ${v.total - v.left}/${v.total}${v.pct != null ? `, ${v.pct}%` : ''}${v.note ? `\n${L(v.note)}` : ''}` : L('Tungi smena yoqilmagan.'); }
      if (['start', 'menu', 'help', 'holat', 'yordam'].includes(k)) return this.menu();
      const c = this.need(); if (k === 'tasks') return this.tasks(c);
      if (k === 'goal' && !rest) { this.goal = true; return L('Maqsadni yozing.'); }
      if (k === 'goal' || (this.goal && !k)) { this.goal = false; await c.plan(rest || s); return this.plan(c); }
      if (k) return this.menu();
      // Eski usul ham ishlaydi: "a: vazifa"
      const o = s.match(/^([a-m]): ?([\s\S]+)$/), id = o && c.agents()[o[1]] ? o[1] : this.who(c); let body = o && c.agents()[o[1]] ? o[2] : s; if (file) body = `${body}\n${c.attach(file.name, file.bytes)}`.trim();
      this.wait.add(`${c.project.root}|${id}`); c.send(id, body); return { text: `${L(c.ag(id).name)}: ${L('Qabul qilindi.')}`, rows: [[[L('To‘xtatish'), `stop:${id}`]]] };
    } catch (e) { return L(e.message); }
  }
  // {alert} qisqa xabar, {edit} o'sha xabarni almashtiradi, {send} yangi xabar
  async button(d) {
    const L = this.L, [k, id, v] = String(d).split(':'), old = { alert: L('Eskirgan so‘rov') };
    try {
      if (k === 'p') { const c = this.cores().find((x) => x.perms.has(id)); if (!c) return old; if (c.perms.get(id).danger && v !== 'rad') return { alert: L('Ruxsatni faqat Mac’da berasiz.') }; c.answer(id, v === 'bir' ? 'bir' : 'rad'); return { alert: L(v === 'bir' ? 'Ruxsat berildi' : 'Rad etildi'), clear: true }; }
      if (['m', 'mm', 'give', 'more', 'start', 'open'].includes(k)) {
        const c = this.cores().find((x) => x.project.tasks.some((t) => t.id === id)), t = c?.project.tasks.find((x) => x.id === id); if (!t) return old;
        if (k === 'start') { this.wait.add(`${c.project.root}|${t.agent}`); c.start(id); return { edit: this.tasks(c) }; } if (k === 'open') { const a = await c.unpark(id); return { edit: this.card(c, a) }; }
        if (c.active(t.agent) !== t) return old;
        if (k === 'm') return { edit: { text: `${L('Loyihaga qo‘shilsinmi?')}\n\n${t.title.slice(0, 600)}`, rows: [[[L('Ha, birlashtirish'), `mm:${id}`], [L('Yo‘q'), `a:${t.agent}`]]] } };
        if (k === 'mm') { await c.merge(t.agent); return { edit: { text: `${L('Birlashtirildi')}\n\n${t.title.slice(0, 600)}`, rows: [[[`‹ ${L('Menyu')}`, 'menu']]] } }; }
        if (k === 'give') { const to = await c.give(id); this.wait.add(`${c.project.root}|${to}`); return { edit: this.card(c, to) }; } this.wait.add(`${c.project.root}|${t.agent}`); c.more(id); return { edit: this.card(c, t.agent) };
      }
      if (k === 'proj') { this.pick(+id); this.agent = null; return { edit: this.menu() }; }
      if (k === 'projects') return { edit: { text: L('Loyihalar'), rows: this.cores().map((c, i) => [[path.basename(c.project.root), `proj:${i}`]]) } };
      const c = this.need();
      if (k === 'menu') return { edit: this.menu() }; if (k === 'tasks') return { edit: this.tasks(c) }; if (k === 'goal') { this.goal = true; return { send: L('Maqsadni yozing.') }; }
      if (k === 'plan') { id === 'ok' ? (c.project.tasks.filter((t) => t.status === 'taklif').forEach((t) => this.wait.add(`${c.project.root}|${t.agent}`)), c.approvePlan()) : c.rejectPlan(); return { edit: this.menu() }; }
      if (!c.agents()[id]) return old;
      if (k === 'a') { this.agent = id; this.goal = false; return { edit: this.card(c, id) }; } if (k === 'stop') { c.stop(id); return { alert: L('To‘xtatildi'), clear: true }; } if (k === 'park') { await c.park(id); return { edit: this.menu() }; }
      return old;
    } catch (e) { return { alert: L(e.message) }; }
  }
  // Telegram'dan berilgan ishning javobi o'sha yerga qaytadi
  reply(c, r) {
    const k = `${c.project.root}|${r.agent}`; if (!this.wait.has(k)) return null; if (!c.busy[r.agent]) this.wait.delete(k);
    const t = r.task, card = r.agent !== 'c' && t && c.active(r.agent) === t ? this.card(c, r.agent).rows : [[[`‹ ${this.L('Menyu')}`, 'menu']]];
    return { text: `${this.L(c.ag(r.agent).name)}\n\n${String(r.text).replace(/\n?\**(XULOSA|SABOQ|ESLAB QOL|XABAR [^:\n]+):.*$/gm, '').trim().slice(0, 3500)}${t?.status === 'tayyor' || t?.status === 'toxtadi' ? `\n\n${this.L(t.note || '')}` : ''}`, rows: card };
  }
}
module.exports = { Bot, COMMANDS };
