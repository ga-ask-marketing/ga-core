// Sign-in check for every app. Reps sign in once through Cloudflare Access with their GA Microsoft 365 account;
// Access puts a signed token on each request. This verifies it with Web Crypto (no dependencies).
//
// Env needed in each app:
//   ACCESS_TEAM_DOMAIN  e.g. "gold-athletics.cloudflareaccess.com"
//   ACCESS_AUD          the Application Audience tag from the Access app
//   DEV_USER_EMAIL      optional, local development only: skips the check and signs in as this email

const certCache = { keys: null, fetchedAt: 0 };

function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function getKeys(teamDomain) {
  const fresh = Date.now() - certCache.fetchedAt < 60 * 60 * 1000;
  if (certCache.keys && fresh) return certCache.keys;
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs ${res.status}`);
  const { keys } = await res.json();
  certCache.keys = keys;
  certCache.fetchedAt = Date.now();
  return keys;
}

export async function verifyAccess(request, env) {
  if (env.DEV_USER_EMAIL) return { email: env.DEV_USER_EMAIL.toLowerCase(), dev: true };

  const token =
    request.headers.get('Cf-Access-Jwt-Assertion') ||
    (request.headers.get('Cookie') || '').match(/CF_Authorization=([^;]+)/)?.[1];
  if (!token) return null;

  const [h, p, sig] = token.split('.');
  if (!h || !p || !sig) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));

  const jwk = (await getKeys(env.ACCESS_TEAM_DOMAIN)).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(sig), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) return null;

  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.exp < now || !aud.includes(env.ACCESS_AUD)) return null;
  if (`https://${env.ACCESS_TEAM_DOMAIN}` !== payload.iss) return null;

  return { email: String(payload.email || '').toLowerCase(), dev: false };
}

// Pages Functions middleware: put the signed-in rep on context.data.rep, or answer 401.
export function requireRep() {
  return async (context) => {
    const rep = await verifyAccess(context.request, context.env);
    if (!rep?.email) return new Response('Sign in required', { status: 401 });
    context.data.rep = rep;
    return context.next();
  };
}
