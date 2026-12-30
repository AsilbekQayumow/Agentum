// Telegram kirishini (OpenID Connect) tekshirib, Firebase uchun bir martalik token beradi
const ISS = 'https://oauth.telegram.org';
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (o) => b64(new TextEncoder().encode(JSON.stringify(o)));
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

export async function check(token, nonce, { client, keys, now = Date.now() / 1000 }) {
  const [h, p, s] = String(token).split('.'); if (!s) throw new Error('token');
  const head = JSON.parse(new TextDecoder().decode(un64(h))), c = JSON.parse(new TextDecoder().decode(un64(p)));
  if (head.alg !== 'RS256') throw new Error('alg'); const jwk = keys.find((k) => k.kid === head.kid && k.kty === 'RSA'); if (!jwk) throw new Error('kid');
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, RSA, false, ['verify']);
  if (!await crypto.subtle.verify(RSA, key, un64(s), new TextEncoder().encode(`${h}.${p}`))) throw new Error('imzo');
  if (c.iss !== ISS || !client || String(c.aud) !== String(client) || !(c.exp > now) || !(c.iat > now - 600)) throw new Error('muddat');
  if (!nonce || c.nonce !== nonce) throw new Error('nonce'); const id = String(c.id || ''); if (!/^\d{3,20}$/.test(id)) throw new Error('id');
  return { id, name: String(c.name || c.preferred_username || '').slice(0, 60) };
}
export async function mint(sa, id, now = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey('pkcs8', un64(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), RSA, false, ['sign']);
  const body = `${text({ alg: 'RS256', typ: 'JWT' })}.${text({ iss: sa.client_email, sub: sa.client_email, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 300, uid: `telegram:${id}`, claims: { telegram: id } })}`;
  return `${body}.${b64(await crypto.subtle.sign(RSA, key, new TextEncoder().encode(body)))}`;
}
export default {
  async fetch(q, env) {
    if (q.method !== 'POST') return new Response('Agentum', { status: 405 });
    try {
      const raw = await q.text(); if (raw.length > 10000) throw new Error('hajm'); const b = JSON.parse(raw);
      const { keys } = await (await fetch(`${ISS}/.well-known/jwks.json`, { cf: { cacheTtl: 3600 } })).json(), u = await check(b.token, b.nonce, { client: env.TELEGRAM_CLIENT_ID, keys });
      return Response.json({ token: await mint(JSON.parse(env.SERVICE_ACCOUNT), u.id), ...u });
    } catch (e) { console.log(e.message); return Response.json({ error: 'TELEGRAM' }, { status: 401 }); }
  },
};
