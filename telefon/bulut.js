// Telefon ilovasining internet orqali ishlash qismi: akkaunt, Mac tanlash, imzolangan buyruqlar
const BULUT = (() => {
  const CFG = window.AGENTUM || {}; let auth, db, user, h, macs = [], mac = localStorage.getItem('mac') || '', key, pub, stop, beat, asked = 0; const wait = new Map();
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
  // Kalit telefonda yaratiladi va undan chiqarib bo'lmaydi
  const idb = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open('agentum', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = f(o.result.transaction('k', mode).objectStore('k')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }; });
  async function keys() { let k = await idb('readonly', (s) => s.get('key')).catch(() => null); if (!k) { k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']); await idb('readwrite', (s) => s.put(k, 'key')); } key = k.privateKey; const j = await crypto.subtle.exportKey('jwk', k.publicKey); pub = { crv: j.crv, kty: j.kty, x: j.x, y: j.y }; const t = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(pub))), v = new DataView(t); pub.id = [...new Uint8Array(t)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24); pub.code = String(v.getUint32(24) % 1000000).padStart(6, '0'); }
  const device = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Brauzer');
  async function send(name, args) {
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join(''), body = JSON.stringify({ id, mac, at: Date.now(), name, args, device: device() }), { crv, kty, x, y } = pub;
    const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body))); await db.collection(`users/${user.uid}/cmd`).doc(id).set({ to: mac, body, sig, key: JSON.stringify({ crv, kty, x, y }) }); return id;
  }
  async function call(name, args) {
    try { const id = await send(name, args); return await new Promise((ok) => { const t = setTimeout(() => { wait.delete(id); ok({ error: 'Mac javob bermadi. U yoqiq va Agentum ochiqligini tekshiring.' }); }, name === 'plan' ? 300000 : 40000); wait.set(id, (r) => { clearTimeout(t); ok(r); }); }); }
    catch { return { error: 'Internetga ulanib bo‘lmadi.' }; }
  }
  const hi = () => { if (user && mac && !document.hidden) send('hi', []).catch(() => {}); };
  const SAY = { 'auth/invalid-credential': 'Email yoki parol noto‘g‘ri.', 'auth/wrong-password': 'Email yoki parol noto‘g‘ri.', 'auth/user-not-found': 'Email yoki parol noto‘g‘ri.', 'auth/invalid-email': 'Email noto‘g‘ri yozilgan.', 'auth/too-many-requests': 'Urinishlar ko‘payib ketdi. Birozdan keyin qayta urinib ko‘ring.', 'auth/network-request-failed': 'Internetga ulanib bo‘lmadi.', 'auth/account-exists-with-different-credential': 'Bu email boshqa usul bilan ochilgan. O‘sha usul bilan kiring.' };
  const brand = '<span class="mark"><img src="body.png" alt=""><img src="star.png" alt=""></span>';
  function signIn(err = '') {
    h.screen(`${brand}<h1>${T('Agentum’ga kiring')}</h1><p class="mute">${T('Mac’dagi Agentum’da ishlatgan akkauntingiz bilan kiring.')}</p><div class="pair"><button class="btn alt" data-cloud="google">${LOGO.google}${T('Google bilan davom etish')}</button>${CFG.telegram && CFG.worker ? `<button class="btn alt" data-cloud="telegram">${LOGO.telegram}${T('Telegram bilan davom etish')}</button>` : ''}</div>
      <form class="pair" data-cloud="email"><input type="email" name="email" required autocomplete="username" aria-label="${T('Email')}" placeholder="${T('Email')}"><input type="password" name="password" required autocomplete="current-password" aria-label="${T('Parol')}" placeholder="${T('Parol')}">${err ? `<p class="sig" role="alert">${T(err)}</p>` : ''}<button class="btn">${T('Kirish')}</button></form>`);
  }
  function choose() {
    if (!macs.length) return h.screen(`${brand}<h1>${T('Mac topilmadi')}</h1><p class="mute">${T('Mac’dagi Agentum’da shu akkaunt bilan kiring va Sozlamalar → Qurilmalar bo‘limida internet orqali boshqarishni yoqing.')}</p><div class="pair"><button class="btn alt" data-cloud="out">${T('Chiqish')}</button></div>`);
    h.screen(`<h1>${T('Mac’ni tanlang')}</h1><div>${macs.map((m) => `<button class="row" data-cloud="mac" data-id="${m.id}">${ic('monitor', 22)}<div><b>${m.name.replace(/[<>&"]/g, '')}</b></div></button>`).join('')}</div>`);
  }
  const waiting = () => h.screen(`${brand}<h1>${T('Mac’da tasdiqlang')}</h1><p class="mute">${T('Mac’dagi Agentum’da shu telefonga ruxsat so‘raladi. Kod bir xil ekanini tekshiring.')}</p><p class="big">${pub.code}</p><div class="pair"><button class="btn alt" data-cloud="macs">${T('Boshqa Mac')}</button></div>`);
  function watch() {
    stop?.(); stop = db.collection(`users/${user.uid}/live`).onSnapshot((q) => {
      macs = q.docs.map((d) => ({ id: d.id, ...d.data() })); let m = macs.find((x) => x.id === mac); if (!m && macs.length === 1) { m = macs[0]; mac = m.id; localStorage.setItem('mac', mac); }
      if (!m) return choose();
      for (const a of JSON.parse(m.answers || '[]')) { const f = wait.get(a.id); if (f) { wait.delete(a.id); f(a); } }
      if (Date.now() - asked > 20000) { asked = Date.now(); hi(); }
      if (!JSON.parse(m.devices || '[]').includes(pub.id)) return waiting();
      if (m.state && m.state !== 'null') h.state(JSON.parse(m.state)); else h.wait(m.name);
    }, () => h.down());
  }
  async function google() { const p = new firebase.auth.GoogleAuthProvider(); try { await auth.signInWithPopup(p); } catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return auth.signInWithRedirect(p); if (!/popup-closed|cancelled-popup/.test(e.code)) throw e; } }
  async function telegram() {
    if (!window.Telegram?.Login) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://oauth.telegram.org/js/telegram-login.js?3'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const nonce = b64(crypto.getRandomValues(new Uint8Array(24))).replace(/\W/g, ''), r = await new Promise((ok) => Telegram.Login.auth({ client_id: CFG.telegram, scope: ['profile'], nonce }, ok)); if (!r?.id_token) return;
    const j = await (await fetch(CFG.worker, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: r.id_token, nonce }) })).json(); if (!j.token) throw new Error('Telegram kirishni tasdiqlamadi.'); await auth.signInWithCustomToken(j.token);
  }
  async function start(handlers) {
    h = handlers; await keys(); firebase.initializeApp({ apiKey: CFG.apiKey, projectId: CFG.projectId, authDomain: CFG.authDomain || location.host }); auth = firebase.auth(); db = firebase.firestore();
    if (CFG.test) { auth.useEmulator('http://127.0.0.1:9099'); db.useEmulator('127.0.0.1', 8085); }
    auth.getRedirectResult().catch((e) => signIn(SAY[e.code] || e.message));
    auth.onAuthStateChanged((u) => { user = u; stop?.(); clearInterval(beat); if (!u) return signIn(); h.wait(''); watch(); beat = setInterval(hi, 45000); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) hi(); });
    document.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-cloud]'); if (!b) return; const k = b.dataset.cloud;
      if (k === 'mac') { mac = b.dataset.id; localStorage.setItem('mac', mac); asked = 0; watch(); } if (k === 'macs') { mac = ''; choose(); } if (k === 'out') out();
      if (k === 'google' || k === 'telegram') { b.disabled = true; try { await (k === 'google' ? google() : telegram()); } catch (x) { signIn(SAY[x.code] || x.message); } b.disabled = false; }
    });
    document.addEventListener('submit', async (e) => { const f = e.target; if (f.dataset.cloud !== 'email') return; e.preventDefault(); const d = Object.fromEntries(new FormData(f)), b = f.querySelector('.btn'); b.disabled = true; try { await auth.signInWithEmailAndPassword(d.email.trim(), d.password); } catch (x) { signIn(SAY[x.code] || 'Kirib bo‘lmadi. Qayta urinib ko‘ring.'); } });
  }
  function out() { stop?.(); clearInterval(beat); mac = ''; localStorage.removeItem('mac'); auth.signOut(); }
  return { start, call, out, macs: () => { mac = ''; choose(); }, many: () => macs.length > 1 };
})();
