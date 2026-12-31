// Ko'rinmas oyna: Mac ekranini oladi va telefonga uzatadi. Buyruqlarni o'zi bajarmaydi, asosiy jarayonga beradi.
let pc, media, qol;
function hand(e) { if (typeof e.data === 'string' && e.data.length < 4000) { try { window.host.send('hand', JSON.parse(e.data)); } catch {} } }
function stop() { qol = null; media?.getTracks().forEach((t) => t.stop()); media = null; if (pc) { pc.onconnectionstatechange = null; pc.close(); } pc = null; }
const teril = (me, ms) => new Promise((ok) => { if (me.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); me.addEventListener('icegatheringstatechange', () => { if (me.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
async function yol(me) { try { const r = [...(await me.getStats()).values()], t = r.find((x) => x.type === 'transport'), p = r.find((x) => x.id === t?.selectedCandidatePairId), g = (i) => r.find((x) => x.id === i); return p ? `${g(p.localCandidateId)?.candidateType}/${g(p.remoteCandidateId)?.candidateType} ${Math.round((p.currentRoundTripTime || 0) * 1000)}ms` : ''; } catch { return ''; } }
const EKRAN = { video: { frameRate: { max: 30 }, cursor: 'never' }, audio: false };
// macOS tasvirni o'zi to'xtatsa (displey almashdi, uyg'ondi), ulanish uzilmaydi, tasvir qaytadan olinadi
async function qayta() { for (let i = 0; i < 5 && pc; i++) { try { const m = await navigator.mediaDevices.getDisplayMedia(EKRAN), t = m.getVideoTracks()[0]; t.contentHint = 'detail'; media = m; await pc.getTransceivers().find((x) => x.sender && x.receiver.track.kind === 'video').sender.replaceTrack(t); t.onended = qayta; return window.host.send('log', 'tasvir qayta olindi'); } catch (e) { window.host.send('log', `tasvir: ${e.name}`); await new Promise((r) => setTimeout(r, 1200)); } } window.host.send('gone'); }
window.host.on('restart', async ({ i, offer }) => { try { if (!pc) throw new Error('Control was closed.'); await pc.setRemoteDescription({ type: 'offer', sdp: offer }); await pc.setLocalDescription(await pc.createAnswer()); await teril(pc, 1500); window.host.send('restarted', { i, answer: pc.localDescription.sdp }); } catch (e) { window.host.send('restarted', { i, error: e.message }); } });
window.host.on('open', async ({ offer, ice }) => {
  try {
    stop(); media = await navigator.mediaDevices.getDisplayMedia(EKRAN); const me = (pc = new RTCPeerConnection({ iceServers: ice }));
    await me.setRemoteDescription({ type: 'offer', sdp: offer }); const track = media.getVideoTracks()[0]; track.contentHint = 'detail'; const tr = me.getTransceivers().find((t) => t.receiver.track.kind === 'video'); tr.direction = 'sendonly'; await tr.sender.replaceTrack(track);
    const par = tr.sender.getParameters(); if (par.encodings?.[0]) { par.encodings[0].maxBitrate = 3000000; par.encodings[0].networkPriority = 'low'; par.encodings[0].scaleResolutionDownBy = Math.max(1, (track.getSettings().width || 1600) / 1728); par.degradationPreference = 'balanced'; await tr.sender.setParameters(par).catch(() => {}); }
    me.ondatachannel = ({ channel }) => { if (channel.label === 'kur') { channel.onmessage = hand; return; } if (channel.label !== 'qol') return channel.close(); qol = channel; window.host.on('back', (o) => { if (channel.readyState === 'open') channel.send(JSON.stringify(o)); }); channel.onmessage = hand; channel.onclose = () => { if (pc === me) window.host.send('log', 'kanal yopildi'), window.host.send('gone'); }; };
    // Qisqa uzilishda hech narsa yopilmaydi: telefon shu ulanishning o'zini yangi yo'l bilan tiklaydi (ICE restart). 75 soniya kutiladi
    let lost = 0; me.onconnectionstatechange = async () => { const st = me.connectionState; window.host.send('log', `aloqa: ${st} ${await yol(me)}`); if (st === 'connected') { clearTimeout(lost); lost = 0; window.host.send('live'); } else if (st === 'disconnected' || st === 'failed') lost ||= setTimeout(() => window.host.send('gone'), 75000); };
    me.onicecandidateerror = (e) => { if (e.errorCode !== 701) window.host.send('log', `ice: ${e.errorCode} ${e.errorText}`); }; track.onended = () => { window.host.send('log', 'ekran tasviri tugadi'); qayta(track); };
    await me.setLocalDescription(await me.createAnswer()); await teril(me, 2500);
    window.host.send('answer', me.localDescription.sdp);
  } catch (e) { stop(); window.host.send('fail', e.name === 'NotAllowedError' ? 'Allow Screen Recording for Agentum in System Settings.' : e.message); }
});
// Avval sababi telefonga yetadi, keyin uziladi
window.host.on('close', (why) => { try { if (qol?.readyState === 'open') qol.send(JSON.stringify({ end: why })); } catch {} setTimeout(stop, 250); });
// Yangi macOS pardani tasvirdan yashirmasligi mumkin: telefon faqat pardani ko'rayotgan bo'lsa, asosiy jarayonga aytadi
window.host.on('look', async () => {
  try { if (!media) return; const v = document.createElement('video'); v.muted = true; v.srcObject = media; await v.play(); await new Promise((r) => setTimeout(r, 400)); const c = document.createElement('canvas'); c.width = 64; c.height = 40; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 8) < 9 && Math.abs(d[i + 1] - 7) < 9 && Math.abs(d[i + 2] - 12) < 10) n++; v.srcObject = null; if (n / 2560 > 0.9) window.host.send('dark'); } catch {}
});
