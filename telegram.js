// Telegram bot aloqasi: faqat bog'langan bitta shaxsiy chat boshqara oladi
class Telegram {
  constructor({ token, chat, code, base = 'https://api.telegram.org', commands, onPair, onText, onButton, onStatus }) {
    Object.assign(this, { token, chat, code, base, commands, onPair, onText, onButton, onStatus }); this.offset = 0; this.tries = 0; this.on = true; this.loop();
  }
  async call(m, body, ms = 15000) {
    const r = await fetch(`${this.base}/bot${this.token}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.any([AbortSignal.timeout(ms), (this.ab ||= new AbortController()).signal]) });
    const j = await r.json(); if (!j.ok) { const e = new Error(j.description || 'Telegram xatosi'); e.code = j.error_code; throw e; } return j.result;
  }
  body(x) { const o = typeof x === 'string' ? { text: x } : x; return { chat_id: this.chat, text: (o.text || '—').slice(0, 4000), ...(o.rows ? { reply_markup: { inline_keyboard: o.rows.filter((r) => r.length).map((r) => r.map(([t, d]) => ({ text: t.slice(0, 60), callback_data: d.slice(0, 64) }))) } } : {}) }; }
  send(x) { return this.chat ? this.call('sendMessage', this.body(x)).then(() => true, () => false) : Promise.resolve(false); }
  // Telegram orqali kirilganda chat kodsiz bog'lanadi: ID ni Telegram tasdiqlagan
  async pair(id, hello) { this.chat = Number(id); this.onPair(this.chat); this.onStatus('ulandi'); return this.send(hello); }
  async file(m) {
    const f = m.document || m.photo?.at(-1); if (!f) return null; if (f.file_size > 20e6) throw new Error('Fayl 20 MB dan katta.');
    const x = await this.call('getFile', { file_id: f.file_id }), r = await fetch(`${this.base}/file/bot${this.token}/${x.file_path}`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('Fayl olinmadi.');
    return { name: m.document?.file_name || 'rasm.jpg', bytes: Buffer.from(await r.arrayBuffer()) };
  }
  async loop() {
    if (this.commands) this.call('setMyCommands', { commands: this.commands }).catch(() => {});
    while (this.on) {
      try {
        const l = await this.call('getUpdates', { offset: this.offset, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 35000);
        this.onStatus(this.chat ? 'ulandi' : 'kod');
        for (const u of l) { this.offset = u.update_id + 1; await this.handle(u).catch(() => {}); }
      } catch (e) {
        if (!this.on) return;
        if (e.code === 401 || e.code === 404) { this.on = false; this.onStatus('token'); return; }
        this.onStatus('aloqa'); await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }
  async handle(u) {
    const m = u.message, q = u.callback_query, from = m?.chat || q?.message?.chat;
    if (!from || from.type !== 'private') return;
    if (!this.chat) {
      if (!m?.text || this.tries >= 10) return; const said = m.text.trim().replace(/^\/start\s+/, '');
      if (said !== this.code) { this.tries++; return; }
      this.chat = from.id; this.onPair(from.id); this.onStatus('ulandi'); const a = await this.onText('/menu'); if (a) await this.send(a); return;
    }
    if (from.id !== this.chat) return;
    if (q) {
      const a = (await this.onButton(q.data)) || {}, at = { chat_id: this.chat, message_id: q.message.message_id };
      await this.call('answerCallbackQuery', { callback_query_id: q.id, text: (a.alert || '').slice(0, 190) }).catch(() => {});
      if (a.edit) await this.call('editMessageText', { ...this.body(a.edit), ...at }).catch(() => {}); if (a.clear) await this.call('editMessageReplyMarkup', at).catch(() => {}); if (a.send) await this.send(a.send); return;
    }
    // Reja tuzish uzoq davom etadi: kutish boshqa xabarlarni to'xtatib qo'ymasin
    let f = null; try { f = await this.file(m); } catch (e) { await this.send(e.message); return; }
    const s = (m.text || m.caption || '').trim(); if (s || f) Promise.resolve(this.onText(s || '📎', f)).then((a) => a && this.send(a)).catch(() => {});
  }
  stop() { this.on = false; this.ab?.abort(); }
}
module.exports = { Telegram };
