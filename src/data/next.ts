import { addWeeks, counts, DAY, exercises, HALF, lastTrained, monday, series, WEEK } from './aggregate';
import { LIBRARY } from './demo';
import { GROUPS, type Dataset, type Group, type SetEntry } from './types';
export interface Pick { group: Group; tid: string; name: string; fresh: boolean; sets: number; reps: number; kg: number | null; why: { avg: number; target: number; days: number | null; last: SetEntry | null; up: 'load' | 'reps' | 'new' | 'body'; times: number }; options: { tid: string; name: string }[] }
const MAIN: Group[] = ['chest', 'shoulders', 'biceps', 'triceps', 'lats', 'upper_back', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves', 'lower_back'];
const round = (kg: number) => Math.max(0.5, Math.round(kg / (kg >= 20 ? 2.5 : 0.5)) * (kg >= 20 ? 2.5 : 0.5));
/** Average weekly sets per muscle over the last 4 weeks and the current one. */
export function recent(d: Dataset, now = Date.now()): Record<Group, number> {
  const p = { from: addWeeks(monday(now), -4), to: now + 1 }, c = counts(series(d, p)), wk = Math.max(1, (now - p.from) / WEEK), r = {} as Record<Group, number>;
  for (const g of GROUPS) r[g] = c[g].total / wk; return r;
}
export interface Late { g: Group; avg: number; miss: number; days: number | null; rested: boolean }
/** Muscles at least one weekly set below the goal, furthest behind first. Rested: not trained directly for 2 days. */
export function late(d: Dataset, target = 10, now = Date.now()): Late[] {
  const avg = recent(d, now); return MAIN.map(g => { const l = lastTrained(d, g), days = l ? Math.floor((now - l) / DAY) : null; return { g, avg: avg[g], miss: target - avg[g], days, rested: days === null || days >= 2 }; }).filter(x => x.miss >= 1).sort((a, b) => b.miss - a.miss);
}
/** Catch-up session: one exercise per late and rested muscle, with the sets it misses each week (2 to 5). */
export function nextSession(d: Dataset, target = 10, now = Date.now(), size = 5): Pick[] {
  const year = { from: now - 365 * DAY, to: now + 1 };
  return late(d, target, now).filter(x => x.rested).slice(0, size).map(x => {
    const known = exercises(d, x.g, year).filter(e => !e.assist), best = known[0], sets = Math.min(5, Math.max(2, Math.ceil(x.miss)));
    const lib = LIBRARY.filter(r => r[3] === x.g).map(r => ({ tid: 'lib:' + r[0], name: d.templates[r[0]]?.name ?? r[1] })), options = [...known.map(e => ({ tid: e.tid, name: e.name })), ...lib.filter(o => !known.some(k => k.name === o.name))].slice(0, 8);
    return plan(d, x, best ? { tid: best.tid, name: best.name } : options[0] ?? { tid: 'lib:none', name: '' }, sets, target, options);
  });
}
/** Weekly sets each muscle would gain if this session were done once a week. Same counting as everywhere: 1 and 0.5. */
export function gain(d: Dataset, picks: Pick[]): Record<Group, number> {
  const r = Object.fromEntries(GROUPS.map(g => [g, 0])) as Record<Group, number>;
  for (const k of picks) { const row = LIBRARY.find(x => 'lib:' + x[0] === k.tid), s = d.templates[k.tid]?.s ?? row?.[4] ?? []; r[k.group] += k.sets; for (const g of s) if (g !== k.group) r[g] += HALF * k.sets; }
  return r;
}
export function plan(d: Dataset, x: { g: Group; avg: number; days: number | null }, o: { tid: string; name: string }, sets: number, target: number, options: Pick['options']): Pick {
  const hist = d.workouts.filter(w => w.ex.some(e => e.tid === o.tid)), last = hist[0]?.ex.find(e => e.tid === o.tid), l = last?.sets ?? [];
  let reps = 10, kg: number | null = null, up: Pick['why']['up'] = 'new'; const ref = l[0] ?? null;
  if (ref) {
    const min = Math.min(...l.map(s => s.reps ?? 0)); reps = Math.max(5, Math.min(15, ref.reps ?? 10)); kg = ref.kg;
    if (!kg) { up = 'body'; reps = Math.min(20, reps + 1); } else if (min >= 12 || (min >= 10 && l.length >= 3)) { up = 'load'; const n = round(kg * 1.025); kg = n > kg ? n : kg + (kg >= 20 ? 2.5 : 0.5); reps = Math.max(8, reps - 2); } else { up = 'reps'; reps = Math.min(15, reps + 1); }
  }
  return { group: x.g, tid: o.tid, name: o.name, fresh: !ref, sets, reps, kg, why: { avg: x.avg, target, days: x.days, last: ref, up, times: hist.length }, options };
}
