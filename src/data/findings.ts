import { addWeeks, counts, DAY, exercises, HALF, inPeriod, monday, series, WEEK, type Period } from './aggregate';
import { strength } from './strength';
import { GROUPS, type Dataset, type Group } from './types';
/** Things a list of sessions does not show. Each one carries its numbers, so that the screen can prove what it says. */
export type Finding = { score: number; g: Group[] } & (
  | { k: 'hidden'; share: number; direct: number; assist: number; names: string[] }
  | { k: 'pair'; x: number; a: number; b: number }
  | { k: 'free' | 'flat'; r: number; was: number; is: number; n: number }
  | { k: 'drop'; pct: number; was: number; is: number }
  | { k: 'last'; n: number; of: number });
const PAIRS: [Group, Group][] = [['chest', 'lats'], ['quadriceps', 'hamstrings'], ['biceps', 'triceps'], ['abdominals', 'lower_back']];
/** The neck and the hip rotators are rarely a choice: nothing to learn from them. */
const SKIP = new Set<Group>(['neck', 'abductors', 'adductors']), ALL = GROUPS.filter(g => !SKIP.has(g));
const best = <T extends Finding>(l: T[]) => l.sort((a, b) => b.score - a.score)[0];
/** Average weekly sets per muscle in a period, counted from the first session ever logged. */
export function weekly(d: Dataset, p: Period): Record<Group, number> { const first = d.workouts.at(-1)?.t ?? p.to, c = counts(series(d, p)), w = Math.max(1, (p.to - Math.max(p.from, Math.min(first, p.to))) / WEEK); return Object.fromEntries(GROUPS.map(g => [g, c[g].total / w])) as Record<Group, number>; }

export function findings(d: Dataset, p: Period, now = Date.now(), max = 3): Finding[] {
  const c = counts(series(d, p)), out: (Finding | undefined)[] = [], W = d.workouts.filter(w => inPeriod(w, p)); if (W.length < 8) return [];
  // work that happens as a side effect of other exercises
  out.push(best(ALL.filter(g => c[g].total >= 20).map(g => ({ k: 'hidden' as const, g: [g], share: HALF * c[g].assist / c[g].total, direct: c[g].direct, assist: c[g].assist, names: exercises(d, g, p).filter(e => e.assist).slice(0, 2).map(e => e.name), score: 0.8 * HALF * c[g].assist / c[g].total })).filter(x => x.share >= 0.6)));
  // two muscles that face each other
  out.push(best(PAIRS.map(([a, b]) => c[a].total >= c[b].total ? [a, b] : [b, a]).filter(([a, b]) => c[a].total >= 30 && c[b].total > 0).map(([a, b]) => ({ k: 'pair' as const, g: [a, b] as Group[], x: c[a].total / c[b].total, a: c[a].total, b: c[b].total, score: 1 - c[b].total / c[a].total })).filter(x => x.x >= 1.5)));
  // always at the end of the session
  out.push(best(ALL.map(g => { let n = 0, of = 0; for (const w of W) { const i = w.ex.findIndex(e => d.templates[e.tid]?.p === g); if (i < 0 || w.ex.length < 4) continue; of++; if (i / (w.ex.length - 1) >= 2 / 3) n++; } return { k: 'last' as const, g: [g], n, of, score: of ? 0.75 * n / of : 0 }; }).filter(x => x.of >= 8 && x.n / x.of >= 0.7)));
  if (p.to >= now - DAY && W.length) {
    const m = monday(now), end = now + 1, a = { from: addWeeks(m, -23), to: addWeeks(m, -11) }, b = { from: addWeeks(m, -11), to: end }, first = d.workouts.at(-1)!.t;
    // work against strength, on the same exercises, 12 weeks against the 12 before
    if (first < a.from + 6 * WEEK) { const A = weekly(d, a), B = weekly(d, b), S = strength(d, a, b); out.push(best((Object.keys(S) as Group[]).map(g => { const r = S[g]!.r, w = A[g] ? B[g] / A[g] : 9, k = r >= 1.03 && w <= 1.05 ? 'free' as const : r < 1.015 && r > 0.93 && w >= 1.2 ? 'flat' as const : null; return k && { k, g: [g], r, was: A[g], is: B[g], n: S[g]!.names.length, score: 0.9 + (k === 'free' ? r - 1 : Math.min(0.3, (w - 1) / 4)) }; }).filter(x => x !== null))); }
    // a muscle that quietly faded: last 4 weeks against the 12 before
    const r = { from: addWeeks(m, -4), to: end }, q = { from: addWeeks(m, -16), to: addWeeks(m, -4) }; if (first < q.from + 6 * WEEK) { const R = weekly(d, r), Q = weekly(d, q); out.push(best(ALL.filter(g => Q[g] >= 3 && R[g] <= 0.7 * Q[g]).map(g => ({ k: 'drop' as const, g: [g], pct: 1 - R[g] / Q[g], was: Q[g], is: R[g], score: 0.4 + (1 - R[g] / Q[g]) / 2 })))); }
  }
  const seen = new Set<Group>(); return out.filter(x => !!x).sort((a, b) => b.score - a.score).filter(x => { if (x.g.some(g => seen.has(g))) return false; x.g.forEach(g => seen.add(g)); return true; }).slice(0, max);
}
