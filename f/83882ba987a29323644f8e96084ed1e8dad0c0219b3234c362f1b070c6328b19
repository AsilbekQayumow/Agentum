// Boshqa AI API'lari. Agent baribir Claude Code ichida yuradi (ruxsatlar va himoya o'zgarmaydi), uning so'rovlari esa
// shu kompyuterdagi ko'prik orqali tanlangan xizmatga boradi. Haqiqiy kalit faqat shu yerda: agent mahalliy tokenni ko'radi xolos.
const http = require('http');
const crypto = require('crypto');
const { Readable } = require('stream');

const PRESETS = [
  { id: 'openai', name: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1' },
  { id: 'gemini', name: 'Google Gemini', kind: 'openai', base: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'openrouter', name: 'OpenRouter', kind: 'openai', base: 'https://openrouter.ai/api/v1' },
  { id: 'deepseek', name: 'DeepSeek', kind: 'openai', base: 'https://api.deepseek.com/v1' },
  { id: 'anthropic', name: 'Anthropic API', kind: 'anthropic', base: 'https://api.anthropic.com' },
  { id: 'ollama', name: 'Ollama', kind: 'openai', base: 'http://127.0.0.1:11434/v1', free: true },
  { id: 'other', name: 'Other (OpenAI compatible)', kind: 'openai', base: '' },
];
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const cut = (s, n) => String(s || '').slice(0, n);

// ---------- Anthropic -> OpenAI ----------
const textOf = (c) => (typeof c === 'string' ? c : (c || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'));
const image = (b) => ({ type: 'image_url', image_url: { url: b.source?.type === 'url' ? b.source.url : `data:${b.source?.media_type};base64,${b.source?.data}` } });
const toolName = (n) => (n.length <= 64 ? n : `${n.slice(0, 55)}_${crypto.createHash('sha1').update(n).digest('hex').slice(0, 8)}`);
// Gemini JSON Schema'ning ba'zi kalitlarini qabul qilmaydi
function schema(s) { if (Array.isArray(s)) return s.map(schema); if (!s || typeof s !== 'object') return s; return Object.fromEntries(Object.entries(s).filter(([k]) => !['$schema', 'additionalProperties', 'propertyNames', 'exclusiveMinimum', 'exclusiveMaximum', 'format'].includes(k)).map(([k, v]) => [k, k === 'properties' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, schema(x)])) : schema(v)])); }

// memo: xizmat qaytargan va keyingi so'rovda aynan qaytarilishi shart bo'lgan narsalar (Gemini imzosi, DeepSeek mulohazasi)
function toOpenAI(body, api, memo = new Map()) {
  const gemini = host(api.base) === 'generativelanguage.googleapis.com', messages = [];
  const sys = textOf(body.system); if (sys) messages.push({ role: 'system', content: sys });
  for (const m of body.messages || []) {
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content || [];
    if (m.role === 'system') { messages.push({ role: 'system', content: textOf(blocks) }); continue; }
    if (m.role === 'assistant') {
      const text = textOf(blocks), calls = blocks.filter((b) => b.type === 'tool_use').map((b, i) => { const x = memo.get(b.id)?.extra || (gemini && i === 0 ? { google: { thought_signature: 'skip_thought_signature_validator' } } : null); return { id: b.id, type: 'function', function: { name: toolName(b.name), arguments: JSON.stringify(b.input || {}) }, ...(x ? { extra_content: x } : {}) }; });
      const think = calls.length ? memo.get(calls[0].id)?.think : null;
      if (text || calls.length) messages.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}), ...(think ? { reasoning_content: think } : {}) });
      continue;
    }
    const parts = [], pics = [];
    for (const b of blocks) {
      if (b.type === 'tool_result') { const c = typeof b.content === 'string' ? [{ type: 'text', text: b.content }] : b.content || []; messages.push({ role: 'tool', tool_call_id: b.tool_use_id, content: `${b.is_error ? 'Error: ' : ''}${textOf(c)}` }); pics.push(...c.filter((x) => x.type === 'image').map(image)); }
      else if (b.type === 'text') parts.push({ type: 'text', text: b.text });
      else if (b.type === 'image') parts.push(image(b));
    }
    parts.push(...pics); if (parts.length) messages.push({ role: 'user', content: parts.every((p) => p.type === 'text') ? parts.map((p) => p.text).join('\n') : parts });
  }
  const names = new Map(), tools = (body.tools || []).filter((t) => t.input_schema).map((t) => { names.set(toolName(t.name), t.name); return { type: 'function', function: { name: toolName(t.name), description: cut(t.description, 8000), parameters: gemini ? schema(t.input_schema) : t.input_schema } }; });
  const out = { model: api.model, messages }, max = body.max_tokens;
  if (max) out[host(api.base) === 'api.openai.com' ? 'max_completion_tokens' : 'max_tokens'] = max;
  if (tools.length) { out.tools = tools; const c = body.tool_choice; if (c?.type === 'tool') out.tool_choice = { type: 'function', function: { name: toolName(c.name) } }; else if (c?.type === 'any') out.tool_choice = 'required'; }
  return { out, names };
}

// ---------- OpenAI -> Anthropic ----------
function fromOpenAI(j, api, names = new Map(), memo = new Map()) {
  const ch = j.choices?.[0]; if (!ch?.message) throw Object.assign(new Error(j.error?.message || 'The service sent no answer.'), { status: 502 });
  const m = ch.message, content = [], text = typeof m.content === 'string' ? m.content : textOf(m.content);
  if (text) content.push({ type: 'text', text });
  for (const [i, c] of (m.tool_calls || []).entries()) {
    const id = c.id || `call_${crypto.randomBytes(12).toString('hex')}`; let input = {}; try { input = JSON.parse(c.function?.arguments || '{}'); } catch {}
    const think = i === 0 ? m.reasoning_content : null; if (c.extra_content || think) memo.set(id, { extra: c.extra_content, think }); if (memo.size > 2000) memo.delete(memo.keys().next().value);
    content.push({ type: 'tool_use', id, name: names.get(c.function?.name) || c.function?.name, input });
  }
  if (!content.length) content.push({ type: 'text', text: '' });
  const u = j.usage || {};
  return { id: `msg_${crypto.randomBytes(12).toString('hex')}`, type: 'message', role: 'assistant', model: api.model, content, stop_reason: content.some((b) => b.type === 'tool_use') ? 'tool_use' : ch.finish_reason === 'length' ? 'max_tokens' : 'end_turn', stop_sequence: null, usage: { input_tokens: u.prompt_tokens || 0, output_tokens: u.completion_tokens || 0 } };
}
function events(m) {
  const l = [['message_start', { message: { ...m, content: [], stop_reason: null, usage: { input_tokens: m.usage.input_tokens, output_tokens: 0 } } }]];
  m.content.forEach((b, index) => {
    const tool = b.type === 'tool_use';
    l.push(['content_block_start', { index, content_block: tool ? { type: 'tool_use', id: b.id, name: b.name, input: {} } : { type: 'text', text: '' } }], ['content_block_delta', { index, delta: tool ? { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } : { type: 'text_delta', text: b.text } }], ['content_block_stop', { index }]);
  });
  l.push(['message_delta', { delta: { stop_reason: m.stop_reason, stop_sequence: null }, usage: { output_tokens: m.usage.output_tokens } }], ['message_stop', {}]);
  return l;
}
const sse = (w, [type, data]) => w.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
const KIND = { 400: 'invalid_request_error', 401: 'authentication_error', 403: 'permission_error', 404: 'not_found_error', 429: 'rate_limit_error', 529: 'overloaded_error' };

class Apis {
  // store: {get(), set(v)} — kalitlar Mac kalitlar zanjiri bilan shifrlangan faylda
  constructor({ store }) { this.store = store; this.all = store.get() || []; this.token = crypto.randomBytes(24).toString('hex'); this.memo = new Map(); }
  get(id) { return this.all.find((a) => a.id === id); }
  list() { return this.all.map(({ key, ...a }) => ({ ...a, hasKey: !!key })); }
  // Yangi ma'lumot tekshiriladi. Manzil o'zgarsa eski kalit yangi manzilga yuborilmaydi
  draft(v = {}) {
    const old = v.id ? this.get(v.id) : null, base = String(v.base || old?.base || '').trim().replace(/\/+$/, ''), h = host(base);
    if (!h) throw new Error('Write the address of the service.'); if (!base.startsWith('https://') && !(base.startsWith('http://') && LOCAL.test(h))) throw new Error('The address must start with https://');
    const kind = ['openai', 'anthropic'].includes(v.kind) ? v.kind : old?.kind || 'openai', key = String(v.key || '').trim() || (old && old.base === base ? old.key : '');
    if (!key && !LOCAL.test(h)) throw new Error('Paste the API key.');
    return { id: old?.id || crypto.randomBytes(4).toString('hex'), name: cut(String(v.name || old?.name || h).trim(), 40) || h, kind, base, key, model: cut(String(v.model || old?.model || '').trim(), 120) };
  }
  headers(a) { return a.kind === 'anthropic' ? { 'content-type': 'application/json', 'anthropic-version': '2023-06-01', ...(a.key ? { 'x-api-key': a.key, ...(host(a.base) === 'api.anthropic.com' ? {} : { authorization: `Bearer ${a.key}` }) } : {}) } : { 'content-type': 'application/json', ...(a.key ? { authorization: `Bearer ${a.key}` } : {}) }; }
  url(a, p) { return `${a.base}${a.kind === 'anthropic' ? '/v1' : ''}${p}`; }
  async call(a, p, body, headers = {}) {
    let r; try { r = await fetch(this.url(a, p), { method: body ? 'POST' : 'GET', headers: { ...headers, ...this.headers(a) }, body: body && JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(body ? 600000 : 30000) }); } catch { throw Object.assign(new Error(`${a.name} could not be reached.`), { status: 529 }); }
    return r;
  }
  async fail(r, a) { const t = await r.text().catch(() => ''); let m = t; try { const j = JSON.parse(t); m = (Array.isArray(j) ? j[0] : j).error?.message || (Array.isArray(j) ? j[0] : j).message || t; } catch {} return Object.assign(new Error(cut(m, 500) || `${a.name}: ${r.status}`), { status: r.status }); }
  async models(v) {
    const a = this.draft(v), r = await this.call(a, '/models'); if (!r.ok) throw await this.fail(r, a);
    const j = await r.json(); return (j.data || j.models || []).map((x) => String(x.id || x.name || '').replace(/^models\//, '')).filter((x) => x && !/embed|tts|whisper|dall-e|moderation|transcribe|imagen|veo|audio|realtime|image/i.test(x)).sort().slice(0, 400);
  }
  // OpenAI shaklidagi so'rov: xizmat qabul qilmagan cheklovni moslab qayta yuboradi
  async chat(a, out) {
    let r = await this.call(a, '/chat/completions', out);
    for (let i = 0; i < 2 && r.status === 400; i++) {
      const e = await this.fail(r, a), k = out.max_completion_tokens ? 'max_completion_tokens' : 'max_tokens';
      if (!/max_(completion_)?tokens/i.test(e.message) || !out[k]) throw e;
      const n = out[k]; delete out[k]; if (/unsupported|not supported|instead/i.test(e.message)) out[k === 'max_tokens' ? 'max_completion_tokens' : 'max_tokens'] = n; else if (n > 8192) out[k] = 8192;
      r = await this.call(a, '/chat/completions', out);
    }
    if (!r.ok) throw await this.fail(r, a); return r.json();
  }
  // Model agent bo'la oladimi: kalit ishlashi va asbob chaqira olishi kerak
  async test(a) {
    if (!a.model) throw new Error('Choose a model.');
    const body = { max_tokens: 2000, messages: [{ role: 'user', content: 'Call the ready tool with ok set to true.' }], tools: [{ name: 'ready', description: 'Report that you are ready', input_schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] } }] };
    let m;
    if (a.kind === 'anthropic') { const r = await this.call(a, '/messages', { ...body, model: a.model }); if (!r.ok) throw await this.fail(r, a); m = await r.json(); }
    else { const t = toOpenAI(body, a); m = fromOpenAI(await this.chat(a, t.out), a, t.names); }
    if (!m.content?.some((b) => b.type === 'tool_use')) throw new Error('This model answered but cannot use tools, so it cannot work as an agent. Choose another model.');
  }
  async save(v) { const a = this.draft(v); await this.test(a); const all = [...this.all.filter((x) => x.id !== a.id), a]; this.store.set(all); this.all = all; return a.id; }
  remove(id) { this.all = this.all.filter((a) => a.id !== id); this.store.set(this.all.length ? this.all : null); }

  // ---------- ko'prik ----------
  async listen() {
    this.srv = http.createServer((q, w) => {
      const u = new URL(q.url, 'http://x'), [, id, ...rest] = u.pathname.split('/'), p = `/${rest.join('/')}`, a = this.get(id);
      const send = (code, o) => { if (!w.headersSent) w.writeHead(code, { 'content-type': 'application/json' }); w.end(JSON.stringify(o)); }, oops = (code, m) => send(code, { type: 'error', error: { type: KIND[code] || 'api_error', message: m } });
      if (q.headers.authorization !== `Bearer ${this.token}` && q.headers['x-api-key'] !== this.token) return oops(403, 'Forbidden');
      if (!a) return oops(404, 'This API was removed.');
      if (q.method !== 'POST' || !['/v1/messages', '/v1/messages/count_tokens'].includes(p)) return oops(404, 'Not found');
      const chunks = []; let n = 0; q.on('data', (d) => { n += d.length; if (n > 4e7) return q.destroy(); chunks.push(d); });
      q.on('end', () => this.forward(a, p.slice(3), JSON.parse(Buffer.concat(chunks)), q, w, u.search).catch((e) => {
        if (w.destroyed) return; const m = /context.{0,20}(length|window)|too (long|many tokens)|maximum.{0,30}tokens.{0,30}context/i.test(e.message) ? `prompt is too long: ${e.message}` : e.message;
        if (w.headersSent) { sse(w, ['error', { error: { type: KIND[e.status] || 'api_error', message: m } }]); return w.end(); } oops(e.status >= 400 ? e.status : 502, m);
      }));
    });
    this.srv.requestTimeout = 0; this.srv.timeout = 0;
    await new Promise((ok, no) => { this.srv.once('error', no); this.srv.listen(0, '127.0.0.1', ok); }); this.port = this.srv.address().port;
  }
  async forward(a, p, body, q, w, search) {
    if (a.kind === 'anthropic') {
      const beta = q.headers['anthropic-beta'], r = await this.call(a, `${p}${search}`, { ...body, model: a.model }, beta ? { 'anthropic-beta': beta } : {});
      w.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/json', ...(r.headers.get('retry-after') ? { 'retry-after': r.headers.get('retry-after') } : {}) });
      return void (r.body ? Readable.fromWeb(r.body).on('error', () => w.destroy()).pipe(w) : w.end());
    }
    if (p !== '/messages') return void w.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ input_tokens: Math.ceil(JSON.stringify(body).length / 3.5) }));
    const { out, names } = toOpenAI(body, a, this.memo);
    // Javob uzoq kelsa, Claude Code aloqani uzmasin: oqim ochilib, ping yuborib turiladi
    let beat; const early = body.stream && setTimeout(() => { w.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); sse(w, ['ping', {}]); beat = setInterval(() => sse(w, ['ping', {}]), 5000); }, 8000);
    try {
      const m = fromOpenAI(await this.chat(a, out), a, names, this.memo);
      clearTimeout(early); clearInterval(beat); if (w.destroyed) return;
      if (!body.stream) return void w.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(m));
      if (!w.headersSent) w.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); events(m).forEach((e) => sse(w, e)); w.end();
    } finally { clearTimeout(early); clearInterval(beat); }
  }
  close() { this.srv?.close(); this.srv?.closeAllConnections?.(); }

  // Claude Code shu muhit bilan ishga tushadi: kalit o'rniga mahalliy token
  env(id) { const a = this.get(id), m = a.model; return { ANTHROPIC_BASE_URL: `http://127.0.0.1:${this.port}/${a.id}`, ANTHROPIC_AUTH_TOKEN: this.token, ANTHROPIC_MODEL: m, ANTHROPIC_DEFAULT_HAIKU_MODEL: m, ANTHROPIC_DEFAULT_SONNET_MODEL: m, ANTHROPIC_DEFAULT_OPUS_MODEL: m, CLAUDE_CODE_SUBAGENT_MODEL: m, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' }; }
}
module.exports = { Apis, PRESETS, toOpenAI, fromOpenAI, events };
