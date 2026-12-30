// Google yoki Telegram orqali kirib, natijani shu kompyuterdagi Agentum ilovasiga (127.0.0.1) qaytaradi
const q = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), port = Number(q.get('port')), state = q.get('state') || '', how = q.get('p');
const L = { en: ['Continue with', 'Your browser will return you to the app.', 'Opening…', 'Sign-in did not finish. Try again.', 'Sign in to Agentum'], uz: ['Davom etish:', 'Brauzer sizni ilovaga qaytaradi.', 'Ochilmoqda…', 'Kirish yakunlanmadi. Qayta urinib ko‘ring.', 'Agentum’ga kirish'], ru: ['Продолжить через', 'Браузер вернёт вас в приложение.', 'Открываем…', 'Вход не завершён. Попробуйте ещё раз.', 'Вход в Agentum'] }[q.get('l')] || null;
const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
const back = (token) => { location.replace(`http://127.0.0.1:${port}/#${new URLSearchParams({ state, p: how, token })}`); };
const fail = (e) => { console.error(e); $('p').textContent = L[3]; $('b').disabled = false; };
if (!how) location.replace('/app/');
else if (L && port > 1023 && port < 65536 && /^[A-Za-z0-9_-]{32,64}$/.test(state) && (how === 'google' || (how === 'telegram' && AGENTUM.telegram))) (async () => {
  $('h').textContent = L[4]; $('p').textContent = L[1]; $('b').innerHTML = `${LOGO[how]}<span>${L[0]} ${how === 'google' ? 'Google' : 'Telegram'}</span>`; let go;
  if (how === 'google') {
    for (const f of ['12.6.0/firebase-app-compat.js', '12.6.0/firebase-auth-compat.js', 'init.js']) await load(`/__/firebase/${f}`);
    await firebase.auth().setPersistence('none');
    go = async () => { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); const r = await firebase.auth().signInWithPopup(p); back(r.credential.idToken); };
  } else {
    await load('https://oauth.telegram.org/js/telegram-login.js?3');
    go = () => new Promise((ok, no) => Telegram.Login.auth({ client_id: AGENTUM.telegram, scope: ['profile', 'write'], lang: q.get('l'), nonce: state }, (r) => (r?.id_token ? ok(back(r.id_token)) : no(new Error(r?.error || 'bekor')))));
  }
  $('b').hidden = false; $('b').onclick = async () => { $('b').disabled = true; $('p').textContent = L[2]; try { await go(); } catch (e) { fail(e); } };
})().catch(fail);
