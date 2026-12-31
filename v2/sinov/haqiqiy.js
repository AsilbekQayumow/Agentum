// Haqiqiy Claude Code dasturi, lekin javoblar mahalliy soxta serverdan: bayroqlar, ruxsat so'rovi va javob shakli tekshiriladi
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), A = require('assert'), { execSync, execFileSync } = require('child_process'), { Engine } = require('../engine');
let n = 0; const seen = [];
const srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
  if (!q.url.startsWith('/v1/messages')) { r.writeHead(404, { 'content-type': 'application/json' }); return r.end('{"type":"error","error":{"type":"not_found_error","message":"x"}}'); }
  if (q.url.includes('count')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"input_tokens":1}'); }
  const m = JSON.parse(b), so = (m.tools || []).find((t) => t.name === 'StructuredOutput'), k = so && Object.keys(so.input_schema.properties)[0], all = JSON.stringify(m.messages), last = JSON.stringify(m.messages.at(-1).content), use = (name, input) => ({ type: 'tool_use', name, input }), dir = m.messages.concat({ content: m.system }).map((x) => JSON.stringify(x)).join('').match(/working directory: ([^\\"\n]+)/i)?.[1];
  let c = { type: 'text', text: 'ok' }; seen.push(k); if (process.env.V) console.log(k, last.slice(-700));
  if (k === 'kind') c = use('StructuredOutput', { kind: 'small', title: 'Haqiqiy sinov', answer: '', assumptions: ['x'], tasks: [{ title: 'Yoz', role: 'developer', needs: [], done: ['a.txt bor'], detail: 'a.txt yoz', why: 'kerak' }] });
  else if (k === 'summary') { const w = (all.match(/"name":"(Write|Bash)"/g) || []).length; c = w === 0 ? use('Write', { file_path: path.join(dir, 'a.txt'), content: 'salom\n' }) : w === 1 ? use('Bash', { command: 'git push origin main', description: 'x' }) : (seen.rad = /user said no/i.test(last) || seen.rad, use('StructuredOutput', { summary: 'yozdim', why: 'qulay', considered: [], remember: [] })); }
  else if (k === 'checks') c = use('StructuredOutput', { checks: [{ n: 1, ok: 'yes', note: 'ko‘rdim' }], problems: [], lesson: '' });
  if (all.includes('"name":"StructuredOutput"')) c = { type: 'text', text: 'done' };
  r.writeHead(200, { 'content-type': 'text/event-stream' }); const e = (t, d) => r.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`);
  e('message_start', { message: { id: `m${++n}`, type: 'message', role: 'assistant', model: m.model, content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  if (c.type === 'text') { e('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); e('content_block_delta', { index: 0, delta: { type: 'text_delta', text: c.text } }); } else { e('content_block_start', { index: 0, content_block: { type: 'tool_use', id: `toolu_${n}`, name: c.name, input: {} } }); e('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(c.input) } }); }
  e('content_block_stop', { index: 0 }); e('message_delta', { delta: { stop_reason: c.type === 'text' ? 'end_turn' : 'tool_use' }, usage: { output_tokens: 1 } }); e('message_stop', {}); r.end();
}); });
srv.listen(0, '127.0.0.1', async () => {
  const T = fs.realpathSync(fs.mkdtempSync(`${os.tmpdir()}/h-`)), P = `${T}/loyiha`; fs.mkdirSync(P); fs.mkdirSync(`${T}/uy`);
  const env = { PATH: process.env.PATH, HOME: `${T}/uy`, AB_SINOV: '1', ANTHROPIC_BASE_URL: `http://127.0.0.1:${srv.address().port}`, ANTHROPIC_API_KEY: 'sinov', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', LANG: 'C.UTF-8' };
  execSync('git init -qb main && git config user.email t@t && git config user.name t && echo a>x && git add -A && git commit -qm x', { cwd: P, env });
  console.log(execFileSync('claude', ['--version'], { env, encoding: 'utf8' }).trim());
  const E = new Engine({ home: `${T}/holat`, work: `${T}/ish`, packs: path.resolve(__dirname, '../../agentlar'), env, every: 200 }); await E.start(); const { project } = await E.addProject(P), id = await E.add(project.id, 'sinov'), g = E.goal(id); let asked = false;
  for (let i = 0; i < 900 && g.status !== 'ready'; i++) { if (g.ask?.kind === 'perm') { asked = g.ask.level; E.permit(g.ask.id, 'deny'); } else if (g.ask) { console.log('SAVOL', g.ask); break; } await new Promise((r) => setTimeout(r, 100)); }
  try { A.equal(g.status, 'ready'); A.equal(asked, 'red'); A.equal(g.title, 'Haqiqiy sinov'); A.equal(fs.readFileSync(`${T}/ish/${id}/yig/a.txt`, 'utf8'), 'salom\n'); A(!fs.existsSync(`${P}/a.txt`)); A(seen.rad, 'rad javobi agentga yetdi'); await E.accept(id); A(fs.existsSync(`${P}/a.txt`)); console.log('HAQIQIY CLAUDE CODE BILAN O‘TDI', seen.join(' ')); } catch (e) { console.log('XATO', e.message, seen, JSON.stringify(E.log(id), null, 1).slice(0, 3000)); process.exitCode = 1; }
  E.close(); srv.close(); setTimeout(() => process.exit(), 300);
});
