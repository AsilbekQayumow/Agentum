// Agent maydonga shu MCP server orqali yozadi: node maydon-mcp.js <maydon.json> <agent> [ish]
const { Field } = require('./maydon');
const [, , file, me, job] = process.argv; if (!file || !me) { console.error('usage: maydon-mcp.js <file> <agent> [job]'); process.exit(2); }
const F = new Field(file), S = { type: 'string' }, t = (description, props, req, run) => ({ description, inputSchema: { type: 'object', properties: props, required: req, additionalProperties: false }, run });
const T = {
  field_read: t('Read the part of the shared field that concerns you: words, promises, questions, facts.', {}, [], () => F.brief(me, job) || 'Nothing here yet.'),
  field_term: t('Fix the meaning of a word so every agent uses it the same way.', { word: S, means: S }, ['word', 'means'], (a) => F.term(me, a.word, a.means)),
  field_fact: t('Record a fact others need. Give its source: a file, a command or a link.', { text: S, source: S }, ['text', 'source'], (a) => F.fact(me, a.text, a.source)),
  field_promise: t('Promise other agents something they can rely on, such as an API shape. Give real sample data and say what is still undecided.', { to: { type: 'array', items: S, minItems: 1 }, text: S, sample: S, open: S }, ['to', 'text', 'sample'], (a) => F.promise(me, { ...a, job })),
  field_echo: t('Before relying on a promise, say in your own words what you understood and what you will do.', { id: S, text: S }, ['id', 'text'], (a) => F.echo(me, a.id, a.text)),
  field_confirm: t('Check how another agent understood your promise. If wrong, say what they misread.', { id: S, who: S, ok: { type: 'boolean' }, why: S }, ['id', 'who', 'ok'], (a) => F.confirm(me, a.id, a.who, a.ok, a.why)),
  field_change: t('Change your own promise. Only the agents who rely on it are told.', { id: S, text: S, sample: S, open: S }, ['id'], (a) => F.change(me, a.id, a)),
  field_proof: t('Set the command that proves a promise. Agentum runs it, not you.', { id: S, command: S }, ['id', 'command'], (a) => F.setProof(me, a.id, a.command)),
  field_ask: t('Ask one exact question instead of guessing. "to" is an agent, or "lead".', { to: S, text: S }, ['to', 'text'], (a) => F.ask(me, a.to, a.text, job)),
  field_answer: t('Answer a question addressed to you.', { id: S, text: S }, ['id', 'text'], (a) => F.answer(me, a.id, a.text)),
  field_sos: t('Hand your job back after two failed tries. Say what you tried and why it failed.', { tried: S, why: S }, ['tried', 'why'], (a) => F.sos(me, job, a.tried, a.why)),
};
const send = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
function take(line) {
  let m; try { m = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  if (m.id === undefined) return; const { id, method, params: p = {} } = m;
  if (method === 'initialize') return send({ id, result: { protocolVersion: p.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'maydon', version: '1.0.0' } } });
  if (method === 'ping') return send({ id, result: {} });
  if (method === 'tools/list') return send({ id, result: { tools: Object.entries(T).map(([name, { run, ...x }]) => ({ name, ...x })) } });
  if (method === 'tools/call') { const x = Object.hasOwn(T, p.name) && T[p.name]; if (!x) return send({ id, error: { code: -32602, message: `Unknown tool ${p.name}` } }); let text, isError = false; try { const r = x.run(p.arguments || {}); text = typeof r === 'string' ? r : JSON.stringify(r); } catch (e) { text = e.message; isError = true; } return send({ id, result: { content: [{ type: 'text', text }], isError } }); }
  send({ id, error: { code: -32601, message: 'Method not found' } });
}
let buf = ''; process.stdin.setEncoding('utf8').on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) take(l); } });
