import { describe, expect, it } from 'vitest';
import { counts, GOALS, months, periodOf, series, sessionCounts, totalSets, DAY } from '../src/data/aggregate'; import { demo } from '../src/data/demo'; import { findings, weekly } from '../src/data/findings'; import { normalize } from '../src/data/hevy'; import { strength } from '../src/data/strength'; import { GROUPS, type Dataset } from '../src/data/types'; import { cells, monthLevels } from '../src/ui/months'; import { weekOf } from '../src/ui/week';
const now = new Date(2026, 11, 23, 15).getTime();
const tpl = [['A', 'chest', ['triceps']], ['B', 'quadriceps', []], ['C', 'lats', ['biceps', 'forearms']], ['D', 'biceps', []], ['R', 'cardio', []], ['P', 'chest', []]].map(([id, p, s]) => ({ id, title: 'T' + id, type: id === 'P' ? 'reps_only' : 'weight_reps', primary_muscle_group: p, secondary_muscle_groups: s }));
let n = 0; const w = (t: number, ex: [string, number, number?, number?][]) => ({ id: 's' + n++, title: 'x', start_time: new Date(t).toISOString(), end_time: new Date(t + 36e5).toISOString(), exercises: ex.map(([id, sets, kg = 50, reps = 8]) => ({ exercise_template_id: id, title: 'T' + id, sets: Array.from({ length: sets }, () => ({ type: 'normal', weight_kg: kg, reps })) })) });
const data = (l: ReturnType<typeof w>[]): Dataset => ({ demo: false, user: null, unit: 'kg', ...normalize(l, tpl) });
const A = { from: now - 60 * DAY, to: now - 30 * DAY }, B = { from: now - 30 * DAY, to: now + 1 }, days = (a: number, k: number) => Array.from({ length: k }, (_, i) => now - (a - i * 4) * DAY);

describe('months', () => {
  it('cuts the year in calendar months that add up, and stops at the first session', () => {
    const d = demo('en', now), M = months(d, now); expect(M.length).toBe(12); expect(new Date(M[0].from).getDate()).toBe(1); expect(new Date(M[11].from).getMonth()).toBe(11);
    for (let i = 1; i < 12; i++) expect(M[i].from).toBe(M[i - 1].to); expect(M.reduce((s, m) => s + m.sets, 0)).toBe(d.workouts.filter(x => x.t >= M[0].from).reduce((s, x) => s + x.ex.reduce((a, e) => a + e.sets.length, 0), 0));
    expect(months(data([w(now - 40 * DAY, [['A', 3]]), w(now - DAY, [['A', 3]])]), now).length).toBe(2); expect(months(data([]), now)).toEqual([]);
  });
  it('averages per week, the running month on the days gone', () => { const M = months(data([w(new Date(2026, 9, 1, 12).getTime(), [['B', 1]]), w(new Date(2026, 10, 10, 12).getTime(), [['A', 30]]), w(new Date(2026, 11, 5, 12).getTime(), [['A', 23]])]), now); expect(M[1].per.chest).toBeCloseTo(30 / (30 / 7)); expect(M[2].per.chest).toBeCloseTo(23 / (23 / 7)); expect(M[2].per.triceps).toBeCloseTo(3.5); });
  it('draws every month on one scale', () => { const L = monthLevels(months(demo('en', now), now)).flatMap(l => GROUPS.map(g => l[g])); expect(Math.max(...L)).toBeCloseTo(1); expect(Math.min(...L)).toBeGreaterThanOrEqual(0); });
  it('lays the bodies out inside the stage, whatever their number', () => { for (const [W, H] of [[900, 712], [390, 540], [600, 300]]) for (let k = 2; k <= 12; k++) { const C = cells(k, 0, 0, W, H); expect(C.length).toBe(k); for (const c of C) { expect(c.x).toBeGreaterThanOrEqual(-0.01); expect(c.x + c.w).toBeLessThanOrEqual(W + 0.01); expect(c.y).toBeGreaterThanOrEqual(-0.01); expect(c.y + c.h + 46).toBeLessThanOrEqual(H + 0.01); expect(c.w).toBeGreaterThanOrEqual(44); } } });
});
describe('strength', () => {
  it('compares the same exercise with itself: 50 to 55 kg is +10 %', () => { const d = data([...days(58, 4).map(t => w(t, [['A', 3, 50]])), ...days(28, 4).map(t => w(t, [['A', 3, 55]]))]); expect(strength(d, A, B).chest!.r).toBeCloseTo(1.1); expect(strength(d, A, B).triceps).toBeUndefined(); });
  it('asks for 3 sessions in each period', () => { const d = data([...days(58, 2).map(t => w(t, [['A', 3, 50]])), ...days(28, 4).map(t => w(t, [['A', 3, 55]]))]); expect(strength(d, A, B)).toEqual({}); });
  it('is not moved by one lucky day, nor by another machine, nor by exercises without weight', () => {
    const lucky = data([...days(58, 5).map(t => w(t, [['A', 3, 50]])), ...days(28, 5).map((t, i) => w(t, [['A', 3, i === 2 ? 70 : 50]]))]); expect(strength(lucky, A, B).chest!.r).toBeCloseTo(1);
    const swap = data([...days(58, 4).map(t => w(t, [['A', 3, 40]])), ...days(28, 4).map(t => w(t, [['A', 3, 80]]))]); expect(strength(swap, A, B)).toEqual({}); const free = data([...days(58, 4), ...days(28, 4)].map(t => w(t, [['P', 3, 0, 12]]))); expect(strength(free, A, B)).toEqual({});
  });
});
describe('findings', () => {
  it('says nothing before 8 sessions', () => { expect(findings(data(days(28, 6).map(t => w(t, [['C', 4]]))), B, now)).toEqual([]); });
  it('finds the work a muscle gets without being named', () => { const d = data(days(39, 10).map(t => w(t, [['C', 4], ['B', 3]]))), f = findings(d, periodOf('12m', d, now), now, 9).find(x => x.k === 'hidden')!; expect(f).toMatchObject({ share: 1, direct: 0, assist: 40, names: ['TC'] }); });
  it('finds more sets without more strength', () => {
    const d = data([...Array.from({ length: 12 }, (_, i) => w(now - (160 - i * 6) * DAY, [['A', 3, 50], ['B', 3, 80]])), ...Array.from({ length: 12 }, (_, i) => w(now - (72 - i * 6) * DAY, [['A', 6, 50], ['B', 3, 80]]))]), f = findings(d, periodOf('12m', d, now), now, 9).find(x => x.k === 'flat')!; expect(f.g).toEqual(['chest']); expect((f as { r: number }).r).toBeCloseTo(1); expect((f as { is: number; was: number }).is / (f as { was: number }).was).toBeGreaterThan(1.6);
  });
  it('finds a muscle always left for the end', () => { const d = data(days(59, 12).map(t => w(t, [['A', 3], ['B', 3], ['C', 3], ['D', 3]]))); expect(findings(d, periodOf('12m', d, now), now, 9).find(x => x.k === 'last')).toMatchObject({ g: ['biceps'], n: 12, of: 12 }); });
  it('never names the same muscle twice, never more than asked', () => { for (let k = 0; k < 10; k++) for (const p of ['12m', 'y1', '12w', 'all'] as const) { const t = now + k * DAY, d = demo('en', t), f = findings(d, periodOf(p, d, t), t), g = f.flatMap(x => x.g); expect(f.length).toBeLessThanOrEqual(3); expect(new Set(g).size).toBe(g.length); } });
  it('the demo opens on its most telling one', () => { for (let k = 0; k < 10; k++) { const t = now + k * DAY, d = demo('en', t); expect(findings(d, periodOf('12m', d, t), t)[0]).toMatchObject({ k: 'flat', g: ['chest'] }); } });
  it('weekly averages match the counts', () => { const d = demo('en', now), p = periodOf('12w', d, now), W = weekly(d, p), c = counts(series(d, p)); for (const g of GROUPS) expect(W[g] * (p.to - p.from) / (7 * DAY)).toBeCloseTo(c[g].total); });
});
describe('last 7 days', () => {
  const app = (ds: Dataset, seen = 0) => ({ ds, seen, p: { goals: GOALS } }) as any, l = [w(now - 8 * DAY, [['B', 9]]), w(now - 5 * DAY, [['A', 4]]), w(now - 3 * DAY, [['C', 4]]), w(now - DAY, [['A', 3], ['R', 1]])];
  it('splits the week between before and the last session', () => { const k = weekOf(app(data(l)), now); expect(k.all.length).toBe(3); expect(k.sets).toBe(12); expect(k.before.chest).toBe(4); expect(k.add.chest).toBe(3); expect(k.add.triceps).toBe(1.5); expect(k.before.quadriceps).toBe(0); expect(k.isNew).toBe(false); });
  it('shows everything that came since the last visit', () => { const k = weekOf(app(data(l), now - 4 * DAY), now); expect(k.isNew).toBe(true); expect(k.fresh.length).toBe(2); expect(k.before.chest).toBe(4); expect(k.add.lats).toBe(4); });
  it('copes with an empty week', () => { const k = weekOf(app(data([l[0]])), now); expect(k.all).toEqual([]); expect(k.fresh).toEqual([]); expect(k.sets).toBe(0); });
  it('counts one session like the rest of the app, cardio apart', () => { const d = data(l); expect(sessionCounts(d, d.workouts[0]).chest).toEqual({ direct: 3, assist: 0, total: 3 }); const s = series(d, periodOf('12m', d, now)); expect(s.loose).toBe(1); expect(totalSets(s)).toBe(21); });
});
