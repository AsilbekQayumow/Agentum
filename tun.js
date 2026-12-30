// Tungi smena: quvvat, issiqlik, limit va ruxsatlarni kuzatib, belgilangan vazifalarni ketma-ket bajaradi.
const { execFile, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const MODES = { tejamkor: 1, muvozanat: 2, toliq: 3 };
const LOW = 30, STOP = 15, WARN = 60;
const sh = (bin, args) => new Promise((ok) => execFile(bin, args, { timeout: 8000 }, (e, out) => ok(e ? '' : String(out))));

// macOS'dan batareya va qopqoq holatini o'qiydi
function parseBattery(out) {
  const pct = out.match(/(\d+)%/);
  return { pct: pct ? +pct[1] : null, ac: !/'Battery Power'/.test(out) };
}
async function macPower() {
  const [b, l] = await Promise.all([sh('pmset', ['-g', 'batt']), sh('ioreg', ['-r', '-k', 'AppleClamshellState', '-d', '1'])]);
  return { ...parseBattery(b), lid: /"AppleClamshellState" = Yes/.test(l) };
}
// Batareyadan ishlagan paytdagi o'rtacha sarf, soatiga foizda
function drain(samples) {
  let used = 0, ms = 0;
  for (let i = 1; i < samples.length; i++) { const a = samples[i - 1], b = samples[i]; if (a.ac || b.ac || a.pct == null || b.pct == null) continue; used += a.pct - b.pct; ms += b.at - a.at; }
  return ms > 10 * 60000 ? Math.max(0, (used / ms) * 3600000) : null;
}

class Night {
  // power(): {pct, ac, lid, heat}; finish(after): Mac'ni uxlatish yoki o'chirish; report(text): Telegram
  constructor({ power, online = () => true, finish = () => {}, report = () => {}, tr = (s) => s, changed = () => {}, every = 60000 }) { Object.assign(this, { power, online, finish, report, tr, changed, every }); this.on = null; }
  tasks(core) { return core.project.tasks.filter((t) => t.status === 'kutmoqda' && core.writers().includes(t.agent)); }
  async check(core) {
    const p = await this.power(), l = [], add = (k, ok, must, text) => l.push({ k, ok, must, text });
    add('quvvat', p.ac || p.pct == null || p.pct >= WARN, !p.ac && p.pct != null && p.pct <= LOW, p.ac ? 'Zaryadka ulangan' : `Batareyada: ${p.pct}%`);
    add('qopqoq', !p.lid, false, p.lid ? 'Qopqoq yopiq: Mac uxlab qolishi mumkin' : 'Qopqoq ochiq');
    add('internet', !!this.online(), true, this.online() ? 'Internet bor' : 'Internet yo‘q');
    const accs = [...new Set(this.tasks(core).map((t) => core.settings.accounts[t.agent]).concat(core.settings.review ? core.settings.accounts.c : []))];
    for (const n of accs) { const a = await core.auth(n); add(`akkaunt${n}`, a.state === 'kirgan', true, a.state === 'kirgan' ? `${n}-akkauntga kirilgan` : `${n}-akkauntga kirilmagan`); }
    try { const s = fs.statfsSync(core.project.root), gb = (s.bavail * s.bsize) / 1e9; add('disk', gb >= 10, gb < 2, `Diskda bo‘sh joy: ${Math.round(gb)} GB`); } catch {}
    const all = this.tasks(core), wait = all.filter((t) => !core.ready(t)).length;
    add('vazifa', all.length > wait, true, `Tayyor vazifalar: ${all.length - wait}`); if (wait) add('kutadi', true, false, `Ertalab birlashtirishni kutadi: ${wait}`);
    this.sandbox = this.jailWorks(core);
    if (core.settings.autotest && core.project.commands.test) add('himoya', this.sandbox, false, this.sandbox ? 'Testlar himoyalangan rejimda o‘tadi' : 'Testlar ertalabga qoladi: himoyalangan rejim ishlamadi');
    return l;
  }
  jailWorks(core) { try { return process.platform === 'darwin' && spawnSync('sandbox-exec', ['-p', core.jail(core.project.root), '/bin/sh', '-c', 'exit 0'], { timeout: 5000 }).status === 0; } catch { return false; } }
  async start(core, { mode = 'muvozanat', until, after = 'hech', minutes = 45 } = {}) {
    if (this.on) throw new Error('Tungi smena allaqachon yoqilgan.');
    if (!core?.project) throw new Error('Avval loyihani oching.');
    if (!MODES[mode] || !['hech', 'uxlat', 'ochir'].includes(after)) throw new Error('Sozlama noto‘g‘ri.');
    until = Number(until); if (!(until > Date.now()) || until > Date.now() + 86400000) throw new Error('Tugash vaqtini tanlang.');
    const bad = (await this.check(core)).filter((x) => x.must && !x.ok);
    if (bad.length) throw new Error(`Boshlab bo‘lmaydi. ${bad.map((x) => x.text).join('. ')}.`);
    const list = this.tasks(core).filter((t) => core.ready(t)); for (const t of list) t.night = true;
    const s = (this.on = { core, mode, until, after, began: Date.now(), samples: [], ids: list.map((t) => t.id), tokens: core.project.stats.length, note: '' });
    s.gate = core.night = { max: MODES[mode], minutes: Math.min(240, Math.max(5, +minutes || 45)), sandbox: this.sandbox, stopNew: false, deferred: [], refused: [], view: () => this.view() };
    // Javobsiz turgan ruxsatlar agentni tun bo'yi ushlab turmasin
    for (const x of [...core.perms.values()]) { (x.danger ? s.gate.refused : s.gate.deferred).push({ agent: x.agent, text: x.text.slice(0, 300), task: core.active(x.agent)?.id }); x.resolve('deny'); }
    await this.beat(); this.timer = setInterval(() => this.beat().catch(() => {}), this.every);
    this.changed();
  }
  view() {
    const s = this.on; if (!s) return null; const p = s.samples.at(-1) || {}, r = drain(s.samples);
    return { mode: s.mode, max: s.gate.max, until: s.until, after: s.after, began: s.began, pct: p.pct, ac: p.ac, heat: p.heat, rate: r && Math.round(r * 10) / 10, lasts: r && !p.ac ? Date.now() + ((p.pct - STOP) / r) * 3600000 : null, note: s.note, left: this.left().length, total: s.ids.length, deferred: s.gate.deferred.length, refused: s.gate.refused.length };
  }
  left() { const s = this.on; return s.core.project.tasks.filter((t) => t.night && (t.status === 'kutmoqda' || t.resumeAt || s.core.busy[t.agent] && ['bajarilmoqda', 'tekshiruvda'].includes(t.status))); }
  async beat() {
    const s = this.on; if (!s) return;
    const p = { at: Date.now(), ...(await this.power()) }; if (this.on !== s) return;
    s.samples.push(p); if (s.samples.length > 1500) s.samples.splice(1, 1);
    const g = s.gate, busy = s.core.writers().some((w) => s.core.busy[w]); let max = MODES[s.mode], stop = false, note = '';
    if (!p.ac && p.pct != null) { max = 1; note = 'Zaryadka uzilgan: tejamkor rejim'; if (p.pct <= LOW) { stop = true; note = 'Batareya kam: yangi vazifa boshlanmaydi'; } }
    if (p.heat === 'serious') { max = 1; note = 'Mac qizidi: bitta agent qoldi'; }
    if (p.heat === 'critical') { max = 1; stop = true; note = 'Mac juda qizidi: yangi vazifa boshlanmaydi'; }
    if (Date.now() >= s.until) { stop = true; note = 'Vaqt tugadi: oxirgi ishlar yakunlanmoqda'; }
    Object.assign(g, { max, stopNew: stop }); s.note = note;
    if (!p.ac && p.pct != null && p.pct <= STOP) return this.end('Batareya tugayapti');
    if (Date.now() >= s.until + 15 * 60000) return this.end('Vaqt tugadi');
    if (!busy && (stop || !this.left().length)) return this.end(stop ? note : 'Hamma vazifa ko‘rib chiqildi');
    if (!stop) s.core.tick();
    this.changed();
  }
  async end(why = 'Siz to‘xtatdingiz', manual = false) {
    const s = this.on; if (!s || s.ending) return; s.ending = true; clearInterval(this.timer);
    s.gate.stopNew = true; const c = s.core;
    for (const w of c.writers()) if (c.busy[w]) c.stop(w);
    for (let i = 0; i < 100 && c.writers().some((w) => c.busy[w]); i++) await new Promise((r) => setTimeout(r, 100));
    for (let i = 0; i < 50 && c.project.tasks.some((t) => t.night && ['tayyor', 'toxtadi'].includes(t.status) && !t.resumeAt); i++) await new Promise((r) => setTimeout(r, 100)); // saqlab qo'yish tugasin
    const a = s.samples[0] || {}, b = s.samples.at(-1) || {}, mine = c.project.tasks.filter((t) => t.night);
    const st = c.project.stats.filter((x) => x.at >= s.began);
    const r = { began: s.began, ended: Date.now(), why, mode: s.mode, pct: [a.pct ?? null, b.pct ?? null], ac: s.samples.every((x) => x.ac), rate: drain(s.samples), tokens: st.reduce((x, y) => x + y.tokens, 0), deferred: s.gate.deferred, refused: s.gate.refused,
      tasks: mine.map((t) => ({ id: t.id, agent: t.agent, title: t.title.slice(0, 200), status: t.status, parked: t.parked, note: t.note, tested: !!t.tested, untested: !!t.untested })) };
    for (const t of mine) t.night = false;
    c.project.nightReport = r; c.night = null; this.on = null; c.changed(); c.save(); this.changed();
    await Promise.race([Promise.resolve(this.report(this.text(c, r))).catch(() => {}), new Promise((x) => setTimeout(x, 8000))]);
    if (!manual && s.after !== 'hech') this.finish(s.after);
  }
  text(c, r) {
    const ok = r.tasks.filter((t) => t.parked === 'tayyor' || t.status === 'tayyor'), bad = r.tasks.filter((t) => t.parked === 'toxtadi' || t.status === 'toxtadi'), left = r.tasks.filter((t) => t.status === 'kutmoqda'), ans = r.tasks.filter((t) => t.status === 'javob');
    const li = (l) => l.map((t) => `• ${t.title.split('\n')[0].slice(0, 90)}${t.note ? ` (${this.tr(t.note).slice(0, 80)})` : ''}`).join('\n');
    return [`${path.basename(c.project.root)}: ${this.tr('Tungi smena tugadi')}. ${this.tr(r.why)}.`, ok.length && `${this.tr('Tasdig‘ingizni kutmoqda')}: ${ok.length}\n${li(ok)}`, ans.length && `${this.tr('Javob berildi')}: ${ans.length}\n${li(ans)}`, bad.length && `${this.tr('To‘xtadi')}: ${bad.length}\n${li(bad)}`, left.length && `${this.tr('Boshlanmadi')}: ${left.length}`, (r.deferred.length || r.refused.length) && `${this.tr('Ertalabga qolgan ruxsatlar')}: ${r.deferred.length}\n${this.tr('Rad etilgan')}: ${r.refused.length}`,
      r.pct[0] != null && `${this.tr('Batareya')}: ${r.pct[0]}–${r.pct[1]}%`, `${this.tr('Sarflandi')}: ${r.tokens.toLocaleString('ru')} ${this.tr('token')}`].filter(Boolean).join('\n\n');
  }
}
module.exports = { Night, macPower, parseBattery, drain, MODES };
