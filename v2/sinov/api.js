// Boshqa API: haqiqiy Claude Code -> ko'prik -> soxta OpenAI xizmati. Kalit agentga yetib bormasligi ham tekshiriladi
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), A = require('assert'), { execSync } = require('child_process');
const { Engine } = require('../engine'), { Apis, toOpenAI, fromOpenAI } = require('../api');
const KEY = 'sk-sinov-haqiqiy-kalit', nap = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0, ids = 0; const ok = (s) => console.log(`${++n}. ${s}`);
const seen = { kinds: [], auth: new Set(), models: new Set(), env: '', sig: false };
const srv = http.createServer((q, w) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
  const send = (code, o) => w.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(o)); seen.auth.add(q.headers.authorization);
  if (q.headers.authorization !== `Bearer ${KEY}`) return send(401, { error: { message: 'Incorrect API key provided' } });
  if (q.url === '/v1/models') return send(200, { data: [{ id: 'sinov-model' }, { id: 'text-embedding-x' }] });
  const m = JSON.parse(b), msgs = m.messages, all = JSON.stringify(msgs), last = msgs.at(-1); seen.models.add(m.model);
  let calls = []; const use = (name, input) => calls.push({ id: `call_${++ids}_${Math.random().toString(36).slice(2)}`, type: 'function', extra_content: { google: { thought_signature: 'imzo' } }, function: { name, arguments: JSON.stringify(input) } });
  const so = (m.tools || []).find((t) => t.function.name === 'StructuredOutput'), k = so && Object.keys(so.function.parameters.properties)[0]; seen.kinds.push(k || (m.tools?.[0]?.function.name));
  for (const x of msgs) if (x.role === 'assistant' && x.tool_calls?.some((c) => c.extra_content?.google?.thought_signature === 'imzo')) seen.sig = true;
  const dir = all.match(/working directory: ([^\\"\n]+)/i)?.[1], done = (name) => msgs.filter((x) => x.role === 'assistant').flatMap((x) => x.tool_calls || []).filter((c) => c.function.name === name).length;
  if (m.tools?.[0]?.function.name === 'ready') use('ready', { ok: true });
  else if (done('StructuredOutput')) {}
  else if (k === 'kind') use('StructuredOutput', { kind: 'small', title: 'API sinovi', answer: '', assumptions: [], tasks: [{ title: 'Yoz', role: 'developer', needs: [], done: ['a.txt bor'], detail: 'a.txt yoz', why: 'kerak' }] });
  else if (k === 'summary') { if (!done('Write')) use('Write', { file_path: path.join(dir, 'a.txt'), content: 'salom\n' }); else if (done('Bash') === 0) use('Bash', { command: 'env > muhit.txt', description: 'x' }); else if (done('Bash') === 1) use('Bash', { command: 'git push origin main', description: 'x' }); else { seen.red = /user said no/i.test(all) || seen.red; use('StructuredOutput', { summary: 'yozdim', why: 'qulay', considered: [], remember: [] }); } }
  else if (k === 'checks') use('StructuredOutput', { checks: [{ n: 1, ok: 'yes', note: 'ko‘rdim' }], problems: [], lesson: '' });
  send(200, { choices: [{ message: { role: 'assistant', content: calls.length ? null : 'done', ...(calls.length ? { tool_calls: calls } : {}) }, finish_reason: calls.length ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
}); });
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/v1`;
  const t = toOpenAI({ system: [{ type: 'text', text: 'S' }], max_tokens: 5, messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: [{ type: 'tool_use', id: 'x', name: 'Read', input: { f: 1 } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: [{ type: 'text', text: 'r' }], is_error: true }, { type: 'text', text: 'davom' }] }], tools: [{ name: 'Read', input_schema: { type: 'object', additionalProperties: false, properties: { format: { type: 'string' } } } }, { type: 'web_search_20250305', name: 'web_search' }] }, { base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'm' });
  A.deepEqual(t.out.messages.map((x) => x.role), ['system', 'user', 'assistant', 'tool', 'user']); A.equal(t.out.messages[3].content, 'Error: r'); A.equal(t.out.messages[2].tool_calls[0].extra_content.google.thought_signature, 'skip_thought_signature_validator'); A.equal(t.out.tools.length, 1); A(!('additionalProperties' in t.out.tools[0].function.parameters)); A(t.out.tools[0].function.parameters.properties.format); A.equal(t.out.max_tokens, 5); ok('so‘rov OpenAI shakliga to‘g‘ri o‘tadi');
  A.equal(fromOpenAI({ choices: [{ message: { content: 'x' }, finish_reason: 'length' }] }, { model: 'm' }).stop_reason, 'max_tokens'); ok('javob qaytadi');
  let disk = null; const apis = new Apis({ store: { get: () => disk, set: (v) => { disk = v; } } });
  await A.rejects(apis.save({ name: 'X', base: 'http://example.com/v1', key: 'k', model: 'm' }), /https/); await A.rejects(apis.save({ name: 'X', base, key: 'notogri', model: 'm' }), /Incorrect API key/); A.equal(apis.all.length, 0); ok('xato manzil va xato kalit saqlanmaydi');
  A.deepEqual(await apis.models({ base, key: KEY }), ['sinov-model']);
  const id = await apis.save({ name: 'Sinov API', base, key: KEY, model: 'sinov-model' }); A(!JSON.stringify(apis.list()).includes(KEY)); A.throws(() => apis.draft({ id, base: 'https://boshqa.example/v1' }), /key/); ok('saqlandi; kalit ro‘yxatda yo‘q, boshqa manzilga yuborilmaydi');
  const T = fs.realpathSync(fs.mkdtempSync(`${os.tmpdir()}/api-`)), P = `${T}/loyiha`; fs.mkdirSync(P); fs.mkdirSync(`${T}/uy`); const env = { PATH: process.env.PATH, HOME: `${T}/uy`, LANG: 'C.UTF-8' };
  execSync('git init -qb main && git config user.email t@t && git config user.name t && echo a>x && git add -A && git commit -qm x', { cwd: P, env });
  const E = new Engine({ home: `${T}/home`, work: `${T}/ish`, packs: path.resolve(__dirname, '../../agentlar'), bin: process.env.AB_BIN || 'claude', env, every: 300, apis }); await E.start(); const { project: p } = await E.addProject(P);
  E.useApi(id, true); A(E.view().roles.every((r) => r.api === id && [1, 2].includes(r.account))); ok('barcha agentlar API’ga o‘tdi');
  const g = await E.add(p.id, 'a.txt yoz'), st = () => E.goal(g); let asked = '';
  for (let i = 0; i < 1200 && st().status !== 'ready'; i++) { const a = st().ask; if (a?.kind === 'perm') { if (a.level === 'red') asked = a.level; E.permit(a.id, a.level === 'red' ? 'deny' : 'once', { sure: true }); } else if (a) throw Error(a.text); await nap(100); }
  if (st().status !== 'ready') { console.log(seen.kinds, E.log(g).slice(-12)); throw Error('tugamadi'); }
  const d = `${T}/ish/${g}/yig`; A.equal(fs.readFileSync(`${d}/a.txt`, 'utf8'), 'salom\n'); ok('haqiqiy Claude Code API orqali rejaladi, yozdi, tekshirdi');
  A.equal(asked, 'red'); A(seen.red); ok('xavfli buyruq baribir so‘radi va rad etildi');
  const vars = fs.readFileSync(`${d}/muhit.txt`, 'utf8'); A(!vars.includes(KEY)); A(vars.includes('ANTHROPIC_BASE_URL=http://127.0.0.1:')); ok('agent muhitida haqiqiy kalit yo‘q');
  A(seen.sig); A.deepEqual([...seen.models], ['sinov-model']); ok('imzo qaytarildi, model to‘g‘ri');
  E.setSettings({ accounts: { developer: 1 } }); A.equal(E.acc('developer'), 1); A.equal(E.acc('architect'), `api:${id}`); E.setSettings({ accounts: { developer: `api:${id}` } }); A.equal(E.acc('developer'), `api:${id}`); E.useApi(id, false); A.equal(E.acc('architect'), 1); apis.remove(id); A.equal(disk, null); ok('rolni qaytarish va o‘chirish');
  E.close(); srv.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
