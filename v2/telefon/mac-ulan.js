// Telefon tomoni: barmoq izi va Mac bilan to'g'ridan-to'g'ri shifrlangan ulanish. call(nom, arg) -> Mac'dagi Remote.call
const MACLINK = (() => {
  const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), enc = (s) => new TextEncoder().encode(s), sha = async (s) => crypto.subtle.digest('SHA-256', enc(s));
  const PIN = 'agentum-mac-key'; let pc, ch;
  // Mac kaliti birinchi bog'lashda eslab qolinadi; keyin boshqa kalit kelsa, ulanish to'xtaydi
  const pins = () => { try { return JSON.parse(localStorage.getItem(PIN)) || {}; } catch { return {}; } };
  function pin(mac, k, first) { const p = pins(), s = JSON.stringify([k.x, k.y]); if (p[mac] && p[mac] !== s) throw new Error('This is not the Mac you paired. Pair again only while you are next to it.'); if (!p[mac]) { if (!first) throw new Error('Pair this phone next to the Mac first.'); p[mac] = s; localStorage.setItem(PIN, JSON.stringify(p)); } }
  const can = () => window.isSecureContext && !!window.PublicKeyCredential;
  async function register(call, mac, name) {
    if (!can()) throw new Error('This browser cannot ask for a fingerprint.'); const i = await call('info');
    const c = await navigator.credentials.create({ publicKey: { rp: { name: 'Agentum', id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Agentum', displayName: 'Agentum' }, challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
    await call('register', { cred: b64u(c.rawId), spki: b64u(c.response.getPublicKey()), rp: location.hostname, name }); pin(mac, i.mac, true);
  }
  function stop() { ch = null; if (pc) { pc.onconnectionstatechange = null; pc.close(); } pc = null; }
  // on: {video(stream), pos(x,y), end(sabab)}
  async function open(call, mac, on) {
    stop(); const i = await call('info'); if (!i.ready) throw Object.assign(new Error('Set up the fingerprint first.'), { setup: true }); pin(mac, i.mac);
    const me = (pc = new RTCPeerConnection({ iceServers: i.ice })); me.addTransceiver('video', { direction: 'recvonly' }); ch = me.createDataChannel('qol', { ordered: true });
    ch.onmessage = (e) => { try { const p = JSON.parse(e.data); on.pos(p.x, p.y); } catch {} }; me.ontrack = (e) => on.video(e.streams[0] || new MediaStream([e.track]));
    const over = (w) => { if (pc === me) { stop(); on.end(w); } }; let lost; me.onconnectionstatechange = () => { clearTimeout(lost); if (me.connectionState === 'failed') over('lost'); if (me.connectionState === 'disconnected') lost = setTimeout(() => over('lost'), 12000); }; ch.onclose = () => over('closed');
    await me.setLocalDescription(await me.createOffer()); await new Promise((ok) => { if (me.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 4000); me.onicegatheringstatechange = () => { if (me.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
    const offer = me.localDescription.sdp;
    try {
      const { nonce } = await call('ask'), a = await navigator.credentials.get({ publicKey: { challenge: await sha(`${nonce}|${offer}`), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: raw(i.cred), transports: ['internal'] }], userVerification: 'required', timeout: 50000 } });
      const r = await call('open', { offer, client: b64u(a.response.clientDataJSON), auth: b64u(a.response.authenticatorData), sig: b64u(a.response.signature) });
      const key = await crypto.subtle.importKey('jwk', { ...i.mac, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw(r.sig), enc(`${b64u(await sha(offer))}|${r.answer}`)))) throw new Error('The answer did not come from your Mac.');
      if (pc !== me) throw new Error('Closed.'); await me.setRemoteDescription({ type: 'answer', sdp: r.answer });
      await new Promise((ok, no) => { if (ch.readyState === 'open') return ok(); const t = setTimeout(() => no(new Error('This network blocks the direct connection. Try Wi-Fi or another network.')), 20000); ch.onopen = () => { clearTimeout(t); ok(); }; });
    } catch (e) { if (pc === me) stop(); call('close').catch(() => {}); throw e.name === 'NotAllowedError' ? new Error('The fingerprint was not confirmed.') : e; }
  }
  const send = (m) => { if (ch?.readyState === 'open' && ch.bufferedAmount < 65536) ch.send(JSON.stringify(m)); };
  return { can, register, open, send, close(call) { stop(); call('close').catch(() => {}); }, get on() { return ch?.readyState === 'open'; } };
})();
