import { isGroup, type Dataset, type ExerciseEntry, type Template, type Workout } from './types';
/* The browser talks to Hevy directly. Our server only swaps the OAuth code and refreshes the token. */
export const API = 'https://api.hevyapp.com';
export class AuthError extends Error {}
let token: { value: string; exp: number } | null = null, pending: Promise<string> | null = null;
/** One refresh at a time, in every open tab: Hevy refresh tokens work only once. */
const alone = <T>(f: () => Promise<T>): Promise<T> => navigator.locks ? navigator.locks.request('fonte-session', f) as Promise<T> : f();
export function accessToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60000) return Promise.resolve(token.value);
  return (pending ??= alone(() => fetch('/api/oauth/session', { method: 'POST', headers: { 'x-fonte': '1' } })).then(async r => {
    if (!r.ok) throw new AuthError(String(r.status)); const j = await r.json(); token = { value: j.access_token, exp: j.expires_at }; return token.value;
  }).finally(() => { pending = null; }));
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function get(path: string, tries = 4): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, { headers: { Authorization: `Bearer ${await accessToken()}`, accept: 'application/json' } });
    if (r.ok) return r.json(); if (r.status === 404) return {}; // Hevy answers 404 for a page that does not exist: an empty account
    if (r.status === 401 && i === 0) { token = null; continue; }
    if (r.status === 401 || r.status === 403) throw new AuthError(String(r.status));
    if ((r.status === 429 || r.status >= 500) && i < tries) { await sleep(1500 * 2 ** i); continue; }
    throw new Error(`Hevy ${r.status}`);
  }
}
async function pages(path: string, size: number, key: string, onPage: (done: number, total: number) => void) {
  const first = await get(`${path}?page=1&pageSize=${size}`), n: number = first.page_count ?? 1, out: any[][] = [first[key] ?? []]; let next = 2, done = 1; onPage(done, n);
  const worker = async () => { while (next <= n) { const p = next++; out[p - 1] = (await get(`${path}?page=${p}&pageSize=${size}`))[key] ?? []; onPage(++done, n); } };
  await Promise.all(Array.from({ length: 5 }, worker)); return out.flat();
}
export function normalize(raw: any[], tpls: any[]): Pick<Dataset, 'workouts' | 'templates' | 'warmups' | 'unmatched'> {
  const templates: Record<string, Template> = {}; let warmups = 0, unmatched = 0;
  for (const t of tpls) templates[t.id] = { name: t.title, type: t.type, p: isGroup(t.primary_muscle_group) ? t.primary_muscle_group : null, s: [...new Set((t.secondary_muscle_groups ?? []).filter(isGroup))] as Template['s'] };
  const seen = new Set<string>(), workouts: Workout[] = [];
  for (const w of raw) {
    if (seen.has(w.id)) continue; seen.add(w.id); // a session saved while we page through shifts the pages
    const ex: ExerciseEntry[] = [];
    for (const e of w.exercises ?? []) {
      const all = e.sets ?? [], sets = all.filter((s: any) => s.type !== 'warmup'); warmups += all.length - sets.length; if (!templates[e.exercise_template_id]) unmatched += sets.length;
      if (sets.length) ex.push({ tid: e.exercise_template_id, name: e.title, sets: sets.map((s: any) => ({ kg: s.weight_kg ?? null, reps: s.reps ?? null, sec: s.duration_seconds ?? null })) });
    }
    const t = Date.parse(w.start_time), min = (Date.parse(w.end_time ?? '') - t) / 60000;
    workouts.push({ id: w.id, t, title: w.title ?? '', ex, ...(min > 0 ? { min } : {}) });
  }
  return { workouts: workouts.sort((a, b) => b.t - a.t), templates, warmups, unmatched };
}
export async function loadHevy(progress: (f: number) => void): Promise<Dataset> {
  const p = { a: [0, 1], b: [0, 1] }, tell = () => progress((p.a[0] + p.b[0]) / (p.a[1] + p.b[1]));
  const [info, w, t] = await Promise.all([get('/v1/user/info').catch(e => { if (e instanceof AuthError) throw e; return null; }), pages('/v1/workouts', 10, 'workouts', (d, n) => { p.a = [d, n]; tell(); }), pages('/v1/exercise_templates', 100, 'exercise_templates', (d, n) => { p.b = [d, n]; tell(); })]);
  const u = info?.data ?? info; return { demo: false, unit: u?.weight_unit === 'lbs' ? 'lbs' : 'kg', ...normalize(w, t) };
}
export async function disconnect() { token = null; await fetch('/api/oauth/logout', { method: 'POST', headers: { 'x-fonte': '1' } }).catch(() => {}); }
