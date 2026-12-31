const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { Field } = require('../maydon'), J = require('../jamoa');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-')); let n = 0; const T = async (name, f) => { await f(); n++; console.log('ok', name); };
(async () => {
  const F = new Field(path.join(tmp, 'm.json'));
  await T('ahd to‘liq yo‘li', async () => {
    F.jobs([{ id: 'j1', title: 'API', files: ['api/*'] }, { id: 'j2', title: 'UI', after: ['j1'], files: ['web/*'] }]); F.claim('backend', 'j1'); assert.throws(() => F.claim('designer', 'j2'), /not open/);
    const p = F.promise('backend', { to: ['designer'], text: 'GET /tests returns questions', sample: '[{"id":1}]', job: 'j1' }); assert.match(F.brief('designer', 'j2'), /field_echo/);
    assert.throws(() => F.echo('designer', p.id, 'get /tests returns questions.'), /own words/); assert.throws(() => F.echo('tester', p.id, 'x y'), /not addressed/);
    F.echo('designer', p.id, 'I draw one card per item'); assert.match(F.brief('backend', 'j1'), /field_confirm/); F.confirm('backend', p.id, 'designer', false, 'Items can have pictures'); assert.match(F.brief('designer', 'j2'), /misread it: Items/);
    F.echo('designer', p.id, 'Cards may hold a picture'); assert.equal(F.confirm('backend', p.id, 'designer', true).state, 'kuchda');
    assert.throws(() => F.finish('backend', 'j1'), /no proof/); assert.equal((await F.check(p.id, async () => ({ ok: true }))).none, true); F.setProof('tester', p.id, 'node t.js');
    assert.equal((await F.check(p.id, async () => ({ ok: false, out: 'boom' }))).ok, false); const low = F.trust('backend'); assert(low < 0.5); assert.equal((await F.check(p.id, async () => ({ ok: true }))).self, false); assert(F.trust('backend') > low);
    F.finish('backend', 'j1'); F.claim('designer', 'j2'); const c = F.change('backend', p.id, { text: 'GET /tests returns pages of questions' }); assert.deepEqual(c.wake, ['designer']); assert.equal(c.pact.state, 'taklif');
    const late = await F.check(p.id, async () => { F.change('backend', p.id, { open: 'page size' }); return { ok: true }; }); assert(late.stale);
  });
  await T('fayl to‘qnashuvi, SOS, lug‘at', () => {
    const G = new Field(path.join(tmp, 'g.json')); G.jobs([{ id: 'a', title: 'A', files: ['src/*'] }, { id: 'b', title: 'B', files: ['src/x.js'] }, { id: 'c', title: 'C', files: ['src2/y'] }]); G.claim('x', 'a'); assert.throws(() => G.claim('y', 'b'), /same files/); G.claim('y', 'c');
    G.sos('x', 'a', 'Used lib Z.', 'it needs Python'); G.claim('y2', 'a'); assert.match(G.brief('y2', 'a'), /lib Z.*Python/); G.term('x', 'Ball', '0 to 100'); assert.throws(() => G.term('y', 'ball', '1 to 5'), /already means/);
    assert.throws(() => G.jobs([{ id: 'z', title: 'Z', after: ['yoq'] }]), /does not exist/); assert(!G.read().jobs.some((j) => j.id === 'z'));
  });
  await T('8 jarayon bir vaqtda yozsa, hech narsa yo‘qolmaydi', async () => {
    const f = path.join(tmp, 'c.json'); await Promise.all([...Array(8)].map((_, i) => new Promise((ok, no) => spawn(process.execPath, ['-e', `const{Field}=require(${JSON.stringify(path.resolve(__dirname, '../maydon'))});const F=new Field(${JSON.stringify(f)});for(let k=0;k<25;k++)F.fact('a${i}','t'+k)`], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error('exit')) : ok()))))); assert.equal(new Field(f).read().facts.length, 200); assert.equal(new Field(f).read().rev, 200);
  });
  await T('MCP server', async () => {
    const f = path.join(tmp, 'mcp.json'), c = spawn(process.execPath, [path.join(__dirname, '../maydon-mcp.js'), f, 'backend', 'j']); let b = ''; const got = new Map(); c.stdout.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const m = JSON.parse(b.slice(0, i)); b = b.slice(i + 1); got.get(m.id)(m); } }); let k = 0; const call = (method, params) => new Promise((ok) => { got.set(++k, ok); c.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: k, method, params })}\n`); });
    assert.equal((await call('initialize', {})).result.serverInfo.name, 'maydon'); assert.equal((await call('tools/list')).result.tools.length, 11); const r = await call('tools/call', { name: 'field_promise', arguments: { to: ['ui'], text: 'x', sample: '1' } }); assert.equal(r.result.isError, false); assert.equal((await call('tools/call', { name: 'field_echo', arguments: { id: 'yoq', text: 'a' } })).result.isError, true); assert((await call('tools/call', { name: 'constructor' })).error); c.kill();
  });
  await T('yuklama, jadval, limit', () => {
    const st = [{ id: 'f2', agent: 'F', state: 'ishda', start: 102, est: 48 }, { id: 'f3', agent: 'F', state: 'ochiq', est: 30, after: ['f2'] }, { id: 'f4', agent: 'F', state: 'ochiq', est: 30, after: ['f2'] }, { id: 'b3', agent: 'B', state: 'kutadi', start: 112, est: 28 }, { id: 'b4', agent: 'B', state: 'ochiq', est: 25, after: ['b3'] }];
    const p = J.schedule(st, 130); assert.equal(J.ready(p), 210); assert.deepEqual(J.load(p, 'F', 130), { min: 60, full: true }); assert.equal(J.load(p, 'B', 130).min, 25); const m = J.moves(st, 'f4', ['F', 'B', 'D'], 130); assert.equal(m[0].agent, 'D'); assert.equal(m[0].gain, 30); assert.deepEqual(J.moves(st, 'f2', ['B'], 130), []);
    assert.equal(J.ready(J.schedule([{ id: 'a', agent: 'x', state: 'ochiq', est: 5, after: ['b'] }, { id: 'b', agent: 'x', state: 'ochiq', est: 5, after: ['a'] }], 0)), null); const q = J.schedule([1, 2, 3, 4].map((i) => ({ id: `${i}`, agent: `a${i}`, state: 'ochiq', est: 10 })), 0, { slots: 2 }); assert.equal(J.ready(q), 20);
    assert.equal(J.forecast([{ at: 0, used: 90 }, { at: 10, used: 5 }, { at: 30, used: 15 }, { at: 50, used: 25 }], 300, 50).out, 200); assert.equal(J.forecast([{ at: 0, used: 1 }], 9, 0).sure, false); const h = [10, 20, 90].map((min) => ({ role: 'F', kind: 'ui', min })); assert.deepEqual(J.estimate(h, 'F', 'ui'), { min: 20, sure: 3 }); assert.equal(J.estimate([], 'F', 'ui').sure, 0);
  });
  console.log(`${n} ta sinov o‘tdi`); fs.rmSync(tmp, { recursive: true });
})().catch((e) => { console.error(e); process.exit(1); });
