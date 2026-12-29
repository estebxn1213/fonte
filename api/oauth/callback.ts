import { C, cookie, cookies, env, exchange, go, keep, redirectUri } from '../_lib.js';
export async function GET(r: Request) {
  const q = new URL(r.url).searchParams, done = cookie(C.state, '', 0), { id, secret } = env();
  if (q.get('error')) return go('/?connect=declined', [done]);
  const state = q.get('state'), code = q.get('code'), mine = cookies(r)[C.state];
  /* On a phone the Hevy app takes over this step, then hands back to the default browser, which may not be the one that started. The code is left unused: only the browser that asked may finish. */
  if (id && secret && code && state && !mine) return go('/?connect=elsewhere');
  if (!id || !secret || !code || !state || state !== mine) return go('/?connect=failed', [done]);
  try { const t = await exchange({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(r) }); return t ? go('/?connect=ok#/body', [done, ...keep(t).set]) : go('/?connect=failed', [done]); } catch { return go('/?connect=failed', [done]); }
}
