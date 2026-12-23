import { C, clear, cookies, env, exchange, keep, reply, sameSite } from '../_lib.js';
/** Gives the page its own short-lived access token, refreshed when needed. */
export async function POST(r: Request) {
  if (!sameSite(r)) return reply(403, { error: 'forbidden' });
  const c = cookies(r), a = c[C.access] ?? '', i = a.indexOf('.'), exp = Number(a.slice(0, i)); if (i > 0 && exp > Date.now() + 120000) return reply(200, { access_token: a.slice(i + 1), expires_at: exp });
  const { id, secret } = env(); if (!c[C.refresh] || !id || !secret) return reply(401, { error: 'not connected' });
  try { const t = await exchange({ grant_type: 'refresh_token', refresh_token: c[C.refresh] }); if (!t) return reply(401, { error: 'expired' }, clear()); const k = keep(t); return reply(200, { access_token: t.access_token, expires_at: k.exp }, k.set); } catch { return reply(503, { error: 'hevy unavailable' }); }
}
