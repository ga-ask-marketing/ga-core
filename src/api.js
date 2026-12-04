// App-to-app calls inside the hub. Each app exposes GET /api/status/mine?email=… protected by a shared secret,
// so the hub can show one "My requests" list without the apps sharing a database.
//
// Env in the hub:   APPS  JSON, e.g. {"design":"https://ga-design-requests.pages.dev","outreach":"…","kickoff":"…"}
//                   APP_SHARED_SECRET
// Env in each app:  APP_SHARED_SECRET (same value)
//
// Every app sits behind Cloudflare Access, so server-to-server calls also carry an Access service token:
//   ACCESS_CLIENT_ID, ACCESS_CLIENT_SECRET  (Zero Trust > Access controls > Service credentials, token "ga-apps")
// Each Access app has a Service Auth policy that accepts that token.

export function appHeaders(env, extra = {}) {
  const h = { 'X-GA-App-Secret': env.APP_SHARED_SECRET || '', ...extra };
  if (env.ACCESS_CLIENT_ID && env.ACCESS_CLIENT_SECRET) {
    h['CF-Access-Client-Id'] = env.ACCESS_CLIENT_ID;
    h['CF-Access-Client-Secret'] = env.ACCESS_CLIENT_SECRET;
  }
  return h;
}

// Look up a rep in the hub (the one rep list every app uses). Returns {email,name,role} or null.
// Env: HUB_URL, plus the app-call env above. Cached per worker for 5 minutes.
const repCache = new Map();
export async function fetchRep(env, email, { timeoutMs = 4000 } = {}) {
  const key = String(email || '').toLowerCase();
  const hit = repCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.rep;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.HUB_URL}/api/internal/rep?email=${encodeURIComponent(key)}`, {
      headers: appHeaders(env), signal: ctrl.signal,
    });
    if (res.status === 404) { repCache.set(key, { rep: null, at: Date.now() }); return null; }
    if (!res.ok) throw new Error(`hub ${res.status}`);
    const { rep } = await res.json();
    repCache.set(key, { rep, at: Date.now() });
    return rep;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchMyRequests(env, email, { timeoutMs = 4000 } = {}) {
  const apps = JSON.parse(env.APPS || '{}');
  const calls = Object.entries(apps).map(async ([tool, base]) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/api/status/mine?email=${encodeURIComponent(email)}`, {
        headers: appHeaders(env),
        signal: ctrl.signal,
      });
      if (!res.ok) return { tool, items: [], error: `HTTP ${res.status}` };
      const body = await res.json();
      return { tool, items: body.items || [] };
    } catch (e) {
      return { tool, items: [], error: 'unreachable' };
    } finally {
      clearTimeout(t);
    }
  });
  return Promise.all(calls);
}

export function isAppCall(request, env) {
  const got = request.headers.get('X-GA-App-Secret');
  return Boolean(env.APP_SHARED_SECRET) && got === env.APP_SHARED_SECRET;
}
