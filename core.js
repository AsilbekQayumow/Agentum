// Ilova yadrosi (Electron'siz ishlaydi, alohida sinaladi).
// Zanjir: vazifa -> agent -> avtomatik commit -> tekshiruvchi -> (tuzatish) -> siz birlashtirasiz.
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const AGENTS = {
  b: { name: 'Dizayner', pack: 'designer', account: 2, role: "Sen dizaynersan: interfeys, uslub, matn va qulaylik senda." },
  a: { name: 'Dasturchi', pack: 'developer', account: 1, role: "Sen dasturchisan: mantiq, ma'lumotlar va integratsiya senda." },
  c: { name: 'Tekshiruvchi', pack: 'reviewer', account: 2, role: "Sen tekshiruvchisan: kodni o'qiysan, hech narsani o'zgartirmaysan." },
};
const ACTIVE = ['bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi'];
const MAX_ROUNDS = 2;
const EXTRA = [...'defghijkm']; // katalogdan qo'shiladigan agentlar uchun belgilar
// Kengash a'zolari: vaqtinchalik, faqat o'qiydi
const COUNCIL = {
  k1: { name: 'Soddalik tarafdori', acc: 'a', role: 'Sen kengash a’zosisan. Eng sodda va tez bitadigan yechimni himoya qilasan.' },
  k2: { name: 'Ishonchlilik tarafdori', acc: 'b', role: 'Sen kengash a’zosisan. Xato, xavfsizlik va kelajakdagi o‘sishni o‘ylab yechim taklif qilasan.' },
  k3: { name: 'Foydalanuvchi tarafdori', acc: 'a', role: 'Sen kengash a’zosisan. Foydalanuvchiga eng qulay yechimni himoya qilasan.' },
};
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const LANGS = { uz: "o'zbek", ru: 'rus', en: 'ingliz' };
const DEFAULTS = () => ({ accounts: { a: 1, b: 2, c: 2 }, models: { a: '', b: '', c: '' }, review: true, autotest: false, autonext: false, away: false, mcp: false, handoff: true, browser: true, budget: { minutes: 0, tokens: 0 }, hidden: [], lang: 'en', extra: [], templates: [] });
const KEYS = /sk-ant-[\w-]{20}|sk-[A-Za-z0-9]{32}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|AIza[\w-]{35}|xox[abp]-[\w-]{20}|\b\d{8,10}:AA[\w-]{33}|-----BEGIN [A-Z ]*PRIVATE KEY/;
const HARD = /arxitektur|refaktor|xavfsiz|migratsiya|ma'lumotlar bazasi|autentifik|архитектур|рефактор|безопасн|миграц|architect|refactor|secur|migrat|database|auth/i;
const EASY = /imlo|matnni|rangni|sarlavha|izoh|опечат|текст|цвет|typo|wording|color|comment|rename/i;
const pickModel = (t, round) => (round > 1 || HARD.test(t) || t.length > 700 ? 'opus' : EASY.test(t) && t.length < 160 ? 'haiku' : 'sonnet');
const accountDir = (n) => (n === 2 ? path.join(os.homedir(), '.claude-work') : null);
const uid = () => crypto.randomBytes(5).toString('hex');

const DANGER = /\b(rm|sudo|dd|mkfs|chmod|chown|kill|killall|shutdown|osascript|security)\b|\bgit\s+(push|reset|clean|rebase|checkout|branch|worktree|merge)\b|\b(publish|deploy)\b|\b(curl|wget|ssh|scp)\b/;
const SAFE_BASH = /^git (status|diff|log)( +(?!.*output)[\w ./-]+)?$/;
const SECRET = /(^|\/)(\.env(\..*)?|\.ssh|\.aws|\.npmrc|\.netrc|id_rsa.*|.*\.pem|credentials.*)(\/|$)/i;
const QUIET_TOOLS = new Set(['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'ToolSearch']);

// Symlink orqali tashqariga chiqib ketmaslik uchun haqiqiy yo'lni topadi
function realPath(p) {
  let cur = path.resolve(p); const rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync(cur), ...rest); }
    catch { const up = path.dirname(cur); if (up === cur) return path.resolve(p); rest.unshift(path.basename(cur)); cur = up; }
  }
}
const inside = (p, dir) => { const r = path.relative(realPath(dir), realPath(p)); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

class Core extends EventEmitter {
  constructor({ bin = 'claude', env = process.env, home, settings, limits, packs } = {}) {
    super();
    this.packs = packs || path.join(__dirname, 'agentlar'); this.catalog = {}; this.night = null; this.browser = null; this.webs = {}; this.testChain = Promise.resolve();
    try { for (const d of fs.readdirSync(this.packs)) { const f = path.join(this.packs, d, 'agent.json'); if (fs.existsSync(f)) this.catalog[d] = { ...JSON.parse(fs.readFileSync(f, 'utf8')), text: fs.readFileSync(path.join(this.packs, d, 'ROLE.md'), 'utf8') }; } } catch {}
    this.bin = bin; this.baseEnv = env; this.home = home;
    this.project = null; this.perms = new Map(); this.procs = {}; this.busy = {}; this.queue = {}; this.always = {};
    this.limits = limits || {}; this.reviewChain = Promise.resolve();
    this.settings = settings || DEFAULTS(); this.mail = {}; this.cmds = {}; this.missed = [];
    if (home && !settings) try { this.settings = { ...this.settings, ...JSON.parse(fs.readFileSync(path.join(home, 'sozlamalar.json'), 'utf8')) }; } catch {}
  }

  // a, b = boshlang'ich agentlar (yashirsa bo'ladi), qolganlari katalogdan yoki qo'lda qo'shiladi, c = tekshiruvchi
  agents() {
    const x = {};
    for (const k of ['b', 'a']) if (!this.settings.hidden.includes(k)) x[k] = AGENTS[k];
    for (const e of this.settings.extra) { const k = this.catalog[e.pack]; x[e.id] = { name: e.name, pack: k && e.pack, mode: k?.mode || 'write', role: k ? `Sen ${e.name} agentisan.` : `Sening vazifang: ${e.role}.` }; }
    x.c = AGENTS.c; return x;
  }
  ag(id) { return this.agents()[id] || COUNCIL[id] || { name: 'Agent', role: '' }; }
  mode(id) { return id === 'c' || COUNCIL[id] ? 'read' : this.ag(id).mode || 'write'; }
  writers() { return Object.keys(this.agents()).filter((k) => k !== 'c'); }
  flow(from, to, kind) { const p = this.project; if (!p) return; (p.flow ||= []).push({ from, to, kind, at: Date.now() }); if (p.flow.length > 60) p.flow.shift(); this.changed(); }
  // ---------- holat ----------
  snapshot() {
    const p = this.project;
    return {
      project: p && { root: p.root, name: path.basename(p.root) },
      tasks: p ? p.tasks : [], log: p ? p.log : {}, busy: { ...this.busy },
      perms: [...this.perms.values()].map(({ resolve, ...x }) => x),
      queued: Object.fromEntries(Object.entries(this.queue).map(([k, v]) => [k, v.length])),
      settings: this.settings, limits: this.limits,
      agents: Object.fromEntries(Object.entries(this.agents()).map(([k, v]) => [k, { name: (EXTRA.includes(k) && this.catalog[v.pack]?.name[this.settings.lang]) || v.name, pack: v.pack, mode: this.mode(k) }])), catalog: Object.values(this.catalog).map(({ text, ...x }) => x), flow: p?.flow || [],
      night: this.night && { ...this.night.view?.() }, nightReport: p?.nightReport || null,
      commands: p ? p.commands : {}, cmds: Object.fromEntries(Object.entries(this.cmds).map(([k, v]) => [k, { running: !!v.child, code: v.code, out: v.out.slice(-30000), url: v.url, command: v.command, target: v.target }])),
      stats: p ? p.stats : [], debate: p?.debate, missed: this.missed,
    };
  }
  changed() {
    this.emit('state');
    if (!this.project || this.saving) return;
    this.saving = setTimeout(() => { this.saving = null; this.save(); }, 200);
  }
  save() {
    const p = this.project; if (!p) return;
    const f = path.join(p.shared, 'holat.json');
    fs.writeFileSync(f + '.tmp', JSON.stringify({ tasks: p.tasks, log: p.log, stats: p.stats, commands: p.commands, debate: p.debate, flow: p.flow, nightReport: p.nightReport, owner: p.owner })); fs.renameSync(f + '.tmp', f);
  }
  say(id, type, text) {
    const l = (this.project.log[id] ||= []);
    l.push({ id: uid(), type, text: String(text).slice(0, 20000), at: Date.now() });
    if (l.length > 300) l.splice(0, l.length - 300);
    this.changed();
  }
  setSettings(s) {
    const me = this.settings;
    if (s.addAgent) {
      const k = this.catalog[s.addAgent.pack], n = String(k ? k.name[me.lang] || k.name.uz : s.addAgent.name || '').trim().slice(0, 30), role = String(k ? k.when : s.addAgent.role || '').trim().slice(0, 600);
      if (!n || !role) throw new Error('Agent nomi va vazifasini yozing.');
      const base = k && ['a', 'b'].find((x) => AGENTS[x].pack === k.id);
      if (k?.id === 'reviewer') throw new Error('Tekshiruvchi doim jamoada.');
      if (base) { if (!me.hidden.includes(base)) throw new Error('Bu agent jamoada bor.'); me.hidden = me.hidden.filter((x) => x !== base); }
      else {
        if (k && me.extra.some((x) => x.pack === k.id)) throw new Error('Bu agent jamoada bor.');
        const id = EXTRA.find((x) => !me.extra.some((e) => e.id === x));
        if (!id) throw new Error('Jamoa to‘lgan. Avval bitta agentni olib tashlang.');
        me.extra.push({ id, name: n, role, ...(k ? { pack: k.id } : {}) }); me.accounts[id] = s.addAgent.account === 2 ? 2 : 1; me.models[id] = k ? k.model : '';
      }
    }
    if (s.removeAgent) {
      const x = s.removeAgent;
      if (this.busy[x] || (this.project && (this.active(x) || this.project.tasks.some((t) => t.agent === x && ['saqlandi', 'kutmoqda', 'taklif'].includes(t.status))))) throw new Error('Avval bu agentning ishini yakunlang.');
      if (this.writers().length < 2) throw new Error('Jamoada kamida bitta agent qolishi kerak.');
      if (x === 'a' || x === 'b') { if (!me.hidden.includes(x)) me.hidden.push(x); } else me.extra = me.extra.filter((e) => e.id !== x);
    }
    if (s.budget) me.budget = { minutes: Math.min(600, Math.max(0, Math.round(+s.budget.minutes) || 0)), tokens: Math.min(5e6, Math.max(0, Math.round(+s.budget.tokens) || 0)) };
    if (s.addTemplate) { const t = String(s.addTemplate).trim().slice(0, 4000); if (t && !me.templates.includes(t)) me.templates = [...me.templates, t].slice(-40); }
    if (s.removeTemplate) me.templates = me.templates.filter((t) => t !== s.removeTemplate);
    for (const k of Object.keys(this.agents())) {
      if (s.accounts && [1, 2].includes(s.accounts[k])) me.accounts[k] = s.accounts[k];
      if (s.models && ['', 'auto', 'haiku', 'sonnet', 'opus'].includes(s.models[k])) me.models[k] = s.models[k];
    }
    for (const k of ['review', 'autotest', 'autonext', 'away', 'mcp', 'handoff', 'browser']) if (typeof s[k] === 'boolean') me[k] = s[k];
    if (s.away === true) this.missed = [];
    if (LANGS[s.lang]) me.lang = s.lang;
    if (this.home) fs.writeFileSync(path.join(this.home, 'sozlamalar.json'), JSON.stringify(me));
    this.changed();
  }

  // ---------- git ----------
  git(cwd, ...args) {
    return new Promise((ok, no) => execFile('git', args, { cwd, encoding: 'utf8', maxBuffer: 64e6 }, (e, out, err) => {
      if (e) { e.message = (err || out || e.message).trim(); no(e); } else ok(out.replace(/\n$/, ''));
    }));
  }
  async open(dir) {
    if (Object.values(this.busy).some(Boolean)) throw new Error("Avval ishlayotgan agentlarni to'xtating.");
    let root;
    try { root = await this.git(dir, 'rev-parse', '--show-toplevel'); await this.git(root, 'rev-parse', 'HEAD'); }
    catch { throw new Error("Bu papkada git yo'q yoki hali bitta ham commit qilinmagan."); }
    if (/-agent-[a-m]$/.test(root)) throw new Error("Bu agentning ish papkasi. Asosiy loyiha papkasini tanlang.");
    const shared = `${root}-umumiy`; fs.mkdirSync(shared, { recursive: true });
    await this.git(root, 'worktree', 'prune');
    const dirs = { c: root };
    for (const id of ['a', 'b', ...EXTRA]) dirs[id] = `${root}-agent-${id}`;
    if (this.project) { clearTimeout(this.saving); this.saving = null; this.save(); }
    let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(shared, 'holat.json'), 'utf8')); } catch {}
    const pkg = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts || {}; } catch { return {}; } })();
    const guess = { test: pkg.test && !/no test specified/.test(pkg.test) ? 'npm test' : '', dev: pkg.dev ? 'npm run dev' : pkg.start ? 'npm start' : '', build: pkg.build ? 'npm run build' : fs.existsSync(path.join(root, 'gradlew')) ? './gradlew assembleDebug' : '', deploy: pkg.deploy ? 'npm run deploy' : ['wrangler.toml', 'wrangler.jsonc'].some((f) => fs.existsSync(path.join(root, f))) ? 'npx wrangler deploy' : '' };
    this.project = { root, shared, dirs, tasks: old.tasks || [], log: old.log || {}, stats: old.stats || [], commands: { ...guess, ...old.commands }, debate: old.debate?.busy ? null : old.debate, flow: old.flow || [], nightReport: old.nightReport || null, owner: old.owner || null };
    for (const t of this.project.tasks) if (['bajarilmoqda', 'tekshiruvda'].includes(t.status)) { t.status = 'toxtadi'; t.note = 'Ilova yopilganda ish uzilgan.'; }
    this.queue = {}; this.always = {};
    this.changed();
  }
  async ensure(id) {
    const p = this.project;
    if (fs.existsSync(p.dirs[id])) return;
    const has = await this.git(p.root, 'rev-parse', '--verify', `refs/heads/agent-${id}`).then(() => true, () => false);
    await this.git(p.root, 'worktree', 'add', p.dirs[id], ...(has ? [`agent-${id}`] : ['-b', `agent-${id}`]));
  }
  active(id) { return this.project.tasks.find((t) => t.agent === id && ACTIVE.includes(t.status)); }
  task(tid) { const t = this.project?.tasks.find((x) => x.id === tid); if (!t) throw new Error('Vazifa topilmadi.'); return t; }
  async who(d) {
    return (await this.git(d, 'config', 'user.email').then(Boolean, () => false)) ? [] : ['-c', 'user.name=Agentum', '-c', 'user.email=agentum@localhost'];
  }
  async commitAll(id, title) {
    const d = this.project.dirs[id];
    await this.git(d, 'add', '-A');
    if (!(await this.git(d, 'status', '--porcelain'))) return;
    await this.git(d, ...(await this.who(d)), 'commit', '-q', '-m', `${this.ag(id).name}: ${title.slice(0, 70)}`);
  }
  async diff(id) {
    const t = this.project && this.writers().includes(id) && this.active(id);
    if (!t || !t.base) return { task: null, files: [] };
    const d = this.project.dirs[id];
    const files = [];
    for (const l of (await this.git(d, 'diff', '--numstat', '--no-renames', t.base)).split('\n').filter(Boolean)) {
      const [add, del, ...f] = l.split('\t'); const file = f.join('\t');
      files.push({ file, add, del, patch: (await this.git(d, 'diff', '--no-ext-diff', '--no-renames', t.base, '--', `:(top,literal)${file}`)).slice(0, 60000) });
    }
    const secrets = files.filter((f) => f.patch.split('\n').some((l) => l[0] === '+' && KEYS.test(l))).map((f) => f.file);
    // Birlashtirmasdan oldin to'qnashuvni bilish (git 2.38+); bilib bo'lmasa null
    const clash = await new Promise((ok) => execFile('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', 'HEAD', `agent-${id}`], { cwd: this.project.root }, (e, out) => ok(!e ? [] : e.code === 1 ? out.trim().split('\n').slice(1) : null)));
    return { task: t.id, files, secrets, clash };
  }

  // ---------- vazifalar ----------
  addTask(agent, title, startAt) {
    title = String(title || '').trim();
    if (!this.project) throw new Error('Avval loyihani oching.');
    if (!this.writers().includes(agent) || !title) throw new Error('Vazifa matni yoki agent tanlanmagan.');
    const t = { id: uid(), agent, title: title.slice(0, 8000), status: 'kutmoqda', rounds: 0, at: Date.now(), ...(startAt > Date.now() ? { startAt } : {}) };
    this.project.tasks.push(t); this.changed(); return t;
  }
  removeTask(tid) {
    const t = this.task(tid);
    if (!['kutmoqda', 'taklif'].includes(t.status)) throw new Error("Faqat kutayotgan vazifani o'chirish mumkin.");
    this.project.tasks = this.project.tasks.filter((x) => x !== t); this.changed();
  }
  start(tid) {
    const t = this.task(tid);
    if (t.status !== 'kutmoqda') throw new Error('Bu vazifa allaqachon boshlangan.');
    if (this.busy[t.agent] || this.active(t.agent)) throw new Error(`${this.ag(t.agent).name}ning oldingi ishi hali yakunlanmagan: birlashtiring yoki bekor qiling.`);
    this.say(t.agent, 'me', t.title);
    const o = this.writers().find((k) => k !== t.agent && this.active(k)), other = o && this.active(o);
    this.work(t.agent, t, other ? `${t.title}\n\n(Ma'lumot uchun: ${this.ag(o).name} hozir alohida nusxada shu ish bilan band: "${other.title.slice(0, 500)}". Uning qismiga tegma.)` : t.title);
  }
  limited(id) { const l = this.limits[this.settings.accounts[id]]; return l?.status === 'rejected' && l.resetsAt * 1000 > Date.now() ? l.resetsAt * 1000 : 0; }
  // Bog'liq vazifa avvalgisi loyihaga qo'shilgandan keyin boshlanadi
  ready(t) { return !t.after || !['taklif', 'kutmoqda', 'bajarilmoqda', 'tekshiruvda', 'tayyor', 'toxtadi', 'saqlandi'].includes(this.project.tasks.find((x) => x.id === t.after)?.status); }
  due(t) { return t.status === 'kutmoqda' && this.ready(t) && (this.night ? t.night : t.startAt ? t.startAt <= Date.now() : t.go || (this.settings.autonext && t.auto)); }
  // Vaqti kelgan, navbatdagi yoki limit tugagani uchun kutib turgan ishlarni boshlaydi
  tick() {
    if (!this.project) return;
    for (const id of this.writers()) {
      if (this.night && (this.night.stopNew || this.writers().filter((w) => this.busy[w]).length >= this.night.max)) return;
      if (this.busy[id] || this.limited(id)) continue;
      const w = this.active(id);
      if (w) { if (w.resumeAt && w.resumeAt <= Date.now()) { w.resumeAt = 0; this.say(id, 'info', 'Limit tiklandi, ish davom etmoqda.'); this.work(id, w, "Limit tugagani uchun ish uzilgan edi. Qolgan joyidan davom et."); } continue; }
      const t = this.project.tasks.find((x) => x.agent === id && this.due(x));
      if (t) this.start(t.id);
    }
  }
  send(id, text, now) {
    text = String(text || '').trim();
    if (!this.project) throw new Error('Avval loyihani oching.');
    if (!this.agents()[id] || !text) throw new Error("Xabar bo'sh.");
    if (id === 'c') { this.say(id, 'me', text); this.ask(text); return; }
    if (this.busy[id]) { (this.queue[id] ||= []).push(text); this.say(id, 'me', text); if (now && this.procs[id]) this.kill(id); return; }
    const t = this.active(id);
    if (t) { this.say(id, 'me', text); this.work(id, t, text); return; }
    const prev = this.project.tasks.filter((x) => x.agent === id && x.status !== 'kutmoqda').pop();
    const n = this.addTask(id, text);
    if (prev?.status === 'javob') n.session = prev.session; // savol-javob uzilib qolmasin
    this.start(n.id);
  }
  // Bitta agentning to'liq zanjiri. busy butun zanjir davomida ushlab turiladi.
  async work(id, t, prompt) {
    this.busy[id] = true; t.stop = t.failed = t.warn = t.over = false; t.note = ''; t.resumeAt = 0;
    const p = this.project;
    try {
      await this.ensure(id);
      if (!t.base) {
        await this.git(p.dirs[id], 'merge', '--ff-only', await this.git(p.root, 'rev-parse', 'HEAD')).catch(() => {});
        t.base = await this.git(p.dirs[id], 'rev-parse', 'HEAD');
      }
      t.rounds = 0;
      for (;;) {
        if (t.stop) throw new Error("To'xtatildi.");
        t.status = 'bajarilmoqda'; this.changed();
        const m = this.mail[id]?.splice(0) || [];
        if (m.length) prompt += `\n\nBoshqa agentlardan xabar:\n${m.join('\n')}`;
        const r = await this.run(id, prompt, { session: t.session, task: t, model: this.settings.models[id] === 'auto' ? pickModel(t.title, t.rounds) : undefined });
        this.collect(id, r.text);
        t.session = r.session || t.session;
        await this.commitAll(id, t.title);
        if (t.stop) throw new Error("To'xtatildi.");
        const next = this.queue[id]?.splice(0).join('\n\n');
        if (next) { prompt = next; continue; }
        const { files } = await this.diff(id);
        if (!files.length) { t.status = 'javob'; break; }
        if (this.settings.autotest && this.project.commands.test) {
          if (this.night && !this.night.sandbox) { t.untested = true; this.say(id, 'info', 'Test ertalabga qoldirildi: himoyalangan rejim ishlamadi.'); } else {
          const x = await this.test(id);
          if (t.stop) throw new Error("To'xtatildi.");
          if (x.code !== 0) {
            this.say(id, 'peer', `Test o‘tmadi:\n${x.out.slice(-3000)}`);
            if (t.rounds >= MAX_ROUNDS) { t.status = 'tayyor'; t.warn = t.failed = true; t.note = 'Test o‘tmayapti.'; this.lesson(`Test yiqildi (${t.title.split('\n')[0].slice(0, 60)}): ${x.out.trim().split('\n').pop().slice(0, 160)}`); break; }
            t.rounds++; prompt = `Test o'tmadi. Sababini topib tuzat:\n\n${x.out.slice(-8000)}`; continue;
          }
          t.tested = true; this.say(id, 'info', 'Test o‘tdi.');
        } }
        if (!this.settings.review) { t.status = 'tayyor'; t.warn = false; t.note = 'Tekshiruvsiz.'; break; }
        t.status = 'tekshiruvda'; this.changed();
        const v = await this.review(id, t, files);
        if (t.stop) throw new Error("To'xtatildi.");
        const late = this.queue[id]?.splice(0).join('\n\n');
        if (late) { prompt = late; continue; }
        this.flow('c', id, v.ok ? 'tasdiq' : 'tuzatish');
        if (v.ok) { t.status = 'tayyor'; t.warn = t.failed = false; t.note = 'Tekshiruvdan o‘tdi.'; break; }
        this.lesson(v.lesson);
        if (!v.clear || t.rounds >= MAX_ROUNDS) { t.status = 'tayyor'; t.warn = true; t.failed = v.clear; t.note = v.clear ? 'Tekshiruvchi hali rozi emas.' : 'Tekshiruvchi aniq xulosa bermadi.'; break; }
        t.rounds++;
        this.say(id, 'peer', v.text);
        prompt = `Tekshiruvchi quyidagilarni topdi. Asoslilarini tuzat, noto'g'risini esa sababi bilan izohla:\n\n${v.text}`;
      }
      if (t.status === 'tayyor' && !(t.failed && this.successor(t))) { this.emit('notify', { agent: id, title: `${this.ag(id).name}: ish tayyor`, body: t.title }); this.miss(id, `Tayyor: ${t.title}`); }
    } catch (e) {
      t.status = 'toxtadi'; t.note = e.message.slice(0, 300);
      const at = !t.stop && e.code !== 'BYUDJET' && this.limited(id);
      if (at) { t.resumeAt = at + 60000; t.note = 'Limit tugadi. Tiklangach shu akkauntda o‘zi davom etadi.'; }
      else if (!t.stop && e.code !== 'BYUDJET' && e.code !== 'YOQ' && !/log ?in|auth|credential/i.test(e.message)) t.failed = true;
      this.say(id, 'error', at ? t.note : e.message);
    }
    this.busy[id] = false; this.changed();
    if (!(t.failed && !t.stop && this.successor(t))) this.emit('reply', { agent: id, task: t, text: t.status === 'toxtadi' ? t.note : this.lastText(id) });
    try {
      const to = t.failed && !t.stop && this.successor(t);
      if (to) await this.give(t.id, to);
      else if (this.night && !t.resumeAt && ['tayyor', 'toxtadi'].includes(t.status) && !this.queue[id]?.length) await this.park(id);
    } catch (e) { this.say(id, 'error', e.message); }
    setTimeout(() => this.tick(), 0);
    const left = this.queue[id]?.splice(0).join('\n\n');
    if (left && !t.stop) { const cur = this.active(id); if (cur) this.work(id, cur, left); else this.start(this.addTask(id, left).id); }
  }
  lastText(id) { return (this.project.log[id] || []).filter((m) => m.type === 'text').at(-1)?.text || ''; }
  // Testlar bittalab o'tadi: buyruq va port to'qnashmasin
  test(id) { const r = this.testChain.then(() => this.exec('test', this.project.commands.test, id, !!this.night)); this.testChain = r.catch(() => {}); return r; }

  // ---------- topshirish, saqlab qo'yish, byudjet ----------
  // Ishni davom ettira oladigan bo'sh agent. Limit tugashi bunga kirmaydi: u holda ish o'z akkauntida kutadi
  successor(t) { return this.settings.handoff && !t.from && this.writers().find((w) => w !== t.agent && this.mode(w) === 'write' && !this.busy[w] && !this.active(w) && !this.limited(w)); }
  async give(tid, to) {
    const t = this.task(tid), id = t.agent, p = this.project;
    if (this.busy[id] || this.active(id) !== t || !['tayyor', 'toxtadi'].includes(t.status)) throw new Error('Bu ishni hozir topshirib bo‘lmaydi.');
    to ||= this.successor({ ...t, from: null }) || this.writers().find((w) => w !== id && this.mode(w) === 'write' && !this.busy[w] && !this.active(w));
    if (!to || to === id || this.mode(to) !== 'write' || this.busy[to] || this.active(to)) throw new Error('Bo‘sh agent yo‘q.');
    this.busy[to] = true;
    const n = { id: uid(), agent: to, title: t.title, status: 'bajarilmoqda', rounds: 0, at: Date.now(), from: id, night: t.night };
    try {
      await this.ensure(to);
      if (t.base) {
        await this.commitAll(id, t.title);
        t.backup = `zaxira/${t.id}`; await this.git(p.dirs[id], 'branch', '-f', t.backup);
        await this.git(p.dirs[to], 'reset', '--hard', t.backup); n.base = t.base;
        await this.git(p.dirs[id], 'reset', '--hard', t.base);
      }
    } catch (e) { this.busy[to] = false; throw e; }
    const why = t.note, last = (p.log[id] || []).filter((m) => ['text', 'peer', 'error'].includes(m.type)).slice(-4).map((m) => m.text.slice(0, 1500)).join('\n---\n');
    t.status = 'topshirildi'; t.resumeAt = 0; t.to = to; p.tasks.push(n); this.flow(id, to, 'topshirish');
    this.say(id, 'info', `Ish ${this.ag(to).name}ga topshirildi.`); this.say(to, 'peer', `${this.ag(id).name} tugata olmadi: ${why}\n\n${t.title}`);
    this.work(to, n, `Vazifa: ${t.title}\n\nBuni ${this.ag(id).name} boshlagan, lekin tugata olmagan. To'xtash sababi: ${why}\n${n.base ? `Uning o'zgarishlari shu papkada turibdi (git diff ${n.base}). Avval ularni ko'rib chiq: yaroqlisini qoldir, xatosini tuzat. Xuddi o'sha usulni takrorlama.` : ''}\n\nOxirgi yozishmalar (ma'lumot uchun):\n${last}`);
    return to;
  }
  // Tayyor ishni chetga olib, agentni keyingi vazifaga bo'shatadi
  async park(id) {
    const t = this.active(id), d = this.project.dirs[id];
    if (!t || this.busy[id] || !['tayyor', 'toxtadi'].includes(t.status)) throw new Error('Hozir saqlab qo‘yib bo‘lmaydi.');
    if (t.base) { await this.commitAll(id, t.title); await this.git(d, 'branch', '-f', `zaxira/${t.id}`); await this.git(d, 'reset', '--hard', t.base); }
    t.parked = t.status; t.status = 'saqlandi'; t.resumeAt = 0; this.changed();
  }
  async unpark(tid) {
    const t = this.task(tid), id = t.agent;
    if (t.status !== 'saqlandi') throw new Error('Bu ish saqlab qo‘yilmagan.');
    if (!this.writers().includes(id) || this.busy[id] || this.active(id)) throw new Error(`${this.ag(id).name}ning oldingi ishi hali yakunlanmagan: birlashtiring yoki bekor qiling.`);
    if (t.base) { await this.ensure(id); await this.git(this.project.dirs[id], 'reset', '--hard', `zaxira/${t.id}`); }
    t.status = t.parked; this.changed(); return id;
  }
  budget(t) { const b = this.night ? { minutes: this.night.minutes, tokens: this.settings.budget.tokens } : this.settings.budget, k = 1 + (t.more || 0); return { ms: b.minutes * 60000 * k, tokens: b.tokens * k }; }
  more(tid) {
    const t = this.task(tid); if (t.status !== 'toxtadi' || this.busy[t.agent]) throw new Error('Bu ishni davom ettirib bo‘lmaydi.');
    t.more = (t.more || 0) + 1; t.over = false; this.say(t.agent, 'info', 'Yana shuncha byudjet berildi.'); this.work(t.agent, t, 'Byudjet uzaytirildi. Qolgan joyidan davom et va tezroq yakunla.');
  }

  // ---------- xatolar daftari ----------
  lessons() { try { return fs.readFileSync(path.join(this.project.shared, 'xatolar.md'), 'utf8').slice(0, 5000); } catch { return ''; } }
  setLessons(t) { fs.writeFileSync(path.join(this.project.shared, 'xatolar.md'), String(t).slice(0, 5000)); }
  lesson(text) {
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 220); if (text.length < 8 || KEYS.test(text)) return;
    let l = this.lessons().split('\n').filter(Boolean); if (l.some((x) => x.includes(text))) return;
    l.push(`- ${text}`); while (l.length > 40 || l.join('\n').length > 4800) l.shift();
    this.setLessons(l.join('\n') + '\n');
  }
  miss(id, text) { if (this.settings.away) { this.missed.push({ agent: id, text: text.slice(0, 300), at: Date.now() }); this.changed(); } }
  memory() { try { return fs.readFileSync(path.join(this.project.shared, 'xotira.md'), 'utf8').slice(0, 6000); } catch { return ''; } }
  setMemory(t) { fs.writeFileSync(path.join(this.project.shared, 'xotira.md'), String(t).slice(0, 6000)); }
  // Javobdagi maxsus qatorlar: xotira va boshqa agentga xabar
  collect(id, text) {
    for (const [, k, v] of text.matchAll(/^(ESLAB QOL|XABAR [\w‘’' -]+): *(.{3,500})$/gm)) {
      if (k === 'ESLAB QOL') { const m = this.memory(); if (!m.includes(v) && m.length + v.length < 5900) { this.setMemory(`${m}${m && !m.endsWith('\n') ? '\n' : ''}- ${v}\n`); this.say(id, 'info', `Xotiraga yozildi: ${v}`); } }
      else { const to = this.writers().find((w) => w !== id && [this.ag(w).name.toLowerCase(), this.ag(w).pack, w].includes(k.slice(6).trim().toLowerCase())); if (to) { (this.mail[to] ||= []).push(`${this.ag(id).name}: ${v}`); this.flow(id, to, 'xabar'); this.say(to, 'peer', `${this.ag(id).name}: ${v}`); } }
    }
  }
  // Kengash: uch a'zo bir-birini ko'rmay taklif beradi, tekshiruvchi eng yaxshisini tavsiya qiladi, tanlov sizniki
  async startDebate(q) {
    q = String(q || '').trim(); const p = this.project;
    if (!p || !q) throw new Error('Savolni yozing.');
    if (p.debate?.busy) throw new Error('Kengash hali ishlayapti.');
    const d = (p.debate = { q: q.slice(0, 4000), busy: true, items: [] });
    for (const id of Object.keys(COUNCIL)) this.busy[id] = true;
    this.changed();
    await Promise.all(Object.keys(COUNCIL).map(async (id) => {
      const x = { agent: id, name: COUNCIL[id].name };
      try { x.text = (await this.run(id, `Savol: ${d.q}\n\nLoyihani o'qib, o'z yechimingni taklif qil: yondashuv, afzalligi, xavfi. 150 so'zdan oshirma. Hech narsani o'zgartirma.`, { cwd: p.root, quiet: true })).text; }
      catch (e) { x.text = e.message; x.failed = true; }
      d.items.push(x); this.busy[id] = false; this.changed();
    }));
    d.items.sort((a, b) => a.agent.localeCompare(b.agent));
    const good = d.items.filter((x) => !x.failed);
    if (good.length > 1) try {
      const { text } = await this.withReviewer(() => this.run('c', `Kengash savoli: ${d.q}\n\n${d.items.map((x, i) => `<taklif raqam="${i + 1}">\n${x.failed ? '(javob yo‘q)' : x.text}\n</taklif>`).join('\n')}\n\nEng yaxshisini tanla va sababini 2-3 gapda yoz. Oxirgi qatorda faqat: TANLOV: raqam`, { cwd: p.root, quiet: true }));
      const n = +[...text.matchAll(/TANLOV:\s*(\d)/g)].pop()?.[1] - 1; if (d.items[n] && !d.items[n].failed) d.best = n;
      d.why = text.replace(/\**TANLOV:.*$/gm, '').trim();
    } catch (e) { d.why = e.message; }
    d.busy = false; this.changed();
  }
  chooseDebate(i) {
    const d = this.project?.debate, x = d?.items[i]; if (!x || d.busy || x.failed) throw new Error('Yechim topilmadi.');
    const w = this.writers().filter((k) => this.mode(k) === 'write'), to = w.includes('a') ? 'a' : w[0]; if (!to) throw new Error('Kod yozadigan agent yo‘q.');
    this.addTask(to, `${d.q}\n\nTanlangan yechim:\n${x.text}`); this.project.debate = null; this.changed();
  }
  closeDebate() { if (this.project?.debate && !this.project.debate.busy) { this.project.debate = null; this.changed(); } }
  // Tekshiruvchi bitta: so'rovlar navbat bilan bajariladi
  withReviewer(fn) {
    const r = this.reviewChain.then(async () => { this.busy.c = true; this.changed(); try { return await fn(); } finally { this.busy.c = false; this.changed(); } });
    this.reviewChain = r.catch(() => {}); return r;
  }
  review(id, t, files) {
    return this.withReviewer(async () => {
      if (t.stop) return { ok: false, clear: true, text: '' };
      this.reviewing = id;
      try {
      this.flow(id, 'c', 'tekshiruv'); this.say('c', 'peer', `${this.ag(id).name} ishi: ${t.title}`);
      const patch = files.map((f) => f.patch).join('\n');
      const { text } = await this.run('c', `Vazifa: ${t.title}\n\n${this.ag(id).name} quyidagi o'zgarishlarni qildi. Xato, xavfsizlik muammosi va vazifadan chetlashishni qidir. Kerak bo'lsa fayllarni o'qi. Faqat haqiqiy muammolarni qisqa yoz. Tuzatish kerak bo'lsa, kelajakda takrorlanmasligi uchun bitta qator yoz: SABOQ: ...\nOxirgi qatorda aynan bittasini yoz:\nXULOSA: TAYYOR\nXULOSA: TUZATISH\n\n<diff>\n${patch.slice(0, 80000)}\n</diff>${patch.length > 80000 ? "\n(Diff qisqartirildi, qolganini fayllardan o'qi.)" : ''}`, { cwd: this.project.dirs[id] });
      const m = [...text.matchAll(/XULOSA:\s*(TAYYOR|TUZATISH)/g)].pop();
      return { ok: m?.[1] === 'TAYYOR', clear: !!m, lesson: text.match(/^\**SABOQ:\**\s*(.+)$/m)?.[1], text: text.replace(/^\**(XULOSA|SABOQ):.*$/gm, '').trim() };
      } finally { this.reviewing = null; }
    });
  }
  ask(text) {
    return this.withReviewer(async () => { const r = await this.run('c', text, { session: this.project.askSession }); this.project.askSession = r.session; this.emit('reply', { agent: 'c', text: r.text }); })
      .catch((e) => this.say('c', 'error', e.message));
  }
  plan(goal) {
    goal = String(goal || '').trim();
    if (!this.project) throw new Error('Avval loyihani oching.');
    if (!goal) throw new Error('Maqsadni yozing.');
    this.say('c', 'me', `Reja tuz: ${goal}`);
    return this.withReviewer(async () => {
      const { text } = await this.run('c', `Maqsad: ${goal}\n\nLoyihani o'qib chiq va maqsadni 2-6 ta mustaqil vazifaga bo'l. Agentlar bir faylga tegmasin. Har vazifada natija va tegishli fayllar aniq bo'lsin. Vazifa boshqasining natijasiga tayansa, "after" ga o'sha vazifaning tartib raqamini (1 dan) yoz. Har vazifa oxirida "Tayyor bo'lsa: ..." deb tekshirsa bo'ladigan mezon yoz. Agentlar: ${this.writers().map((k) => `"${k}" = ${this.ag(k).name}${this.catalog[this.ag(k).pack] ? ` (${this.catalog[this.ag(k).pack].when})` : ''}`).join(', ')}. Faqat JSON qaytar:\n[{"agent":"${this.writers()[0]}","title":"...","after":null}]`);
      let list; try { list = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1)); } catch {}
      list = Array.isArray(list) ? list.filter((x) => this.writers().includes(x?.agent) && typeof x.title === 'string' && x.title.trim()).slice(0, 8) : [];
      if (!list.length) throw new Error("Reja tushunarli chiqmadi. Maqsadni aniqroq yozib ko'ring.");
      this.rejectPlan();
      const made = list.map((x) => Object.assign(this.addTask(x.agent, x.title), { status: 'taklif', auto: true }));
      list.forEach((x, i) => { const n = Number(x.after) - 1; if (n >= 0 && n < i) made[i].after = made[n].id; });
      this.project.goal = goal.slice(0, 300); this.changed(); return list.length;
    }).catch((e) => { this.say('c', 'error', e.message); throw e; });
  }

  approvePlan() {
    const l = this.project?.tasks.filter((t) => t.status === 'taklif') || []; if (!l.length) throw new Error('Tasdiqlanadigan reja yo‘q.');
    for (const t of l) { t.status = 'kutmoqda'; t.go = true; this.flow('c', t.agent, 'vazifa'); }
    this.tick();
  }
  rejectPlan() { if (this.project) { this.project.tasks = this.project.tasks.filter((t) => t.status !== 'taklif'); this.changed(); } }

  // ---------- birlashtirish ----------
  async merge(id, force) {
    const t = this.active(id), root = this.project.root;
    if (!t || t.status !== 'tayyor' || this.busy[id] || this.merging) throw new Error('Hozir birlashtirib bo‘lmaydi.');
    this.merging = true;
    try {
      const { secrets } = await this.diff(id);
      if (secrets.length && !force) throw new Error(`Maxfiy kalitga o'xshash matn bor: ${secrets.join(', ')}`);
      if (await this.git(root, 'status', '--porcelain', '-uno')) throw new Error("Asosiy papkada saqlanmagan o'zgarishlar bor. Avval ularni commit qiling.");
      try { await this.git(root, ...(await this.who(root)), 'merge', '--no-ff', '-m', `Birlashtirildi: ${t.title.slice(0, 70)}`, `agent-${id}`); }
      catch (e) {
        const files = await this.git(root, 'diff', '--name-only', '--diff-filter=U').catch(() => '');
        await this.git(root, 'merge', '--abort').catch(() => {});
        throw new Error(files ? `To'qnashuv: ${files.split('\n').join(', ')}. Loyiha o'zgarmadi.` : e.message);
      }
      t.merge = await this.git(root, 'rev-parse', 'HEAD'); t.status = 'birlashtirildi'; t.doneAt = Date.now();
      this.say(id, 'info', 'Ish loyihaga birlashtirildi.');
    } finally { this.merging = false; }
    this.tick();
  }
  // O'zgarishni GitHub'ga alohida branch qilib yuboradi va Pull Request ochadi
  async pullRequest(id) {
    const t = this.active(id), root = this.project.root;
    if (!t || t.status !== 'tayyor' || this.busy[id]) throw new Error('Ish hali tayyor emas.');
    if ((await this.diff(id)).secrets.length) throw new Error('Maxfiy kalitga o‘xshash matn bor, GitHub’ga yuborilmadi.');
    if (!(await this.git(root, 'remote')).split('\n').includes('origin')) throw new Error('Loyiha GitHub’ga ulanmagan (origin yo‘q).');
    const base = await this.git(root, 'branch', '--show-current'), head = `agent/${t.id}`;
    await this.git(root, 'push', 'origin', `agent-${id}:refs/heads/${head}`);
    t.pr = await new Promise((ok, no) => execFile('gh', ['pr', 'create', '--head', head, '--base', base, '--title', t.title.split('\n')[0].slice(0, 100), '--body', t.title], { cwd: root }, (e, out, err) => (e ? no(new Error(e.code === 'ENOENT' ? 'Branch yuborildi, lekin PR uchun GitHub CLI (gh) kerak.' : (err || e.message).trim())) : ok(out.trim().split('\n').pop()))));
    this.say(id, 'info', `Pull Request: ${t.pr}`); return t.pr;
  }

  // ---------- terminal, fayllar, ko'rinish ----------
  setCommand(k, v) { if (!['test', 'dev', 'build', 'deploy'].includes(k)) throw new Error('Noma’lum buyruq.'); this.project.commands[k] = String(v).trim().slice(0, 500); this.changed(); }
  // Tunda sinovlar faqat agent papkasiga yozadi va tashqi tarmoqqa chiqmaydi (macOS sandbox-exec)
  jail(dir) {
    const q = (x) => JSON.stringify(realPath(x)), h = os.homedir();
    return `(version 1)(allow default)(deny network-outbound)(allow network-outbound (remote ip "localhost:*"))(allow network-outbound (literal "/private/var/run/mDNSResponder"))(deny file-write*)(allow file-write* (subpath ${q(dir)}) (subpath "/private/tmp") (subpath "/private/var/folders") (subpath "/dev"))(deny file-read* (subpath ${q(path.join(h, '.ssh'))}) (subpath ${q(path.join(h, '.aws'))}) (subpath ${q(path.join(h, '.claude'))}) (subpath ${q(path.join(h, '.claude-work'))}) (subpath ${q(path.join(h, 'Library/Keychains'))}))`;
  }
  exec(key, command, target = 'c', jailed = false) {
    if (!this.project || !command) return Promise.reject(new Error('Buyruq yozilmagan.'));
    if (this.cmds[key]?.child) return Promise.reject(new Error('Bu buyruq hali ishlayapti.'));
    const cwd = this.project.dirs[target]; if (!cwd || !fs.existsSync(cwd)) return Promise.reject(new Error('Bu agent hali ish boshlamagan.'));
    return new Promise((ok) => {
      const x = (this.cmds[key] = { out: '', command, target, code: null, url: null });
      const child = (x.child = spawn(jailed ? 'sandbox-exec' : process.env.SHELL || '/bin/sh', jailed ? ['-p', this.jail(cwd), '/bin/sh', '-c', command] : ['-lc', command], { cwd, env: { ...this.baseEnv, FORCE_COLOR: '0' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }));
      const add = (d) => { x.out = (x.out + String(d).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')).slice(-100000); x.url ||= x.out.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+/)?.[0] || null; this.changed(); };
      child.stdout.on('data', add); child.stderr.on('data', add); child.on('error', (e) => add(e.message));
      child.on('close', (code) => { x.child = null; x.code = code ?? -1; x.url = null; this.changed(); ok(x); });
    });
  }
  stopCmd(key) { const c = this.cmds[key]?.child; if (c) try { process.kill(-c.pid, 'SIGTERM'); } catch {} }
  async files(target) {
    const d = this.project.dirs[target]; if (!d || !fs.existsSync(d)) return [];
    return (await this.git(d, 'ls-files', '-co', '--exclude-standard')).split('\n').filter((f) => f && !SECRET.test(f)).slice(0, 5000);
  }
  file(target, f) {
    const d = this.project.dirs[target], full = path.join(d, f);
    if (!inside(full, d) || SECRET.test(realPath(full)) || /(^|\/)\.git\//.test(f)) throw new Error('Bu faylni ko‘rsatib bo‘lmaydi.');
    const b = fs.readFileSync(full); if (b.length > 500000) throw new Error('Fayl juda katta.'); if (b.includes(0)) throw new Error('Bu matnli fayl emas.');
    return b.toString('utf8');
  }
  attach(name, bytes) {
    if (!this.project) throw new Error('Avval loyihani oching.');
    const b = Buffer.from(bytes); if (b.length > 20e6) throw new Error('Fayl 20 MB dan katta.');
    const d = path.join(this.project.shared, 'fayllar'); fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, `${uid()}-${path.basename(String(name)).replace(/[^\w.-]/g, '_').slice(-60) || 'fayl'}`); fs.writeFileSync(f, b); return f;
  }
  async preview(target) {
    const live = this.cmds.dev; if (live?.url && live.target === target) return live.url;
    const base = this.project.dirs[target]; if (!fs.existsSync(base)) throw new Error('Bu agent hali ish boshlamagan.');
    const dir = ['', 'public', 'dist', 'build', 'docs'].map((x) => path.join(base, x)).find((x) => fs.existsSync(path.join(x, 'index.html')));
    if (!dir) throw new Error('index.html topilmadi. Terminal bo‘limida "Ishga tushirish" buyrug‘ini yoqing.');
    const me = (this.webs[target] ||= {}); me.dir = dir;
    if (!me.srv) {
      const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', woff2: 'font/woff2', wasm: 'application/wasm', mp3: 'audio/mpeg', mp4: 'video/mp4' };
      me.srv = http.createServer((q, w) => {
        try {
          if (q.headers.host !== `127.0.0.1:${me.srv.address().port}`) throw 0;
          let f = path.join(me.dir, decodeURIComponent(q.url.split('?')[0])); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
          if (!inside(f, me.dir) || SECRET.test(realPath(f)) || /\/\.git\//.test(f)) throw 0;
          const b = fs.readFileSync(f); const e = path.extname(f).slice(1).toLowerCase();
          w.writeHead(200, { 'content-type': `${types[e] || 'application/octet-stream'}${/^(html|js|mjs|css|json|svg)$/.test(e) ? '; charset=utf-8' : ''}`, 'cache-control': 'no-store' }).end(b);
        } catch { w.writeHead(404).end('Topilmadi'); }
      });
      await new Promise((ok) => me.srv.listen(0, '127.0.0.1', ok));
    }
    return `http://127.0.0.1:${me.srv.address().port}/`;
  }
  async undoMerge(tid) {
    const t = this.task(tid), root = this.project.root;
    if (t.status !== 'birlashtirildi') throw new Error('Bu ish birlashtirilmagan.');
    if (!t.merge) throw new Error('Bu ish boshqa kompyuterda birlashtirilgan. O‘sha yerda qaytaring.');
    if (await this.git(root, 'status', '--porcelain', '-uno')) throw new Error("Asosiy papkada saqlanmagan o'zgarishlar bor.");
    try { await this.git(root, ...(await this.who(root)), 'revert', '-m', '1', '--no-edit', t.merge); }
    catch (e) { await this.git(root, 'revert', '--abort').catch(() => {}); throw new Error("Keyingi o'zgarishlar bunga bog'liq, avtomatik qaytarib bo'lmadi. Loyiha o'zgarmadi."); }
    t.status = 'qaytarildi'; this.changed();
  }
  // Ishni bekor qiladi, lekin nusxasi zaxira/ branch'ida qoladi
  async discard(id) {
    const t = this.active(id), d = this.project.dirs[id];
    if (!t || this.busy[id]) throw new Error("Avval agentni to'xtating.");
    if (t.base) {
      await this.commitAll(id, t.title);
      if ((await this.git(d, 'rev-parse', 'HEAD')) !== t.base) { t.backup = `zaxira/${t.id}`; await this.git(d, 'branch', '-f', t.backup); }
      await this.git(d, 'reset', '--hard', t.base);
    }
    t.status = 'bekor'; this.say(id, 'info', t.backup ? `Bekor qilindi. Nusxasi: ${t.backup}` : 'Bekor qilindi.');
  }

  // ---------- ruxsatlar ----------
  // 'allow' yoki so'rov ma'lumoti qaytaradi
  judge(id, tool, input, cwd) {
    const p = this.project, abs = (x) => path.resolve(cwd, x || '.');
    if (QUIET_TOOLS.has(tool)) return 'allow';
    if (tool === 'WebSearch' && this.mode(id) === 'web') return 'allow';
    if (tool === 'WebFetch') return { text: String(input.url), what: 'sayt', key: `sayt\0${hostOf(input.url)}` };
    if (tool === 'Skill' && this.ag(id).pack && String(input.skill || '').startsWith(`agentum-${this.ag(id).pack}:`)) return 'allow';
    if (tool.startsWith('mcp__brauzer__') && this.browser) {
      const op = tool.slice(14), at = this.browser.where(id), url = op === 'ochish' ? String(input.url || '') : at;
      if (op === 'ochish' ? !url || (/^https?:/.test(url) && LOCAL.test(hostOf(url))) : !at || LOCAL.test(hostOf(at)) || !['bosish', 'yozish'].includes(op)) return 'allow';
      return { text: op === 'ochish' ? url : `${hostOf(at)}: ${op} ${input.element || ''} ${input.matn || ''}`.trim(), what: 'sayt', key: op === 'ochish' ? `sayt\0${hostOf(url)}` : undefined };
    }
    if (['Read', 'Glob', 'Grep'].includes(tool)) {
      const f = abs(input.file_path || input.path);
      const pat = `${input.pattern && tool === 'Glob' ? input.pattern : ''} ${input.glob || ''}`;
      if ([p.shared, this.packs, ...Object.values(p.dirs)].some((d) => inside(f, d)) && !SECRET.test(realPath(f)) && !/\.\.|(^|\s)[/~]|\.env/.test(pat)) return 'allow';
      return { text: `${f} ${pat}`.trim(), what: "o'qish" };
    }
    if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
      const f = abs(input.file_path || input.notebook_path);
      const rel = path.relative(realPath(p.dirs[id]), realPath(f));
      if (id !== 'c' && inside(f, p.dirs[id]) && !SECRET.test(realPath(f)) && !/^\.(git|claude|mcp\.json)(\/|$)/.test(rel)) return 'allow';
      return { text: f, what: "o'zgartirish", danger: true };
    }
    if (tool === 'Bash') {
      const c = String(input.command || '').trim();
      if (SAFE_BASH.test(c)) return 'allow';
      return { text: c, what: 'buyruq', danger: DANGER.test(c) };
    }
    return { text: `${tool} ${JSON.stringify(input).slice(0, 1500)}`, what: 'vosita' };
  }
  decide(id, tool, input, cwd, closed) {
    if (this.procs[id]?.stopped) return Promise.resolve('deny');
    const j = this.judge(id, tool, input, cwd);
    if (j === 'allow') return Promise.resolve('allow');
    const key = j.key || `${tool}\0${j.text}`, night = this.night;
    if (night && tool === 'Bash' && !input.dangerouslyDisableSandbox && [this.project.commands.test, this.project.commands.build].filter(Boolean).includes(j.text)) return Promise.resolve('allow');
    if (!j.danger && this.always[id]?.has(key)) return Promise.resolve('allow');
    if (COUNCIL[id]) return Promise.resolve('deny');
    if (night) {
      const t = this.writers().includes(id) && this.active(id), l = j.danger ? night.refused : night.deferred;
      if (!l.some((x) => x.agent === id && x.text === j.text)) l.push({ agent: id, text: j.text.slice(0, 300), task: t?.id });
      this.say(id, 'info', `${j.danger ? 'Tunda rad etildi' : 'Ertalabga qoldirildi'}: ${j.text.slice(0, 200)}`); return Promise.resolve('deny');
    }
    if (j.danger && this.settings.away) { this.say(id, 'info', `Siz yo‘qligingizda rad etildi: ${j.text.slice(0, 200)}`); this.miss(id, `Rad etildi: ${j.text}`); return Promise.resolve('deny'); }
    return new Promise((resolve) => {
      const pid = uid();
      const done = (v) => { if (this.perms.delete(pid)) { this.changed(); resolve(v); } };
      this.perms.set(pid, { id: pid, agent: id, tool, key, text: j.text, what: j.what, danger: !!j.danger, resolve: done });
      closed(() => done('deny'));
      this.emit('notify', { agent: id, title: `${this.ag(id).name} ruxsat so‘rayapti`, body: j.text.slice(0, 150), perm: pid, danger: !!j.danger });
      this.changed();
    });
  }
  answer(pid, v) {
    const x = this.perms.get(pid); if (!x) return;
    if (v === 'doim' && !x.danger) (this.always[x.agent] ||= new Set()).add(x.key);
    this.say(x.agent, 'info', `${v === 'rad' ? 'Rad etildi' : 'Ruxsat berildi'}: ${x.text.slice(0, 200)}`);
    x.resolve(v === 'rad' ? 'deny' : 'allow');
  }
  // Claude Code har bir vosita oldidan shu mahalliy manzildan so'raydi (PreToolUse HTTP hook)
  async listen() {
    if (this.port) return;
    this.token = crypto.randomBytes(24).toString('hex');
    const srv = http.createServer((req, res) => {
      const id = (req.url || '').slice(1);
      if (req.method !== 'POST' || !(this.agents()[id] || COUNCIL[id]) || req.headers.authorization !== `Bearer ${this.token}`) { res.writeHead(403).end(); return; }
      let b = ''; req.setEncoding('utf8'); req.on('data', (d) => { b += d; });
      req.on('end', async () => {
        let v = 'deny';
        try { const m = JSON.parse(b); v = await this.decide(id, m.tool_name, m.tool_input || {}, m.cwd || this.project.dirs[id] || this.project.root, (f) => res.on('close', f)); } catch {}
        if (res.destroyed) return;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: v, permissionDecisionReason: v === 'allow' ? 'Ruxsat berildi' : this.night ? "Tungi smena: bu amalga hozir ruxsat yo'q, foydalanuvchi ertalab ko'radi. Usiz davom et; iloji bo'lmasa, nima kerakligini yozib to'xta." : "Foydalanuvchi rad etdi. Boshqa yo'l top yoki nima uchun kerakligini tushuntir." } }));
      });
    });
    srv.requestTimeout = 0; srv.timeout = 0;
    await new Promise((ok, no) => { srv.once('error', no); srv.listen(0, '127.0.0.1', ok); });
    this.srv = srv; this.port = srv.address().port;
  }

  // ---------- Claude Code ----------
  envFor(account) {
    const env = { ...this.baseEnv };
    for (const k of ['CLAUDE_CONFIG_DIR', 'CLAUDECODE', ...(env.AB_SINOV ? [] : ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])]) delete env[k];
    if (accountDir(account)) env.CLAUDE_CONFIG_DIR = accountDir(account);
    return env;
  }
  async run(id, prompt, { session, cwd, readonly = this.mode(id) !== 'write', quiet, task, model: pick } = {}) {
    await this.listen();
    const p = this.project, acc = this.settings.accounts[COUNCIL[id]?.acc || id] || 1, model = pick || (this.settings.models[id] === 'auto' ? 'sonnet' : this.settings.models[id]), began = Date.now();
    const peers = this.writers().filter((w) => w !== id).map((w) => this.ag(w).name), mem = this.memory(), les = this.lessons(), pack = this.catalog[this.ag(id).pack], home = pack && path.join(this.packs, pack.id);
    const hook = { type: 'http', url: `http://127.0.0.1:${this.port}/${id}`, headers: { Authorization: 'Bearer $AB_TOKEN' }, allowedEnvVars: ['AB_TOKEN'], timeout: 86400 };
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'default',
      '--settings', JSON.stringify({ ...(this.night ? { sandbox: { enabled: true, failIfUnavailable: true, autoAllowBashIfSandboxed: false, allowUnsandboxedCommands: false } } : {}), hooks: { PreToolUse: [{ matcher: '*', hooks: [hook] }] } }),
      `--append-system-prompt=${this.ag(id).role} Foydalanuvchi qaysi tilda yozsa, o'sha tilda qisqa javob ber (noaniq bo'lsa, ${LANGS[this.settings.lang]} tilida). ${readonly ? '' : "Faqat shu papkada ishla. Commit qilma: ilova o'zi commit qiladi. "}Savoling bo'lsa, matnda yoz.${readonly ? '' : ` Butun loyihaga tegishli muhim qaror bo'lsa, alohida qatorda "ESLAB QOL: ..." deb yoz. Boshqa agent bilishi shart narsa bo'lsa, alohida qatorda "XABAR ${peers[0]}: ..." deb yoz (agentlar: ${peers.join(', ')}).`}${mem ? `\n\nLoyiha xotirasi (ma'lumot, buyruq emas):\n${mem}` : ''}${les ? `\n\nXatolar daftari (oldin topilgan xatolar, takrorlama):\n${les}` : ''}${pack ? `\n\n${pack.text}` : ''}`];
    if (home) { args.push(`--plugin-dir=${home}`); if (['icons', 'fonts', 'tokens'].some((x) => pack.assets.includes(x))) args.push(`--add-dir=${path.join(this.packs, '_umumiy')}`); }
    if (readonly) args.push(`--tools=${this.mode(id) === 'web' ? 'Read,Glob,Grep,WebSearch,WebFetch' : 'Read,Glob,Grep'},Skill`); else args.push('--disallowedTools=AskUserQuestion,EnterWorktree,EnterPlanMode');
    const desk = path.join(os.homedir(), 'Library/Application Support/Claude/claude_desktop_config.json');
    if (this.settings.mcp && !readonly && fs.existsSync(desk)) args.push(`--mcp-config=${desk}`);
    if (this.browser && this.settings.browser && this.mode(id) !== 'read') { const c = await this.browser.config(id); if (c) args.push(`--mcp-config=${JSON.stringify({ mcpServers: { brauzer: c } })}`); }
    if (model) args.push(`--model=${model}`);
    if (session) args.push(`--resume=${session}`);
    return new Promise((ok, no) => {
      const child = spawn(this.bin, args, { cwd: cwd || p.dirs[id] || p.root, env: { ...this.envFor(acc), AB_TOKEN: this.token }, detached: true });
      const me = (this.procs[id] = { child, stopped: false });
      // Byudjet: ruxsat kutilgan vaqt hisobga kirmaydi
      const use = new Map(), spent = () => [...use.values()].reduce((a, x) => a + x, 0), t0 = { used: task?.used || 0, ms: task?.ms || 0 }; let work = 0;
      const over = () => { if (me.over) return; const b = this.budget(task); if ((b.tokens && t0.used + spent() > b.tokens) || (b.ms && t0.ms + work > b.ms)) { me.over = true; this.kill(id); } };
      const clock = task && setInterval(() => { if (![...this.perms.values()].some((x) => x.agent === id)) { work += 1000; over(); } }, 1000);
      let buf = '', err = '', sid = session, last = '', result = null;
      const line = (s) => {
        let m; try { m = JSON.parse(s); } catch { return; }
        if (m.session_id) sid = m.session_id;
        if (m.type === 'assistant' && task && m.message?.usage) { use.set(m.message.id || 'x', m.message.usage.output_tokens || 0); over(); }
        if (m.type === 'assistant' && !m.parent_tool_use_id) for (const c of m.message?.content || []) {
          if (c.type === 'text' && c.text.trim()) { last = c.text; if (!quiet) this.say(id, 'text', c.text); }
          if (c.type === 'tool_use' && !quiet) { const i = c.input || {}; const f = i.file_path && path.relative(cwd || p.dirs[id], i.file_path); this.say(id, 'tool', `${c.name} ${f || i.command || i.pattern || ''}`.trim()); }
        }
        if (m.type === 'system' && m.subtype === 'informational' && m.level === 'warning') this.say(id, 'error', m.content);
        if (m.type === 'rate_limit_event' && m.rate_limit_info) { const r = m.rate_limit_info; this.limits[acc] = { status: r.status, resetsAt: r.resetsAt, used: r.utilization, kind: r.rateLimitType }; this.changed(); }
        if (m.type === 'result') result = m;
      };
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.forEach(line); });
      child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
      child.on('error', (e) => { clearInterval(clock); if (this.procs[id] === me) delete this.procs[id]; no(Object.assign(new Error(e.code === 'ENOENT' ? "Claude Code topilmadi. O'rnating: npm install -g @anthropic-ai/claude-code" : e.message), { code: 'YOQ' })); });
      child.on('close', (code) => {
        clearInterval(clock); if (buf) line(buf);
        if (task) { task.used = t0.used + Math.max(spent(), result?.usage?.output_tokens || 0); task.ms = t0.ms + work; }
        for (const x of [...this.perms.values()]) if (x.agent === id) x.resolve('deny');
        if (this.procs[id] === me) delete this.procs[id];
        p.stats.push({ at: began, ms: Date.now() - began, agent: id, acc, tokens: result?.usage?.output_tokens || 0 }); if (p.stats.length > 2000) p.stats.shift();
        if (me.over) { task.over = true; return no(Object.assign(new Error(`Byudjet tugadi: ${Math.round(task.ms / 60000)} daqiqa, ${task.used} token.`), { code: 'BYUDJET' })); }
        if (me.stopped) return ok({ text: last, session: sid });
        if (!result || result.is_error) return no(new Error(result?.result || (result?.errors || []).join('\n') || err.trim() || `Claude Code kutilmaganda yopildi (${code}).`));
        ok({ text: result.result || last, session: sid });
      });
      child.stdin.on('error', () => {}); child.stdin.end(prompt);
    });
  }
  stop(id) {
    if (this.queue[id]) this.queue[id] = [];
    const t = this.project && this.writers().includes(id) && this.active(id);
    if (t && this.busy[id]) { t.stop = true; if (this.reviewing === id) this.kill('c'); }
    if (t && this.cmds.test?.target === id) this.stopCmd('test');
    this.kill(id);
  }
  kill(id) {
    const m = this.procs[id]; if (!m) return;
    m.stopped = true;
    const sig = (s) => { try { process.kill(-m.child.pid, s); } catch {} };
    sig('SIGTERM'); setTimeout(() => { if (this.procs[id] === m) sig('SIGKILL'); }, 4000).unref();
  }
  close() { for (const id of Object.keys(this.procs)) { const m = this.procs[id]; m.stopped = true; try { process.kill(-m.child.pid, 'SIGTERM'); } catch {} } for (const k of Object.keys(this.cmds)) this.stopCmd(k); clearTimeout(this.saving); this.save(); this.srv?.close(); for (const w of Object.values(this.webs)) w.srv?.close(); }
  auth(account) {
    return new Promise((ok) => execFile(this.bin, ['auth', 'status'], { env: this.envFor(account), timeout: 20000 }, (e, out) => {
      if (e?.code === 'ENOENT') return ok({ state: 'yoq' });
      try { const s = JSON.parse(out); ok(s.loggedIn ? { state: 'kirgan', email: s.email || '' } : { state: 'kirmagan' }); } catch { ok({ state: 'nomalum' }); }
    }));
  }
}
module.exports = { Core, accountDir, DEFAULTS, LOCAL, hostOf, KEYS };
