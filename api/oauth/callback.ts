import { C, cookie, cookies, env, exchange, go, keep, redirectUri } from '../_lib.js';
export async function GET(r: Request) {
  const q = new URL(r.url).searchParams, done = cookie(C.state, '', 0), { id, secret } = env();
  if (q.get('error')) return go('/?connect=declined', [done]);
  const state = q.get('state'), code = q.get('code'); if (!id || !secret || !code || !state || state !== cookies(r)[C.state]) return go('/?connect=failed', [done]);
  try { const t = await exchange({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(r) }); return t ? go('/?connect=ok#/body', [done, ...keep(t).set]) : go('/?connect=failed', [done]); } catch { return go('/?connect=failed', [done]); }
}
