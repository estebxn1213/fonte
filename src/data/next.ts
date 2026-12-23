import { addWeeks, counts, DAY, exercises, HALF, lastTrained, monday, series, WEEK } from './aggregate';
import { LIBRARY } from './demo';
import type { Dataset, Group, SetEntry } from './types';
export interface Pick { group: Group; tid: string; name: string; fresh: boolean; sets: number; reps: number; kg: number | null; why: { avg: number; target: number; days: number | null; last: SetEntry | null; up: 'load' | 'reps' | 'new' | 'body'; times: number }; options: { tid: string; name: string }[] }
const MAIN: Group[] = ['chest', 'shoulders', 'biceps', 'triceps', 'lats', 'upper_back', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves', 'lower_back'];
const round = (kg: number) => Math.max(0.5, Math.round(kg / (kg >= 20 ? 2.5 : 0.5)) * (kg >= 20 ? 2.5 : 0.5));
/** Muscles furthest below the weekly target over the last 4 weeks, rested for at least 2 days. */
export function nextSession(d: Dataset, target = 10, now = Date.now(), size = 5): Pick[] {
  const p = { from: addWeeks(monday(now), -4), to: now + 1 }, s = series(d, p), c = counts(s), wk = Math.max(1, (now - p.from) / WEEK), year = { from: now - 365 * DAY, to: now + 1 };
  const late = MAIN.map(g => { const l = lastTrained(d, g); return { g, avg: (c[g].direct + HALF * c[g].assist) / wk, days: l ? Math.floor((now - l) / DAY) : null }; })
    .filter(x => (x.days === null || x.days >= 2) && x.avg < target).sort((a, b) => a.avg - b.avg).slice(0, size);
  return late.map(x => {
    const known = exercises(d, x.g, year).filter(e => !e.assist), best = known[0], sets = target - x.avg > 5 ? 4 : 3;
    const lib = LIBRARY.filter(r => r[3] === x.g).map(r => ({ tid: 'lib:' + r[0], name: d.templates[r[0]]?.name ?? r[1] })), options = [...known.map(e => ({ tid: e.tid, name: e.name })), ...lib.filter(o => !known.some(k => k.name === o.name))].slice(0, 8);
    return plan(d, x, best ? { tid: best.tid, name: best.name } : options[0] ?? { tid: 'lib:none', name: '' }, sets, target, options);
  });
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
