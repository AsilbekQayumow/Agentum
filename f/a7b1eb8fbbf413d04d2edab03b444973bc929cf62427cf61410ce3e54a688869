// Ko'rinmas oyna: Mac ekranini oladi va telefonga uzatadi. Buyruqlarni o'zi bajarmaydi, asosiy jarayonga beradi.
let pc, media, qol;
function hand(e) { if (typeof e.data === 'string' && e.data.length < 4000) { try { window.host.send('hand', JSON.parse(e.data)); } catch {} } }
function stop() { qol = null; media?.getTracks().forEach((t) => t.stop()); media = null; if (pc) { pc.onconnectionstatechange = null; pc.close(); } pc = null; }
window.host.on('open', async ({ offer, ice }) => {
  try {
    stop(); media = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 30 }, cursor: 'never' }, audio: false }); const me = (pc = new RTCPeerConnection({ iceServers: ice }));
    await me.setRemoteDescription({ type: 'offer', sdp: offer }); const track = media.getVideoTracks()[0]; track.contentHint = 'detail'; const tr = me.getTransceivers().find((t) => t.receiver.track.kind === 'video'); tr.direction = 'sendonly'; await tr.sender.replaceTrack(track);
    const par = tr.sender.getParameters(); if (par.encodings?.[0]) { par.encodings[0].maxBitrate = 3500000; par.encodings[0].scaleResolutionDownBy = Math.max(1, (track.getSettings().width || 1600) / 1728); par.degradationPreference = 'balanced'; await tr.sender.setParameters(par).catch(() => {}); }
    me.ondatachannel = ({ channel }) => { if (channel.label === 'kur') { channel.onmessage = hand; return; } if (channel.label !== 'qol') return channel.close(); qol = channel; window.host.on('back', (o) => { if (channel.readyState === 'open') channel.send(JSON.stringify(o)); }); channel.onmessage = hand; channel.onclose = () => window.host.send('gone'); };
    let lost; me.onconnectionstatechange = () => { clearTimeout(lost); if (me.connectionState === 'connected') window.host.send('live'); if (me.connectionState === 'failed') window.host.send('gone'); if (me.connectionState === 'disconnected') lost = setTimeout(() => window.host.send('gone'), 12000); };
    track.onended = () => window.host.send('gone');
    await me.setLocalDescription(await me.createAnswer()); await new Promise((ok) => { if (me.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 4000); me.onicegatheringstatechange = () => { if (me.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
    window.host.send('answer', me.localDescription.sdp);
  } catch (e) { stop(); window.host.send('fail', e.name === 'NotAllowedError' ? 'Allow Screen Recording for Agentum in System Settings.' : e.message); }
});
// Avval sababi telefonga yetadi, keyin uziladi
window.host.on('close', (why) => { try { if (qol?.readyState === 'open') qol.send(JSON.stringify({ end: why })); } catch {} setTimeout(stop, 250); });
// Yangi macOS pardani tasvirdan yashirmasligi mumkin: telefon faqat pardani ko'rayotgan bo'lsa, asosiy jarayonga aytadi
window.host.on('look', async () => {
  try { if (!media) return; const v = document.createElement('video'); v.muted = true; v.srcObject = media; await v.play(); await new Promise((r) => setTimeout(r, 400)); const c = document.createElement('canvas'); c.width = 64; c.height = 40; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 8) < 9 && Math.abs(d[i + 1] - 7) < 9 && Math.abs(d[i + 2] - 12) < 10) n++; v.srcObject = null; if (n / 2560 > 0.9) window.host.send('dark'); } catch {}
});
