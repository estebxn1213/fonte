import { GROUPS, type Dataset, type Group, type SetEntry, type Workout } from './types';

export const DAY = 86400000, WEEK = 7 * DAY;
/** Monday 00:00 local time of the week that contains t */
export function monday(t: number) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
export function addWeeks(m: number, n: number) { const d = new Date(m); d.setDate(d.getDate() + 7 * n); return d.getTime(); }
/** ISO 8601 week number */
export function isoWeek(m: number) { const d = new Date(m); d.setDate(d.getDate() + 3); const y = d.getFullYear(), j = new Date(y, 0, 4); return { year: y, week: 1 + Math.round((monday(d.getTime()) - monday(j.getTime())) / WEEK) }; }

export interface Period { from: number; to: number } // [from, to)
export interface Volume { direct: number; assist: number; total: number }
export type Counts = Record<Group, Volume>;
export interface Series { weeks: number[]; direct: Float64Array[]; assist: Float64Array[]; sets: number[]; sessions: number[]; loose: number; period: Period } // loose: sets without a muscle (cardio, full body), only in the total

export const HALF = 0.5;
export const inPeriod = (w: Workout, p: Period) => w.t >= p.from && w.t < p.to;

/** One row per week. Warm-ups were dropped at import: every set here is a working set. */
export function series(d: Dataset, p: Period): Series {
  const weeks: number[] = []; for (let m = monday(p.from); m < p.to; m = addWeeks(m, 1)) weeks.push(m);
  const mk = () => weeks.map(() => new Float64Array(GROUPS.length)), s: Series = { weeks, direct: mk(), assist: mk(), sets: weeks.map(() => 0), sessions: weeks.map(() => 0), loose: 0, period: p };
  const at = new Map(weeks.map((m, i) => [m, i]));
  for (const w of d.workouts) {
    if (!inPeriod(w, p)) continue; const i = at.get(monday(w.t)); if (i === undefined) continue;
    s.sessions[i]++;
    for (const e of w.ex) {
      const n = e.sets.length, tp = d.templates[e.tid]; s.sets[i] += n; if (!tp) continue; if (!tp.p && !tp.s.length) s.loose += n;
      if (tp.p) s.direct[i][GROUPS.indexOf(tp.p)] += n;
      for (const g of tp.s) if (g !== tp.p) s.assist[i][GROUPS.indexOf(g)] += n;
    }
  }
  return s;
}
/** Sum of weeks a..b inclusive. total = direct sets + half of the assistance sets. */
export function counts(s: Series, a = 0, b = s.weeks.length - 1, half = true): Counts {
  const r = {} as Counts;
  GROUPS.forEach((g, k) => { let d = 0, x = 0; for (let i = a; i <= b; i++) { d += s.direct[i][k]; x += s.assist[i][k]; } r[g] = { direct: d, assist: x, total: d + (half ? HALF * x : 0) }; });
  return r;
}
/** Weekly goal per muscle, in sets (assisting sets count half). 0 = no goal. */
export type Goals = Record<Group, number>;
/** Starting goals: more for the big muscles, less for the small ones. The user changes them. */
export const GOALS: Goals = { chest: 10, shoulders: 10, biceps: 8, triceps: 8, forearms: 0, lats: 12, upper_back: 12, traps: 0, lower_back: 6, abdominals: 8, glutes: 10, abductors: 0, adductors: 0, quadriceps: 12, hamstrings: 10, calves: 8, neck: 0 };
/** SCALE: sets per week that fill the body and the bars of a muscle without a goal */
export const MAX_GOAL = 30, SCALE = 10, scaleOf = (goals: Goals, g: Group) => goals[g] || SCALE;
export type Reference = { mode: 'top' } | { mode: 'target'; goals: Goals };
/** 0..1 per muscle. "top": 1 = topTotal sets, see clay(). "target": 1 = the weekly goal of that muscle, on average. */
export function levels(c: Counts, ref: Reference, topTotal: number, weeks: number): Record<Group, number> {
  const r = {} as Record<Group, number>;
  for (const g of GROUPS) { const den = ref.mode === 'top' ? topTotal : scaleOf(ref.goals, g) * Math.max(1, weeks); r[g] = den > 0 ? Math.min(1, c[g].total / den) : 0; } return r;
}
/** Full size for a period, in sets. A period with more sets gives a bigger body; only the whole history reaches full size. The square root keeps short periods readable. */
export const clay = (periodTop: number, allTop: number) => Math.sqrt(periodTop * Math.max(periodTop, allTop));
export const top = (c: Counts) => Math.max(0, ...GROUPS.map(g => c[g].total));
export const ranked = (c: Counts) => [...GROUPS].sort((a, b) => c[b].total - c[a].total);
export const totalSets = (s: Series, a = 0, b = s.weeks.length - 1) => s.sets.slice(a, b + 1).reduce((x, y) => x + y, 0);

/** Epley estimate, only meaningful up to about 12 reps */
export const e1rm = (s: SetEntry) => s.kg && s.reps ? s.kg * (1 + Math.min(s.reps, 12) / 30) : 0;
export interface ExerciseStat { tid: string; name: string; sets: number; assist: boolean; last: number; best: SetEntry | null; bestAt: number; jump: boolean; history: { t: number; v: number }[] }
/** A jump of more than 25 % in under 21 days is treated as another machine, not as a record. */
export const JUMP = 1.25, JUMP_DAYS = 21;
export function exercises(d: Dataset, g: Group, p: Period): ExerciseStat[] {
  const m = new Map<string, ExerciseStat>();
  for (const w of [...d.workouts].sort((a, b) => a.t - b.t)) {
    if (!inPeriod(w, p)) continue;
    for (const e of w.ex) {
      const tp = d.templates[e.tid]; if (!tp || !e.sets.length || (tp.p !== g && !tp.s.includes(g))) continue;
      const s = m.get(e.tid) ?? { tid: e.tid, name: e.name, sets: 0, assist: tp.p !== g, last: 0, best: null, bestAt: 0, jump: false, history: [] }; m.set(e.tid, s);
      s.name = e.name; s.sets += e.sets.length; s.last = w.t; let b: SetEntry | null = null; for (const x of e.sets) if (e1rm(x) > (b ? e1rm(b) : 0)) b = x;
      if (!b) continue; const v = e1rm(b), prev = s.best ? e1rm(s.best) : 0, lastT = s.history.at(-1)?.t ?? 0;
      s.history.push({ t: w.t, v }); if (prev && v > prev * JUMP && w.t - lastT < JUMP_DAYS * DAY) { s.jump = true; continue; }
      if (v > prev) { s.best = b; s.bestAt = w.t; }
    }
  }
  return [...m.values()].sort((a, b) => +a.assist - +b.assist || b.sets - a.sets);
}
export function lastTrained(d: Dataset, g: Group) { let r = 0; for (const w of d.workouts) if (w.t > r && w.ex.some(e => e.sets.length && d.templates[e.tid]?.p === g)) r = w.t; return r; }

export interface Month { from: number; to: number; sets: number; sessions: number; /** average sets per week */ per: Record<Group, number> }
/** The last n calendar months, from the first one with a session. The running month is averaged on the days already gone. */
export function months(d: Dataset, now = Date.now(), n = 12): Month[] {
  const D = new Date(now), first = d.workouts.reduce((m, w) => Math.min(m, w.t), Infinity), end = new Date(now); end.setHours(24, 0, 0, 0); const out: Month[] = [];
  for (let k = n - 1; k >= 0; k--) {
    const from = new Date(D.getFullYear(), D.getMonth() - k, 1).getTime(), to = Math.min(end.getTime(), new Date(D.getFullYear(), D.getMonth() - k + 1, 1).getTime()); if (to <= first) continue;
    const s = series(d, { from, to }), c = counts(s), w = Math.max(1, (to - Math.max(from, first)) / WEEK); out.push({ from, to, sets: totalSets(s), sessions: s.sessions.reduce((a, b) => a + b, 0), per: Object.fromEntries(GROUPS.map(g => [g, c[g].total / w])) as Record<Group, number> });
  }
  return out;
}
/** Sets per muscle of one session, counted like everywhere else. */
export const sessionCounts = (d: Dataset, w: Workout) => counts(series({ ...d, workouts: [w] }, { from: w.t, to: w.t + 1 }));

export type PeriodKey = 'y0' | 'y1' | '12m' | '12w' | 'all';
export function periodOf(k: PeriodKey, d: Dataset, now = Date.now()): Period {
  const y = new Date(now).getFullYear(), end = new Date(now); end.setHours(24, 0, 0, 0); const to = end.getTime();
  // averages start at the first logged session, not before
  const first = monday(d.workouts.reduce((m, w) => Math.min(m, w.t), to)), clip = (p: Period): Period => first > p.from && first < p.to ? { from: first, to: p.to } : p;
  if (k === 'y0') return clip({ from: new Date(y, 0, 1).getTime(), to });
  if (k === 'y1') return clip({ from: new Date(y - 1, 0, 1).getTime(), to: new Date(y, 0, 1).getTime() });
  if (k === '12w') return clip({ from: addWeeks(monday(now), -11), to });
  if (k === 'all') return { from: first, to };
  return clip({ from: addWeeks(monday(now), -51), to });
}
