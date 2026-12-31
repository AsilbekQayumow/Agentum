// Telefon ilovasining internet orqali ishlash qismi: akkaunt, Mac tanlash, imzolangan buyruqlar
const BULUT = (() => {
  const CFG = window.AGENTUM || {}; let auth, db, user, h, macs = [], mac = localStorage.getItem('mac') || '', key, pub, stop, beat, asked = 0; const wait = new Map();
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
  // Kalit telefonda yaratiladi va undan chiqarib bo'lmaydi
  const idb = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open('agentum', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = f(o.result.transaction('k', mode).objectStore('k')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }; });
  async function keys() { let k = await idb('readonly', (s) => s.get('key')).catch(() => null); if (!k) { k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']); await idb('readwrite', (s) => s.put(k, 'key')); } key = k.privateKey; const j = await crypto.subtle.exportKey('jwk', k.publicKey); pub = { crv: j.crv, kty: j.kty, x: j.x, y: j.y }; const t = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(pub))), v = new DataView(t); pub.id = [...new Uint8Array(t)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24); pub.code = String(v.getUint32(24) % 1000000).padStart(6, '0'); }
  const device = () => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Phone');
  async function send(name, args) {
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join(''), body = JSON.stringify({ id, mac, at: Date.now(), name, args, device: device() }), { crv, kty, x, y } = pub;
    const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body))); await db.collection(`users/${user.uid}/cmd`).doc(id).set({ to: mac, body, sig, key: JSON.stringify({ crv, kty, x, y }) }); return id;
  }
  async function call(name, args) {
    try { const id = await send(name, args); return await new Promise((ok) => { const t = setTimeout(() => { wait.delete(id); ok({ error: 'The Mac did not answer. Check that it is on and Agentum is open.' }); }, name === 'remote' && args[0] === 'register' ? 180000 : 45000); wait.set(id, (r) => { clearTimeout(t); ok(r); }); }); }
    catch { return { error: 'No internet connection.' }; }
  }
  const hi = () => { if (user && mac && !document.hidden) send('hi', []).catch(() => {}); };
  const SAY = { 'auth/invalid-credential': 'The email or password is wrong.', 'auth/wrong-password': 'The email or password is wrong.', 'auth/user-not-found': 'The email or password is wrong.', 'auth/invalid-email': 'The email address is not valid.', 'auth/too-many-requests': 'Too many tries. Try again a little later.', 'auth/network-request-failed': 'No internet connection.', 'auth/account-exists-with-different-credential': 'This email was opened another way. Sign in that way.' };
  const brand = '<span class="mark"><img src="ilova/body.png" alt=""><img src="ilova/star.png" alt=""></span>';
  function signIn(err = '') {
    h.screen(`${brand}<h1>${t('Sign in to Agentum')}</h1><p class="mute">${t('Use the same account as in Agentum on your Mac.')}</p><div class="pair"><button class="btn alt" data-cloud="google">${LOGO.google}${t('Continue with Google')}</button>${CFG.telegram && CFG.worker ? `<button class="btn alt" data-cloud="telegram">${LOGO.telegram}${t('Continue with Telegram')}</button>` : ''}</div>
      <form class="pair" data-cloud="email"><input type="email" name="email" required autocomplete="username" aria-label="${t('Email')}" placeholder="${t('Email')}"><input type="password" name="password" required autocomplete="current-password" aria-label="${t('Password')}" placeholder="${t('Password')}">${err ? `<p class="sig" role="alert">${t(err)}</p>` : ''}<button class="btn">${t('Sign in')}</button></form>`);
  }
  function choose() {
    if (!macs.length) return h.screen(`${brand}<h1>${t('No Mac yet')}</h1><p class="mute">${t('In Agentum on the Mac, sign in with this account and turn on Connect phones in Settings, Phone.')}</p><div class="pair"><button class="btn alt" data-cloud="out">${t('Sign out')}</button></div>`);
    h.screen(`<h1>${t('Choose a Mac')}</h1><div>${macs.map((m) => `<button class="row" data-cloud="mac" data-id="${m.id}">${ic('monitor')}<div><b>${m.name.replace(/[<>&"]/g, '')}</b></div></button>`).join('')}</div>`);
  }
  const waiting = () => h.screen(`${brand}<h1>${t('Allow it on the Mac')}</h1><p class="mute">${t('Agentum on the Mac asks about this phone. Check that the number is the same.')}</p><p class="big">${pub.code}</p><div class="pair"><button class="btn alt" data-cloud="macs">${t('Another Mac')}</button></div>`);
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
    const j = await (await fetch(CFG.worker, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: r.id_token, nonce }) })).json(); if (!j.token) throw new Error('Telegram did not confirm the sign-in.'); await auth.signInWithCustomToken(j.token);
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
    document.addEventListener('submit', async (e) => { const f = e.target; if (f.dataset.cloud !== 'email') return; e.preventDefault(); const d = Object.fromEntries(new FormData(f)), b = f.querySelector('.btn'); b.disabled = true; try { await auth.signInWithEmailAndPassword(d.email.trim(), d.password); } catch (x) { signIn(SAY[x.code] || 'Could not sign in. Try again.'); } });
  }
  function out() { stop?.(); clearInterval(beat); mac = ''; localStorage.removeItem('mac'); auth.signOut(); }
  return { start, call, get mac() { return mac; }, get name() { return macs.find((x) => x.id === mac)?.name || 'Mac'; }, device, out, macs: () => { mac = ''; choose(); }, many: () => macs.length > 1 };
})();
