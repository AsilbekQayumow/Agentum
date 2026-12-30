// Telegram bot: faqat bir marta kod bilan bog'langan bitta chat boshqara oladi
class Telegram {
  constructor({ token, chat, code, base = 'https://api.telegram.org', onPair, onText, onButton, onStatus }) {
    Object.assign(this, { token, chat, code, base, onPair, onText, onButton, onStatus }); this.offset = 0; this.tries = 0; this.on = true; this.loop();
  }
  async call(m, body, ms = 15000) {
    const r = await fetch(`${this.base}/bot${this.token}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.any([AbortSignal.timeout(ms), (this.ab ||= new AbortController()).signal]) });
    const j = await r.json(); if (!j.ok) { const e = new Error(j.description || 'Telegram xatosi'); e.code = j.error_code; throw e; } return j.result;
  }
  send(text, buttons) { return this.chat ? this.call('sendMessage', { chat_id: this.chat, text: text.slice(0, 4000), ...(buttons ? { reply_markup: { inline_keyboard: [buttons.map(([t, d]) => ({ text: t, callback_data: d }))] } } : {}) }).catch(() => {}) : Promise.resolve(); }
  async loop() {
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
      if (!m?.text || this.tries >= 10) return;
      if (m.text.trim() !== this.code) { this.tries++; return; }
      this.chat = from.id; this.onPair(from.id); this.onStatus('ulandi'); await this.send('Ulandi. /yordam deb yozing.'); return;
    }
    if (from.id !== this.chat) return;
    if (q) { const a = await this.onButton(q.data); await this.call('answerCallbackQuery', { callback_query_id: q.id, text: a || '' }); await this.call('editMessageReplyMarkup', { chat_id: this.chat, message_id: q.message.message_id }).catch(() => {}); }
    else if (m.text) { const a = await this.onText(m.text.trim()); if (a) await this.send(a); }
  }
  stop() { this.on = false; this.ab?.abort(); }
}
module.exports = { Telegram };
