// Cloudflare Pages Function: /api/sync
// Stores each signed-in person's data in D1 (binding "DB"), separated by their Cloudflare Access email.
//
// POST /api/sync  { since: <cursor>, changes: [{ kind, id, data | null }] }
//   → saves the changes (null = delete), then returns everything changed since the cursor.
// GET  /api/sync  → { email } (who is signed in)
//
// Required settings on the Pages project:
//   Binding  DB            → the D1 database
//   Variable TEAM_DOMAIN   → e.g. https://yourteam.cloudflareaccess.com
//   Variable POLICY_AUD    → the Access application's "Application Audience (AUD) tag"

const KINDS = new Set(['txns', 'cards', 'checks', 'meta']);
const MAX_CHANGES = 30;   // keeps each request under the free plan's per-request query limit
const PAGE = 500;
let certs = null, certsAt = 0, ready = false;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const dec = s => JSON.parse(new TextDecoder().decode(b64u(s)));

// Verify the Cloudflare Access token so nobody can reach the data by faking headers.
async function identity(request, env) {
  if (env.LOCAL_DEV_ONLY_EMAIL) return { email: env.LOCAL_DEV_ONLY_EMAIL }; // local testing with `wrangler pages dev` only
  let team = (env.TEAM_DOMAIN || '').trim().replace(/\/+$/, '');
  if (team && !/^https?:\/\//.test(team)) team = 'https://' + team;
  const aud = (env.POLICY_AUD || '').trim();
  if (!team || !aud) return { error: 'Access is not configured on the server (TEAM_DOMAIN / POLICY_AUD).', status: 503 };
  let token = request.headers.get('cf-access-jwt-assertion');
  if (!token) { const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/); token = m && m[1]; }
  if (!token) return { error: 'Not signed in.', status: 401 };
  const parts = token.split('.');
  if (parts.length !== 3) return { error: 'Bad session.', status: 401 };
  const [h, p, sig] = parts;
  const header = dec(h), payload = dec(p);
  if (!certs || Date.now() - certsAt > 3600e3 || !certs.some(k => k.kid === header.kid)) {
    const r = await fetch(team + '/cdn-cgi/access/certs');
    certs = (await r.json()).keys || []; certsAt = Date.now();
  }
  const jwk = certs.find(k => k.kid === header.kid);
  if (!jwk) return { error: 'Unknown signing key.', status: 401 };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p));
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!valid || !auds.includes(aud) || !payload.exp || payload.exp * 1000 < Date.now() || payload.iss !== team) {
    return { error: 'Session expired.', status: 401 };
  }
  const email = String(payload.email || '').toLowerCase();
  return email ? { email } : { error: 'No email in session.', status: 401 };
}

async function setup(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS items (
      user TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL,
      data TEXT, deleted INTEGER NOT NULL DEFAULT 0,
      rev INTEGER NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY (user, kind, id))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS items_rev ON items (user, rev)')
  ]);
  ready = true;
}

async function guard(request, env) {
  if (!env.DB) return { res: json({ error: 'Database is not connected to the app (binding DB).' }, 503) };
  let who;
  try { who = await identity(request, env); } catch (e) { who = { error: 'Could not check the session.', status: 401 }; }
  if (!who.email) return { res: json({ error: who.error }, who.status || 401) };
  await setup(env);
  return { who };
}

export async function onRequestGet({ request, env }) {
  const g = await guard(request, env); if (g.res) return g.res;
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM items WHERE user = ? AND kind = ? AND deleted = 0').bind(g.who.email, 'txns').first();
  return json({ email: g.who.email, transactions: row ? row.n : 0 });
}

export async function onRequestPost({ request, env }) {
  const g = await guard(request, env); if (g.res) return g.res;
  const user = g.who.email;
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'Bad request.' }, 400); }
  const since = Math.max(0, Number(body.since) || 0);
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, MAX_CHANGES) : [];
  const now = Date.now();
  const stmts = [];
  for (const c of changes) {
    if (!c || !KINDS.has(c.kind) || typeof c.id !== 'string' || !c.id || c.id.length > 200) continue;
    const data = c.data == null ? null : JSON.stringify(c.data);
    if (data && data.length > 500000) continue;
    stmts.push(env.DB.prepare(
      `INSERT INTO items (user, kind, id, data, deleted, rev, updated)
       VALUES (?1, ?2, ?3, ?4, ?5, (SELECT COALESCE(MAX(rev), 0) + 1 FROM items WHERE user = ?1), ?6)
       ON CONFLICT (user, kind, id) DO UPDATE SET
         data = excluded.data, deleted = excluded.deleted, rev = excluded.rev, updated = excluded.updated`
    ).bind(user, c.kind, c.id, data, data ? 0 : 1, now));
  }
  if (stmts.length) await env.DB.batch(stmts);

  // If this phone's cursor is ahead of the server (database was reset), start over from zero.
  const top = await env.DB.prepare('SELECT COALESCE(MAX(rev), 0) AS m FROM items WHERE user = ?').bind(user).first();
  const from = since > (top ? top.m : 0) ? 0 : since;
  const { results } = await env.DB.prepare(
    'SELECT kind, id, data, deleted, rev FROM items WHERE user = ? AND rev > ? ORDER BY rev LIMIT ?'
  ).bind(user, from, PAGE + 1).all();
  const more = results.length > PAGE;
  const rows = results.slice(0, PAGE);
  return json({
    email: user,
    reset: from !== since,
    cursor: rows.length ? rows[rows.length - 1].rev : from,
    more,
    changes: rows.map(r => ({ kind: r.kind, id: r.id, deleted: !!r.deleted, data: r.deleted ? null : JSON.parse(r.data) }))
  });
}
