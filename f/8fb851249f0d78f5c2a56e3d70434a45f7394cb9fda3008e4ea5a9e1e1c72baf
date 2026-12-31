// Mac quvvati va holati: tejamkor uyqu, uyg'otish, o'chirish, "ish tugagach", batareya, disk, xotira. Electron'ga bog'liq emas
const fs = require('fs'), os = require('os'), crypto = require('crypto');
const DAY = 864e5, OPS = { off: 'shut down', restart: 'restart' }, THEN = ['', 'rest', 'off'];

class Quvvat {
  // run(dastur, argumentlar) -> {ok, out}; lock(): macOS qulfi; hold(on): tizim uxlamasin; last(op): o'chishdan oldin holat telefonga yetadi
  constructor({ mac = process.platform === 'darwin', run, lock = () => {}, hold = () => {}, last = async () => {}, busy = () => 0, online = () => true, changed = () => {}, saved = {}, save = () => {}, now = Date.now, stuck = 45000 }) {
    Object.assign(this, { mac, run, lock, hold, last, busy, online, changed, save, now, stuckMs: stuck }); this.rest = 0; this.pend = null; this.locked = false; this.held = false; this.then = THEN.includes(saved.then) ? saved.then : ''; this.st = { ac: true, pct: 100 }; this.news = (saved.news || []).filter((x) => now() - x.at < DAY); this.net = true;
  }
  keep() { this.save({ then: this.then, news: this.news }); }
  view() { return { rest: this.rest, locked: this.locked, then: this.then, pend: this.pend && { op: this.pend.op, at: this.pend.at, left: Math.max(0, this.pend.at - this.now()) }, net: this.net, ...this.st }; }
  // Telefonga xabar. Bir xil xabar ketma-ket takrorlanmaydi
  tell(text) { if (this.news.at(-1)?.text === text && this.now() - this.news.at(-1).at < 60000) return; this.news = [...this.news.filter((x) => this.now() - x.at < DAY), { id: crypto.randomBytes(4).toString('hex'), text, at: this.now() }].slice(-5); this.keep(); this.changed(); }
  // ---------- tejamkor uyqu ----------
  // Ekran o'chadi va Mac qulflanadi, tizimning o'zi esa uyg'oq qoladi: shuning uchun telefon istalgan joydan uyg'ota oladi
  async sleep() { if (this.pend) throw new Error('The Mac is about to turn off.'); this.rest = this.now(); this.keepOn(true); this.changed(); await this.dim(); return true; }
  async dim() { await this.lock(); if (!this.mac) return; await new Promise((r) => setTimeout(r, 700)); await this.run('pmset', ['displaysleepnow']); }
  // Uyg'otilgach ham tizim uxlamaydi: uydagi odam qulfni ochmaguncha telefon aloqasi uzilib qolmasligi kerak
  async wake() { this.rest = 0; this.keepOn(true); this.changed(); if (this.mac) await this.run('caffeinate', ['-u', '-t', '3']); return true; }
  keepOn(on) { if (this.held === on) return; this.held = on; this.hold(on); }
  onLock() { this.locked = true; this.changed(); }
  // byPhone: qulfni telefon ochdi, unda uyqu holati saqlanadi va boshqaruv tugagach Mac yana qulflanadi
  onUnlock(byPhone) { this.locked = false; if (!byPhone) { this.rest = 0; this.keepOn(false); } this.changed(); }
  // ---------- o'chirish va qayta yoqish ----------
  power(op, ms = 10000) { if (!Object.hasOwn(OPS, op)) throw new Error('Unknown action.'); if (this.pend) throw new Error('The Mac is about to turn off.'); this.pend = { op, at: this.now() + ms, t: setTimeout(() => this.go(op), ms) }; this.changed(); return this.view().pend; }
  cancel() { if (!this.pend) return false; clearTimeout(this.pend.t); this.pend = null; this.changed(); return true; }
  async go(op) {
    if (!this.pend) return; try { await Promise.race([this.last(op), new Promise((r) => setTimeout(r, 8000))]); } catch {} if (!this.pend) return;
    const r = this.mac ? await this.run('osascript', ['-e', `tell application "System Events" to ${OPS[op]}`]) : { ok: true }; this.pend = null; this.changed();
    if (!r.ok) return this.tell('The Mac could not turn off. Allow Automation for Agentum on the Mac.');
    // macOS saqlanmagan ishni yo'qotmaydi: bunday ilova o'chishni to'xtatib turadi
    clearTimeout(this.late); this.late = setTimeout(() => this.tell('An app stopped the Mac from turning off. It may have unsaved work.'), this.stuckMs); this.late.unref?.();
  }
  // ---------- ish tugagach ----------
  setThen(v) { if (!THEN.includes(v)) throw new Error('Unknown action.'); this.then = v; if (!v && this.pend?.auto) this.cancel(); this.keep(); this.changed(); }
  // Bir martalik: bajarilgach o'zi o'chadi, ertasi kuni Mac kutilmaganda o'chib qolmaydi
  done() { const v = this.then; if (!v || this.busy() || this.pend) return; this.then = ''; this.keep(); if (v === 'rest') { this.tell('Everything is done. The Mac is resting.'); return this.sleep(); } this.tell('Everything is done. The Mac turns off in one minute.'); this.power('off', 60000); this.pend.auto = true; }
  // ---------- holat ----------
  static batt(o) { const p = o.match(/(\d+)%/), l = o.match(/(\d+):(\d\d) remaining/); return { ac: !/'Battery Power'/.test(o), pct: p ? +p[1] : 100, batt: !!p, left: l ? +l[1] * 60 + +l[2] : 0, charging: /; charging;/.test(o) }; }
  static ram(o, total) { const g = (k) => +(o.match(new RegExp(`${k}:\\s+(\\d+)`))?.[1] || 0), size = +(o.match(/page size of (\d+)/)?.[1] || 4096), free = (g('Pages free') + g('Pages inactive') + g('Pages speculative') + g('Pages purgeable')) * size; return Math.max(1, Math.min(99, Math.round((1 - free / total) * 100))); }
  async look() {
    const [b, m, v] = this.mac ? await Promise.all([this.run('pmset', ['-g', 'batt']), this.run('vm_stat', []), this.run('osascript', ['-e', 'get volume settings'])]) : [], was = this.st, s = { ...was };
    if (b?.ok) Object.assign(s, Quvvat.batt(b.out)); s.ram = m?.ok ? Quvvat.ram(m.out, os.totalmem()) : Math.round((1 - os.freemem() / os.totalmem()) * 100); if (v?.ok) { const n = v.out.match(/output volume:(\d+)/); s.vol = n ? +n[1] : -1; s.mute = /output muted:true/.test(v.out); } else if (s.vol === undefined) s.vol = 50;
    s.cpu = Math.min(100, Math.round((os.loadavg()[0] / os.cpus().length) * 100)); try { const d = await fs.promises.statfs(os.homedir()); s.disk = Math.round((d.bavail * d.bsize) / 1e9); s.diskAll = Math.round((d.blocks * d.bsize) / 1e9); } catch {} s.up = this.now() - Math.round(os.uptime() / 600) * 600000; s.up = was.up && Math.abs(was.up - s.up) < 1300000 ? was.up : s.up;
    this.st = s; this.watch(was, s); this.changed();
  }
  watch(a, b) {
    if (a.batt !== undefined && b.batt) { if (a.ac && !b.ac) this.tell(`The power went off. The battery has ${b.pct}%.`); if (!a.ac && b.ac) this.tell('The power is back.'); for (const n of [20, 10]) if (!b.ac && a.pct > n && b.pct <= n) this.tell(`The Mac battery has ${b.pct}%.`); }
    if (a.disk > 5 && b.disk <= 5) this.tell(`Only ${b.disk} GB is free on the Mac.`);
    const on = !!this.online(); if (!on && this.net) this.cut = this.now(); if (on && !this.net && this.cut) { const m = Math.round((this.now() - this.cut) / 60000); if (m >= 1) this.tell(`The Mac was offline for ${m} min.`); } this.net = on;
  }
  async volume(v) { if (typeof v === 'boolean') { this.st.mute = v; if (this.mac) await this.run('osascript', ['-e', `set volume output muted ${v}`]); } else { const n = Math.max(0, Math.min(100, Math.round(+v || 0))); this.st.vol = n; this.st.mute = false; if (this.mac) await this.run('osascript', ['-e', `set volume output volume ${n} without output muted`]); } this.changed(); }
  stop() { this.cancel(); clearTimeout(this.late); this.keepOn(false); }
}
module.exports = { Quvvat };
