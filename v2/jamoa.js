// Team ekrani uchun hisob: yuklama, taxminiy jadval, limit prognozi, ishni boshqasiga berish. Vaqt birligi: daqiqa.
const FULL = 55, HOUR = 60;
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

// Qadam davomiyligi: shu rolning o'xshash ishlari, bo'lmasa shu rol, bo'lmasa umumiy. sure = nechta misolga tayangan
function estimate(history, role, kind, fallback = 20) {
  const ok = history.filter((h) => h.min > 0), pick = [ok.filter((h) => h.role === role && h.kind === kind), ok.filter((h) => h.role === role), ok].find((l) => l.length >= 3);
  return pick ? { min: Math.max(1, Math.round(median(pick.slice(-20).map((h) => h.min)))), sure: Math.min(20, pick.length) } : { min: fallback, sure: 0 };
}
// steps: {id, agent, goal, title, after, state: tayyor|ishda|kutadi|ochiq, start, end, est}. Natijada har birida s va e bor
function schedule(steps, now, { slots = 3 } = {}) {
  const by = new Map(steps.map((x) => [x.id, { ...x }])), free = new Map(), running = [];
  for (const x of by.values()) {
    if (x.state === 'tayyor') { x.s = x.start; x.e = x.end; }
    else if (x.state === 'ishda' || x.state === 'kutadi') { x.s = x.start; x.e = Math.max(now + 1, x.start + x.est); x.late = now > x.start + x.est; free.set(x.agent, x.e); if (x.state === 'ishda') running.push(x.e); }
  }
  const todo = [...by.values()].filter((x) => x.state === 'ochiq'); let guard = todo.length;
  while (todo.length) {
    const can = todo.filter((x) => (x.after || []).every((a) => by.get(a)?.e !== undefined)); if (!can.length || guard-- <= 0) { for (const x of todo) x.stuck = true; break; }
    const at = (x) => Math.max(now, free.get(x.agent) ?? now, ...(x.after || []).map((a) => by.get(a).e)); can.sort((a, b) => at(a) - at(b)); const x = can[0]; let s = at(x);
    for (;;) { const busy = running.filter((e) => e > s).sort((a, b) => a - b); if (busy.length < slots) break; s = busy[busy.length - slots]; }
    x.s = s; x.e = s + x.est; free.set(x.agent, x.e); running.push(x.e); todo.splice(todo.indexOf(x), 1);
  }
  return [...by.values()];
}
// Sizni kutish vaqti yuklama emas
function load(plan, agent, at) { const min = Math.round(plan.filter((x) => x.agent === agent && x.state !== 'kutadi' && x.s !== undefined).reduce((n, x) => n + Math.max(0, Math.min(x.e, at + HOUR) - Math.max(x.s, at)), 0)); return { min, full: min >= FULL }; }
const ready = (plan) => (plan.some((x) => x.stuck) ? null : Math.max(0, ...plan.map((x) => x.e)));
// Boshqa agentga berilsa nima bo'lishi. Faqat boshlanmagan ish ko'chadi
function moves(steps, id, agents, now, o) {
  const x = steps.find((s) => s.id === id); if (!x || x.state !== 'ochiq') return []; const base = ready(schedule(steps, now, o));
  return agents.filter((a) => a !== x.agent).map((a) => { const p = schedule(steps.map((s) => (s.id === id ? { ...s, agent: a } : s)), now, o), r = ready(p); return { agent: a, load: load(p, a, now), ready: r, gain: base === null || r === null ? 0 : base - r }; }).sort((a, b) => b.gain - a.gain || a.load.min - b.load.min);
}
// points: [{at, used}] foizda. Yangilanish (kamayish) dan keyingi nuqtalargina hisobga olinadi
function forecast(points, reset, now) {
  let i = points.length - 1; while (i > 0 && points[i - 1].used <= points[i].used) i--; const p = points.slice(i).filter((x) => x.at >= now - 120), used = points.at(-1)?.used ?? 0;
  if (p.length < 2 || p.at(-1).at - p[0].at < 5) return { used, sure: false }; const pace = (p.at(-1).used - p[0].used) / (p.at(-1).at - p[0].at); if (pace <= 0) return { used, sure: true, pace: 0, lasts: true };
  const out = p.at(-1).at + (100 - used) / pace; return { used, sure: true, pace, out, lasts: out >= reset };
}
// Team ekraniga tayyor holat
function board({ t0, now, goals, agents, steps, pacts = [], accounts = [], slots = 3 }) {
  const plan = schedule(steps, now, { slots }), ids = agents.filter((a) => !a.paused).map((a) => a.id);
  return { t0, now, goals, agents, pacts, plan: plan.map((x) => ({ ...x, moves: x.state === 'ochiq' && x.s !== undefined ? moves(steps, x.id, x.can ? ids.filter((i) => x.can.includes(i)) : ids, now, { slots }).slice(0, 3) : [] })), accounts: accounts.map((a) => ({ name: a.name, reset: a.reset, ...forecast(a.points, a.reset, now) })) };
}
module.exports = { board, estimate, schedule, load, ready, moves, forecast, FULL };
