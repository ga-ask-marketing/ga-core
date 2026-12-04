// App-to-app calls inside the hub. Each app exposes GET /api/status/mine?email=… protected by a shared secret,
// so the hub can show one "My requests" list without the apps sharing a database.
//
// Env in the hub:   APPS  JSON, e.g. {"design":"https://ga-design-requests.pages.dev","outreach":"…","kickoff":"…"}
//                   APP_SHARED_SECRET
// Env in each app:  APP_SHARED_SECRET (same value)

export async function fetchMyRequests(env, email, { timeoutMs = 4000 } = {}) {
  const apps = JSON.parse(env.APPS || '{}');
  const calls = Object.entries(apps).map(async ([tool, base]) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/api/status/mine?email=${encodeURIComponent(email)}`, {
        headers: { 'X-GA-App-Secret': env.APP_SHARED_SECRET },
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
