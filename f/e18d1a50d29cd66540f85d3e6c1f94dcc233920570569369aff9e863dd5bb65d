// Umumiy maydon: agentlar suhbatlashmaydi, shu yerdagi yozuvlar orqali kelishadi.
// Ahd holatlari: taklif -> tushunildi -> kuchda -> bajarildi | buzildi. Isbotni agent emas, Agentum tekshiradi.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const EMPTY = () => ({ v: 1, rev: 0, terms: {}, facts: [], pacts: [], asks: [], jobs: [], trust: {}, log: [] });
const id = (p) => p + crypto.randomBytes(3).toString('hex');
const str = (v, name, max = 600) => { const s = String(v ?? '').trim(); if (!s) throw new Error(`"${name}" is empty.`); if (s.length > max) throw new Error(`"${name}" is longer than ${max} characters.`); return s; };
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

class Field {
  constructor(file, { now = Date.now } = {}) { this.file = file; this.now = now; fs.mkdirSync(path.dirname(file), { recursive: true }); }
  read() { try { return { ...EMPTY(), ...JSON.parse(fs.readFileSync(this.file, 'utf8')) }; } catch (e) { if (e.code === 'ENOENT') return EMPTY(); throw new Error(`The shared field cannot be read: ${e.message}`); } }
  // Bir vaqtda bir nechta agent yozadi: qulf fayl orqali, yozish esa atomar
  edit(fn) {
    const lock = `${this.file}.lock`; let fd;
    for (let n = 0; ; n++) {
      try { fd = fs.openSync(lock, 'wx'); break; } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) { fs.rmSync(lock, { force: true }); continue; } } catch {}
        if (n > 400) throw new Error('The shared field is busy.'); sleep(10 + Math.random() * 15);
      }
    }
    try { const s = this.read(), r = fn(s); s.rev++; s.log = s.log.slice(-400); const t = `${this.file}.${process.pid}.tmp`; fs.writeFileSync(t, JSON.stringify(s, null, 1)); fs.renameSync(t, this.file); return r; } finally { fs.closeSync(fd); fs.rmSync(lock, { force: true }); }
  }
  note(s, by, what, ref) { s.log.push({ at: this.now(), by, what, ref }); }

  // ---------- lug'at va faktlar ----------
  term(by, word, means) {
    word = str(word, 'word', 60); means = str(means, 'means', 300);
    return this.edit((s) => { const k = word.toLowerCase(), old = s.terms[k]; if (old && old.means !== means && old.by !== by) throw new Error(`"${word}" already means: ${old.means}. Ask ${old.by} before changing it.`); s.terms[k] = { word, means, by }; this.note(s, by, `term ${word}`); return s.terms[k]; });
  }
  fact(by, text, source) { text = str(text, 'text'); return this.edit((s) => { const f = { id: id('f'), by, text, source: String(source || '').slice(0, 200), at: this.now() }; s.facts.push(f); this.note(s, by, 'fact', f.id); return f; }); }

  // ---------- ahd ----------
  // from: va'da beruvchi; to: unga tayanadiganlar; proof: tekshiruv buyrug'i, uni boshqa agent yozadi
  promise(by, { to, text, sample, proof, open, job }) {
    text = str(text, 'text'); to = list(to).filter((x) => x !== by); if (!to.length) throw new Error('Say who relies on this promise.');
    return this.edit((s) => { const p = { id: id('p'), from: by, to, text, sample: String(sample || '').slice(0, 4000), proof: proof ? str(proof, 'proof', 300) : '', proofBy: proof ? by : '', open: String(open || '').slice(0, 300), job: job || '', state: 'taklif', ver: 1, heard: {}, at: this.now() }; s.pacts.push(p); this.note(s, by, 'promise', p.id); return p; });
  }
  get(s, i) { const p = s.pacts.find((x) => x.id === i); if (!p) throw new Error(`There is no promise ${i}.`); return p; }
  // Qaytarib aytish: qabul qiluvchi o'z so'zi bilan yozadi. So'zma-so'z nusxa tushunganini bildirmaydi
  echo(by, i, text) {
    text = str(text, 'text');
    return this.edit((s) => { const p = this.get(s, i); if (!p.to.includes(by)) throw new Error('This promise is not addressed to you.'); const n = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); if (n(text) === n(p.text)) throw new Error('Say it in your own words, what you will do with it.'); p.heard[by] = { text, ver: p.ver, ok: null }; this.note(s, by, 'echo', i); return p; });
  }
  confirm(by, i, who, ok, why) {
    return this.edit((s) => { const p = this.get(s, i); if (p.from !== by) throw new Error('Only the one who promised can confirm.'); const h = p.heard[who]; if (!h || h.ver !== p.ver) throw new Error(`${who} has not answered this version yet.`); h.ok = !!ok; h.why = ok ? '' : str(why, 'why', 300); if (p.to.every((t) => p.heard[t]?.ok && p.heard[t].ver === p.ver)) p.state = 'kuchda'; this.note(s, by, ok ? 'understood' : 'misunderstood', i); return p; });
  }
  // O'zgarsa, faqat unga tayanganlar uyg'onadi. Natija: kimni xabardor qilish kerak
  change(by, i, { text, sample, open }) {
    return this.edit((s) => { const p = this.get(s, i); if (p.from !== by) throw new Error('Only the one who promised can change it.'); if (text) p.text = str(text, 'text'); if (sample !== undefined) p.sample = String(sample).slice(0, 4000); if (open !== undefined) p.open = String(open).slice(0, 300); p.ver++; p.state = 'taklif'; p.heard = {}; delete p.result; this.note(s, by, 'change', i); return { pact: p, wake: [...p.to] }; });
  }
  setProof(by, i, proof) { return this.edit((s) => { const p = this.get(s, i); p.proof = str(proof, 'proof', 300); p.proofBy = by; delete p.result; this.note(s, by, 'proof', i); return p; }); }
  // run(buyruq) -> {ok, out}. Buyruq ruxsatlar qoidasidan o'tishi uchun uni dvigatel beradi
  async check(i, run) {
    const p = this.get(this.read(), i); if (!p.proof) return { ok: false, out: 'No proof command yet.', none: true };
    const r = await run(p.proof);
    return this.edit((s) => { const q = this.get(s, i); if (q.ver !== p.ver || q.proof !== p.proof) return { ok: false, out: 'The promise changed while it was being checked.', stale: true }; const was = q.state; q.result = { ok: !!r.ok, out: String(r.out || '').slice(-1500), at: this.now() }; q.state = r.ok ? 'bajarildi' : 'buzildi'; const t = (s.trust[q.from] ||= { kept: 0, broken: 0 }); if (q.state !== was) t[r.ok ? 'kept' : 'broken']++; this.note(s, 'agentum', r.ok ? 'kept' : 'broken', i); return { ...q.result, self: q.proofBy === q.from }; });
  }
  // Ishonch bali 0..1: kam ma'lumotda o'rtachaga yaqin turadi
  trust(a) { const t = this.read().trust[a] || { kept: 0, broken: 0 }; return (t.kept + 2) / (t.kept + t.broken + 4); }

  // ---------- savol va SOS ----------
  ask(by, to, text, job) { text = str(text, 'text'); return this.edit((s) => { const q = { id: id('q'), by, to: String(to || 'lead'), text, job: job || '', at: this.now() }; s.asks.push(q); this.note(s, by, 'ask', q.id); return q; }); }
  answer(by, i, text) { text = str(text, 'text'); return this.edit((s) => { const q = s.asks.find((x) => x.id === i); if (!q) throw new Error(`There is no question ${i}.`); if (q.answer) throw new Error('Already answered.'); q.answer = text; q.answeredBy = by; this.note(s, by, 'answer', i); return q; }); }
  sos(by, job, tried, why) {
    tried = str(tried, 'tried', 1500); why = str(why, 'why', 600);
    return this.edit((s) => { const j = s.jobs.find((x) => x.id === job); if (!j) throw new Error(`There is no job ${job}.`); if (j.by !== by) throw new Error('This job is not yours.'); j.tries = [...(j.tries || []), { by, tried, why, at: this.now() }]; j.state = 'ochiq'; j.by = ''; this.note(s, by, 'sos', job); return j; });
  }

  // ---------- ishlar ----------
  jobs(items) { return this.edit((s) => { for (const x of items) if (!s.jobs.some((j) => j.id === x.id)) s.jobs.push({ state: 'ochiq', by: '', after: [], files: [], tries: [], ...x }); const ids = new Set(s.jobs.map((j) => j.id)); for (const j of s.jobs) for (const a of j.after) if (!ids.has(a)) throw new Error(`Job ${j.id} waits for ${a}, which does not exist.`); return s.jobs; }); }
  ready(s = this.read()) { const done = new Set(s.jobs.filter((j) => j.state === 'tayyor').map((j) => j.id)); return s.jobs.filter((j) => j.state === 'ochiq' && j.after.every((a) => done.has(a))); }
  // Bitta faylni bir vaqtda faqat bitta agent o'zgartiradi
  claim(by, job) {
    const clash = (a, b) => { const x = a.replace(/\/?\*+$/, ''), y = b.replace(/\/?\*+$/, ''); return x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`) || !x || !y; };
    return this.edit((s) => { const j = s.jobs.find((x) => x.id === job); if (!j || !this.ready(s).includes(j)) throw new Error('This job is not open.'); const busy = s.jobs.find((x) => x.state === 'ishda' && x.files.some((f) => j.files.some((g) => clash(f, g)))); if (busy) throw new Error(`${busy.by} is changing the same files in "${busy.title}".`); j.state = 'ishda'; j.by = by; j.start = this.now(); this.note(s, by, 'claim', job); return j; });
  }
  finish(by, job) { return this.edit((s) => { const j = s.jobs.find((x) => x.id === job); if (!j || j.by !== by || j.state !== 'ishda') throw new Error('This job is not yours.'); const bad = s.pacts.filter((p) => p.job === job && p.from === by && p.state !== 'bajarildi'); if (bad.length) throw new Error(`These promises have no proof yet: ${bad.map((p) => p.id).join(', ')}.`); j.state = 'tayyor'; j.end = this.now(); this.note(s, by, 'done', job); return j; }); }

  // Agentga faqat o'ziga tegishli qismi beriladi, shuning uchun limit kam ketadi
  brief(who, job) {
    const s = this.read(), j = s.jobs.find((x) => x.id === job), out = [];
    const near = j ? new Set([j.id, ...j.after]) : new Set();
    const pacts = s.pacts.filter((p) => p.to.includes(who) || p.from === who);
    if (Object.keys(s.terms).length) out.push('## Words\n' + Object.values(s.terms).map((t) => `- ${t.word}: ${t.means}`).join('\n'));
    if (pacts.length) out.push('## Promises\n' + pacts.map((p) => { const mine = p.from === who, h = p.heard[who], wait = !mine && !(h && h.ver === p.ver) ? ' **Answer with field_echo before you rely on it.**' : h?.ok === false ? ` **You misread it: ${h.why}. Echo again.**` : ''; const conf = mine ? Object.entries(p.heard).filter(([, v]) => v.ok === null && v.ver === p.ver).map(([k, v]) => `\n  ${k} understood: "${v.text}". Confirm with field_confirm.`).join('') : ''; return `- [${p.id}] ${mine ? `you promised ${p.to.join(', ')}` : `${p.from} promised you`} (${{ taklif: 'proposed', kuchda: 'agreed', bajarildi: 'kept', buzildi: 'BROKEN' }[p.state]}): ${p.text}${p.open ? `\n  Not decided: ${p.open}` : ''}${p.sample ? `\n  Sample: ${p.sample}` : ''}${p.state === 'buzildi' ? `\n  Proof failed: ${p.result.out.slice(-300)}` : ''}${wait}${conf}`; }).join('\n'));
    const asks = s.asks.filter((q) => (q.to === who && !q.answer) || (q.by === who && q.answer)).slice(-8); if (asks.length) out.push('## Questions\n' + asks.map((q) => (q.answer ? `- ${q.text} Answer: ${q.answer}` : `- [${q.id}] ${q.by} asks you: ${q.text}`)).join('\n'));
    const facts = s.facts.slice(-12); if (facts.length) out.push('## Facts\n' + facts.map((f) => `- ${f.text}${f.source ? ` (${f.source})` : ''}`).join('\n'));
    if (j?.tries?.length) out.push('## Already tried on this job\n' + j.tries.map((t) => `- ${t.by}: ${t.tried} It failed because ${t.why}`).join('\n'));
    if (j) out.push(`## Your job\n${j.title}${j.done ? `\nDone when: ${j.done}` : ''}${near.size > 1 ? `\nBuilt on: ${j.after.map((a) => s.jobs.find((x) => x.id === a)?.title).join(', ')}` : ''}`);
    return out.join('\n\n');
  }
}
module.exports = { Field };
