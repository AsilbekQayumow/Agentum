// Telefon versiyasi: shu Mac'dagi agentlar uchun pult. Faqat bir martalik kod bilan ulangan qurilma ishlata oladi.
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const qrcode = require('./qr');

const FILES = { '/': ['telefon/index.html', 'text/html'], '/tel.js': ['telefon/tel.js', 'text/javascript'], '/tel.css': ['telefon/tel.css', 'text/css'], '/i18n.js': ['i18n.js', 'text/javascript'], '/ikonka.js': ['ikonka.js', 'text/javascript'], '/manifest.json': ['telefon/manifest.json', 'application/manifest+json'], '/icon.png': ['telefon/icon.png', 'image/png'], '/body.png': ['img/body.png', 'image/png'], '/star.png': ['img/star.png', 'image/png'] };
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

class Phone {
  // state(): telefonga yuboriladigan holat; call(nom, args): ruxsat etilgan amal
  constructor({ port = 8790, devices = [], state, call, save = () => {}, changed = () => {} }) { Object.assign(this, { port, devices, state, call, save, changed }); this.streams = new Set(); }
  async start() {
    const srv = http.createServer((q, w) => this.handle(q, w).catch(() => { if (!w.headersSent) w.writeHead(500); w.end(); }));
    await new Promise((ok, no) => { srv.once('error', (e) => no(new Error(e.code === 'EADDRINUSE' ? `${this.port}-port band.` : e.message))); srv.listen(this.port, '0.0.0.0', ok); });
    this.srv = srv; this.port = srv.address().port; this.newCode();
    this.beat = setInterval(() => { for (const s of this.streams) s.write(': \n\n'); }, 20000);
  }
  stop() { clearInterval(this.beat); for (const s of this.streams) s.end(); this.streams.clear(); this.srv?.close(); this.srv?.closeAllConnections?.(); this.srv = null; }
  newCode() { this.code = [...crypto.randomBytes(10)].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); this.till = Date.now() + 10 * 60000; this.tries = 0; this.changed(); }
  // Uy tarmog'i va Tailscale manzillari
  hosts() { return Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map((i) => i.address).sort((a, b) => (b.startsWith('192.168.') - a.startsWith('192.168.'))); }
  view() {
    if (!this.srv) return null; const h = this.hosts(), live = Date.now() < this.till && this.tries < 10, url = h[0] && `http://${h[0]}:${this.port}/`; let qr = '';
    if (url && live) { const q = qrcode(0, 'M'); q.addData(`${url}#${this.code}`); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`; qr = `<svg class="qr" viewBox="0 0 ${n + 6} ${n + 6}" role="img" aria-label="QR"><rect width="100%" height="100%" fill="#fff" stroke="none"/><path d="${d}" fill="#000" stroke="none"/></svg>`; }
    return { url, others: h.slice(1).map((x) => `http://${x}:${this.port}/`), code: live ? this.code : '', qr, devices: this.devices.map(({ id, name, at }) => ({ id, name, at })) };
  }
  remove(id) { this.devices = this.devices.filter((d) => d.id !== id); this.save(this.devices); for (const s of this.streams) if (s.device === id) s.end(); this.changed(); }
  who(q) { const t = (q.headers.cookie || '').match(/(?:^|; )agentum=([a-f0-9]{64})/)?.[1]; return t && this.devices.find((d) => d.hash === hash(t)); }
  push() { if (!this.streams.size) return; const s = `data: ${JSON.stringify(this.state())}\n\n`; for (const w of this.streams) w.write(s); }
  async handle(q, w) {
    const host = String(q.headers.host || ''), name = host.replace(/:\d+$/, ''), url = q.url.split('?')[0];
    const json = (c, o, h) => w.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store', ...h }).end(JSON.stringify(o));
    // DNS orqali aldashning oldini oladi: faqat IP, .local va Tailscale nomlari
    if (!/^\d+\.\d+\.\d+\.\d+$|^localhost$|\.local$|\.ts\.net$/.test(name)) return json(403, { error: 'host' });
    if (q.method === 'GET' && FILES[url]) {
      const [f, type] = FILES[url]; w.writeHead(200, { 'content-type': `${type}${/text|json/.test(type) ? '; charset=utf-8' : ''}`, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" });
      return w.end(fs.readFileSync(path.join(__dirname, f)));
    }
    if (q.method === 'POST' && !new RegExp(`^https?://${host.replace(/\./g, '\\.')}$`).test(q.headers.origin || '')) return json(403, { error: 'origin' });
    let body = {}; if (q.method === 'POST') { let b = ''; for await (const d of q) { b += d; if (b.length > 1e5) return json(413, {}); } try { body = JSON.parse(b) || {}; } catch { return json(400, {}); } }
    if (q.method === 'POST' && url === '/api/pair') {
      const c = String(body.code || '').trim().toLowerCase();
      if (Date.now() > this.till || this.tries >= 10 || c.length !== this.code.length || !crypto.timingSafeEqual(Buffer.from(hash(c)), Buffer.from(hash(this.code)))) { this.tries++; this.changed(); return json(403, { error: 'Kod noto‘g‘ri yoki eskirgan.' }); }
      const t = crypto.randomBytes(32).toString('hex'), ua = q.headers['user-agent'] || '';
      this.devices = [...this.devices, { id: crypto.randomBytes(4).toString('hex'), hash: hash(t), name: /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : 'Brauzer', at: Date.now() }].slice(-8);
      this.save(this.devices); this.newCode();
      return json(200, { ok: true }, { 'set-cookie': `agentum=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=15552000` });
    }
    const me = this.who(q); if (!me) return json(401, { error: 'ulanmagan' });
    if (q.method === 'GET' && url === '/api/events') { w.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); w.device = me.id; this.streams.add(w); q.on('close', () => this.streams.delete(w)); return w.write(`data: ${JSON.stringify(this.state())}\n\n`); }
    if (q.method === 'POST' && url === '/api/call') { try { return json(200, { ok: true, value: (await this.call(String(body.name), Array.isArray(body.args) ? body.args : [])) ?? null }); } catch (e) { return json(200, { error: e.message }); } }
    json(404, {});
  }
}
module.exports = { Phone };
