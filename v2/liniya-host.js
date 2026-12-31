// Ko'rinmas oyna: kanalni ochadi va bo'laklarni ikki tomonga o'tkazadi. Mazmunini o'qimaydi
let pc, ch; const q = [], aloqa = window.line;
function flow() { while (q.length && ch?.readyState === 'open' && ch.bufferedAmount < 1e6) ch.send(q.shift()); }
async function open({ offer, ice }) {
  try {
    pc = new RTCPeerConnection({ iceServers: ice }); let lost; const gone = () => aloqa.send('gone');
    pc.ondatachannel = ({ channel }) => { if (channel.label !== 'ish') return channel.close(); ch = channel; ch.binaryType = 'arraybuffer'; ch.bufferedAmountLowThreshold = 3e5; ch.onbufferedamountlow = flow; ch.onmessage = (e) => { if (e.data instanceof ArrayBuffer) aloqa.send('msg', new Uint8Array(e.data)); }; ch.onclose = gone; const live = () => { aloqa.send('live'); flow(); }; ch.readyState === 'open' ? live() : (ch.onopen = live); };
    pc.onconnectionstatechange = () => { clearTimeout(lost); if (pc.connectionState === 'failed') gone(); if (pc.connectionState === 'disconnected') lost = setTimeout(gone, 15000); };
    await pc.setRemoteDescription({ type: 'offer', sdp: offer }); await pc.setLocalDescription(await pc.createAnswer());
    await new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 3000); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; }); aloqa.send('answer', pc.localDescription.sdp);
  } catch (e) { aloqa.send('fail', e.message); }
}
aloqa.on((k, v) => { if (k === 'open') open(v); if (k === 'send') { q.push(...v); flow(); } });
