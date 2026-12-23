import { addWeeks, counts, DAY, exercises, HALF, lastTrained, monday, series, WEEK, type Goals } from './aggregate';
import { LIBRARY } from './demo';
import { GROUPS, type Dataset, type Group, type SetEntry } from './types';
export interface Pick { group: Group; tid: string; name: string; fresh: boolean; sets: number; reps: number; kg: number | null; why: { avg: number; target: number; days: number | null; last: SetEntry | null; up: 'load' | 'reps' | 'new' | 'body' | 'back'; at: number; times: number }; options: { tid: string; name: string }[] }
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const round = (kg: number) => Math.max(0.5, Math.round(kg / (kg >= 20 ? 2.5 : 0.5)) * (kg >= 20 ? 2.5 : 0.5));
/** Average weekly sets per muscle over the last 4 weeks and the current one. */
export function recent(d: Dataset, now = Date.now()): Record<Group, number> {
  const p = { from: addWeeks(monday(now), -4), to: now + 1 }, c = counts(series(d, p)), wk = Math.max(1, (now - p.from) / WEEK), r = {} as Record<Group, number>;
  for (const g of GROUPS) r[g] = c[g].total / wk; return r;
}
export interface Late { g: Group; avg: number; target: number; miss: number; days: number | null; rested: boolean }
/** Muscles at least one weekly set below their own goal. First: the smallest share of its goal. Rested: not trained directly for 2 days. */
export function late(d: Dataset, goals: Goals, now = Date.now()): Late[] {
  const avg = recent(d, now); return GROUPS.filter(g => goals[g] - avg[g] >= 1).map(g => { const l = lastTrained(d, g), days = l ? Math.floor((now - l) / DAY) : null, target = goals[g]; return { g, avg: avg[g], target, miss: target - avg[g], days, rested: days === null || days >= 2 }; }).sort((a, b) => a.avg / a.target - b.avg / b.target);
}
/** Minutes one working set takes this person, rests, warm-ups and changes of machine included: median of the last 30 timed sessions. n = 0: not enough of them, 3 minutes. */
export function pace(d: Dataset, now = Date.now()): { per: number; n: number } {
  const r = d.workouts.filter(w => w.t <= now && w.min && w.min >= 10 && w.min <= 240).map(w => ({ m: w.min!, n: w.ex.reduce((s, e) => s + e.sets.length, 0) })).filter(x => x.n >= 4).slice(0, 30).map(x => x.m / x.n).sort((a, b) => a - b), n = r.length;
  return n < 5 ? { per: 3, n: 0 } : { per: clamp((r[(n - 1) >> 1] + r[n >> 1]) / 2, 1.5, 6), n };
}
/** Sets for each muscle, in order: up to 3 each while the time lasts, then what is left goes to the furthest behind, up to its need. */
export function share(need: number[], room: number, size = 6): number[] {
  const r = need.map(() => 0); let left = Math.max(2, room), k = 0;
  need.forEach((n, i) => { const s = Math.min(3, n, left); if (k < size && s >= Math.min(2, n)) { r[i] = s; left -= s; k++; } });
  for (let more = true; more && left > 0;) { more = false; for (let i = 0; i < r.length && left > 0; i++) if (r[i] && r[i] < need[i]) { r[i]++; left--; more = true; } }
  return r;
}
/** Catch-up session that fits in the given minutes: one exercise per late and rested muscle, with the sets it misses each week (2 to 5). */
export function nextSession(d: Dataset, goals: Goals, mins: number, now = Date.now(), fr = false): Pick[] {
  const year = { from: now - 365 * DAY, to: now + 1 }, ids = new Map(Object.entries(d.templates).map(([id, x]) => [x.name, id])), said = (tid: string) => d.workouts.flatMap(w => w.ex).find(e => e.tid === tid)?.name, L = late(d, goals, now).filter(x => x.rested), sh = share(L.map(x => clamp(Math.ceil(x.miss), 2, 5)), Math.floor(mins / pace(d, now).per + 1e-9));
  return L.flatMap((x, i) => {
    const known = exercises(d, x.g, year).filter(e => !e.assist), best = known[0], sets = sh[i]; if (!sets) return [];
    // the same exercise in Hevy's own list, whose names are in English: found there, it brings its real history
    const lib = LIBRARY.filter(r => r[3] === x.g).map(r => { const tid = d.templates[r[0]] ? r[0] : ids.get(r[1]) ?? 'lib:' + r[0]; return { tid, name: said(tid) ?? r[fr ? 2 : 1] }; }), options = [...known.map(e => ({ tid: e.tid, name: e.name })), ...lib.filter(o => !known.some(k => k.tid === o.tid || k.name === o.name))].slice(0, 8);
    return options.length ? [plan(d, x, best ? { tid: best.tid, name: best.name } : options[0], sets, x.target, options, now)] : [];
  });
}
/** Weekly sets each muscle would gain if this session were done once a week. Same counting as everywhere: 1 and 0.5. */
export function gain(d: Dataset, picks: Pick[]): Record<Group, number> {
  const r = Object.fromEntries(GROUPS.map(g => [g, 0])) as Record<Group, number>;
  for (const k of picks) { const row = LIBRARY.find(x => 'lib:' + x[0] === k.tid), s = d.templates[k.tid]?.s ?? row?.[4] ?? []; r[k.group] += k.sets; for (const g of s) if (g !== k.group) r[g] += HALF * k.sets; }
  return r;
}
/** After a long break from an exercise, start lighter instead of adding: 10 % less after 4 weeks, 20 % after 12. A careful choice, not a measured one. */
const ease = (days: number) => days >= 84 ? 0.8 : days >= 28 ? 0.9 : 1;
export function plan(d: Dataset, x: { g: Group; avg: number; days: number | null }, o: { tid: string; name: string }, sets: number, target: number, options: Pick['options'], now = Date.now()): Pick {
  const hist = d.workouts.filter(w => w.ex.some(e => e.tid === o.tid)), last = hist[0]?.ex.find(e => e.tid === o.tid), l = last?.sets ?? [];
  let reps = 10, kg: number | null = null, up: Pick['why']['up'] = 'new'; const ref = l[0] ?? null, at = hist[0]?.t ?? 0, k = ease((now - at) / DAY);
  if (ref) {
    const min = Math.min(...l.map(s => s.reps ?? 0)); reps = Math.max(5, Math.min(15, ref.reps ?? 10)); kg = ref.kg;
    if (k < 1) { up = 'back'; if (kg) kg = Math.min(kg, round(kg * k)); else reps = Math.max(5, Math.round(reps * k)); } else if (!kg) { up = 'body'; reps = Math.min(20, reps + 1); } else if (min >= 12 || (min >= 10 && l.length >= 3)) { up = 'load'; const n = round(kg * 1.025); kg = n > kg ? n : kg + (kg >= 20 ? 2.5 : 0.5); reps = Math.max(8, reps - 2); } else { up = 'reps'; reps = Math.min(15, reps + 1); }
  }
  return { group: x.g, tid: o.tid, name: o.name, fresh: !ref, sets, reps, kg, why: { avg: x.avg, target, days: x.days, last: ref, up, at, times: hist.length }, options };
}
