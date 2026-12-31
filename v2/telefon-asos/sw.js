// Fayllar mazmuniga qarab saqlanadi. Faol ro'yxatda bor fayl keshdan, bo'lmasa saytdagi asosiy nusxadan beriladi
const F = 'agentum-fayl', H = 'agentum-holat', Q = 'agentum-qobiq';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([clients.claim(), caches.delete('agentum-1')])));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/app/') || u.pathname.endsWith('versiya.json')) return; const p = decodeURIComponent(u.pathname.slice(5));
  e.respondWith((async () => {
    if (p.startsWith('ilova/')) { const r = await (await caches.open(H)).match('/faol'); if (r) { const m = await r.json(), x = m.files[p.slice(6)]; if (x) { const c = await (await caches.open(F)).match(`/h/${x[0]}`); if (c) return c; } } }
    try { const r = await fetch(e.request); if (r.ok) (await caches.open(Q)).put(e.request, r.clone()); return r; } catch (x) { const c = await caches.match(e.request, { ignoreSearch: true }); if (c) return c; throw x; }
  })());
});
