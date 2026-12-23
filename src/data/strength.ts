import { e1rm, inPeriod, type Period } from './aggregate';
import type { Dataset, Group } from './types';
/** r: strength now / strength before. sets: weight of the proof. names: exercises found in both periods. */
export interface Gain { r: number; names: string[] }
export const MIN_TIMES = 3, SWAP = 1.5;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
/**
 * Change in estimated strength (Epley) per main muscle, on the same exercises only.
 * Each exercise needs 3 sessions in both periods; its level is the median of the best set of each session, so one lucky day changes nothing.
 * A change of more than 50 % is treated as another machine and left out. Exercises done often weigh more.
 */
export function strength(d: Dataset, a: Period, b: Period): Partial<Record<Group, Gain>> {
  const best = (p: Period) => { const m = new Map<string, number[]>(); for (const w of d.workouts) if (inPeriod(w, p)) for (const e of w.ex) { const tp = d.templates[e.tid]; if (!tp?.p || (tp.type && tp.type !== 'weight_reps')) continue; const v = Math.max(0, ...e.sets.map(e1rm)); if (v) m.set(e.tid, [...(m.get(e.tid) ?? []), v]); } return m; };
  const A = best(a), B = best(b), sum = new Map<Group, { l: number; w: number; names: string[] }>();
  for (const [tid, y] of B) {
    const x = A.get(tid); if (!x || x.length < MIN_TIMES || y.length < MIN_TIMES) continue; const r = median(y) / median(x); if (r > SWAP || r < 1 / SWAP) continue;
    const tp = d.templates[tid], g = tp.p!, w = Math.min(x.length, y.length), s = sum.get(g) ?? { l: 0, w: 0, names: [] }; s.l += Math.log(r) * w; s.w += w; s.names.push(d.workouts.find(k => k.ex.some(e => e.tid === tid))!.ex.find(e => e.tid === tid)!.name); sum.set(g, s);
  }
  return Object.fromEntries([...sum].map(([g, s]) => [g, { r: Math.exp(s.l / s.w), names: s.names }]));
}
