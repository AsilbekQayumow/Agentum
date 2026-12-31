// Ko'rinmas oyna: Mac ekranini oladi va telefonga uzatadi. Buyruqlarni o'zi bajarmaydi, asosiy jarayonga beradi.
let pc, media;
function stop() { media?.getTracks().forEach((t) => t.stop()); media = null; if (pc) { pc.onconnectionstatechange = null; pc.close(); } pc = null; }
window.host.on('open', async ({ offer, ice }) => {
  try {
    stop(); media = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 30 } }, audio: false }); const me = (pc = new RTCPeerConnection({ iceServers: ice }));
    await me.setRemoteDescription({ type: 'offer', sdp: offer }); const track = media.getVideoTracks()[0]; track.contentHint = 'detail'; const tr = me.getTransceivers().find((t) => t.receiver.track.kind === 'video'); tr.direction = 'sendonly'; await tr.sender.replaceTrack(track);
    const par = tr.sender.getParameters(); if (par.encodings?.[0]) { par.encodings[0].maxBitrate = 3500000; par.degradationPreference = 'maintain-resolution'; await tr.sender.setParameters(par).catch(() => {}); }
    me.ondatachannel = ({ channel }) => { if (channel.label !== 'qol') return channel.close(); window.host.on('back', (o) => { if (channel.readyState === 'open') channel.send(JSON.stringify(o)); }); channel.onmessage = (e) => { if (typeof e.data === 'string' && e.data.length < 4000) { try { window.host.send('hand', JSON.parse(e.data)); } catch {} } }; channel.onclose = () => window.host.send('gone'); };
    let lost; me.onconnectionstatechange = () => { clearTimeout(lost); if (me.connectionState === 'connected') window.host.send('live'); if (me.connectionState === 'failed') window.host.send('gone'); if (me.connectionState === 'disconnected') lost = setTimeout(() => window.host.send('gone'), 12000); };
    track.onended = () => window.host.send('gone');
    await me.setLocalDescription(await me.createAnswer()); await new Promise((ok) => { if (me.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 4000); me.onicegatheringstatechange = () => { if (me.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
    window.host.send('answer', me.localDescription.sdp);
  } catch (e) { stop(); window.host.send('fail', e.name === 'NotAllowedError' ? 'Allow Screen Recording for Agentum in System Settings.' : e.message); }
});
window.host.on('close', stop);
