/* Shared by the four OAuth functions. Nothing is stored or logged: tokens only live in the visitor's own HttpOnly cookies. */
export const AUTHORIZE = 'https://hevy.com/oauth/authorize', TOKEN = 'https://hevy.com/api/token';
export const C = { state: '__Host-fonte_state', access: '__Host-fonte_at', refresh: '__Host-fonte_rt' };
export const cookie = (k: string, v: string, maxAge: number) => `${k}=${encodeURIComponent(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAge))}`;
export const cookies = (r: Request) => Object.fromEntries((r.headers.get('cookie') ?? '').split(/;\s*/).filter(Boolean).map(p => { const i = p.indexOf('='); let v = p.slice(i + 1); try { v = decodeURIComponent(v); } catch { /* keep raw */ } return [p.slice(0, i), v]; }));
/** Either pair of names works. Trimmed, because a pasted key often brings a space or a line break. */
export const env = () => ({ id: (process.env.HEVY_CLIENT_ID || process.env.CLIENT_KEY_ID)?.trim(), secret: (process.env.HEVY_CLIENT_SECRET || process.env.CLIENT_KEY_SECRET)?.trim() });
export const redirectUri = (r: Request) => process.env.HEVY_REDIRECT_URI ?? `${new URL(r.url).origin}/api/oauth/callback`;
export function reply(status: number, body: unknown, set: string[] = []) { const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' }); set.forEach(c => h.append('set-cookie', c)); return new Response(JSON.stringify(body), { status, headers: h }); }
export function go(to: string, set: string[] = []) { const h = new Headers({ location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); set.forEach(c => h.append('set-cookie', c)); return new Response(null, { status: 302, headers: h }); }
export interface Tokens { access_token: string; refresh_token: string; expires_in: number }
/** null: Hevy refused the code or token. Throws when Hevy is unreachable, so that cookies are kept. */
export async function exchange(p: Record<string, string>): Promise<Tokens | null> {
  const { id, secret } = env();
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ client_id: id!, client_secret: secret!, ...p }) });
  if (r.status >= 500 || r.status === 429) throw new Error('hevy unavailable'); if (!r.ok) return null;
  const j = await r.json(); return j.access_token && j.refresh_token ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_in: Number(j.expires_in) || 3600 } : null;
}
export const keep = (t: Tokens) => { const exp = Date.now() + t.expires_in * 1000; return { exp, set: [cookie(C.access, `${exp}.${t.access_token}`, t.expires_in), cookie(C.refresh, t.refresh_token, 60 * 86400)] }; };
export const clear = () => [C.state, C.access, C.refresh].map(k => cookie(k, '', 0));
/** The custom header cannot be sent by another site without a CORS preflight, which we never accept. */
export const sameSite = (r: Request) => r.headers.get('x-fonte') === '1' && (!r.headers.get('origin') || r.headers.get('origin') === new URL(r.url).origin);
