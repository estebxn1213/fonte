import { describe, expect, it, vi } from 'vitest';
import { counts, exercises, isoWeek, levels, monday, periodOf, series, top, totalSets, DAY } from '../src/data/aggregate';
import { demo } from '../src/data/demo'; import { normalize } from '../src/data/hevy'; import { gain, late, nextSession, recent } from '../src/data/next'; import { GROUPS } from '../src/data/types';
const now = new Date(2026, 11, 23, 15).getTime();
const tpl = [{ id: 'A', title: 'Bench', type: 'weight_reps', primary_muscle_group: 'chest', secondary_muscle_groups: ['triceps', 'shoulders'] }, { id: 'B', title: 'Run', primary_muscle_group: 'cardio', secondary_muscle_groups: [] }];
const set = (type: string, kg = 50, reps = 8) => ({ type, weight_kg: kg, reps });
const w = (id: string, day: string, tid: string, sets: any[]) => ({ id, title: 't', start_time: day + 'T10:00:00+00:00', exercises: [{ exercise_template_id: tid, title: 'x', sets }] });
describe('counting', () => {
  it('drops warm-ups, keeps drop sets and failure sets, halves assistance', () => {
    const d = { demo: false, user: null, unit: 'kg' as const, ...normalize([w('1', '2026-12-14', 'A', [set('warmup'), set('normal'), set('dropset'), set('failure')])], tpl) };
    const c = counts(series(d, periodOf('y0', d, now))); expect(d.warmups).toBe(1); expect(c.chest).toEqual({ direct: 3, assist: 0, total: 3 }); expect(c.triceps).toEqual({ direct: 0, assist: 3, total: 1.5 });
  });
  it('ignores duplicates between pages and cardio', () => {
    const a = w('1', '2026-12-14', 'A', [set('normal')]), d = { demo: false, user: null, unit: 'kg' as const, ...normalize([a, a, w('2', '2026-12-15', 'B', [set('normal')])], tpl) }, s = series(d, periodOf('y0', d, now));
    expect(d.workouts.length).toBe(2); expect(totalSets(s)).toBe(2); expect(GROUPS.reduce((x, g) => x + counts(s)[g].direct, 0)).toBe(1);
  });
  it('averages start at the first session', () => { const d = { demo: false, user: null, unit: 'kg' as const, ...normalize([w('1', '2026-12-08', 'A', [set('normal')])], tpl) }; expect(series(d, periodOf('12m', d, now)).weeks.length).toBe(3); });
  it('counts sets of unknown exercises as unmatched', () => { expect(normalize([w('1', '2026-12-14', 'ZZ', [set('normal'), set('warmup')])], tpl).unmatched).toBe(1); });
  it('weeks start on Monday, ISO numbers', () => { expect(new Date(monday(now)).getDay()).toBe(1); expect(isoWeek(monday(new Date(2026, 0, 1).getTime()))).toEqual({ year: 2026, week: 1 }); expect(isoWeek(monday(new Date(2027, 0, 2).getTime())).week).toBe(53); });
  it('cumulative weeks add up to the whole period', () => { const d = demo('en', now), s = series(d, periodOf('12m', d, now)), n = s.weeks.length, a = counts(s, 0, 20), b = counts(s, 21, n - 1), c = counts(s); for (const g of GROUPS) expect(a[g].total + b[g].total).toBeCloseTo(c[g].total); expect(totalSets(s)).toBe(d.workouts.reduce((x, k) => x + k.ex.reduce((y, e) => y + e.sets.length, 0), 0)); });
  it('levels stay within 0..1 in both references', () => { const d = demo('en', now), s = series(d, periodOf('12m', d, now)), c = counts(s); for (const r of [{ mode: 'top' } as const, { mode: 'target', sets: 10 } as const]) for (const v of Object.values(levels(c, r, top(c), s.weeks.length))) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } });
});
describe('records', () => {
  it('does not call a machine change a record', () => {
    const d = { demo: false, user: null, unit: 'kg' as const, ...normalize([w('1', '2026-12-01', 'A', [set('normal', 40)]), w('2', '2026-12-08', 'A', [set('normal', 80)]), w('3', '2026-12-10', 'A', [set('normal', 42)])], tpl) };
    const e = exercises(d, 'chest', periodOf('y0', d, now))[0]; expect(e.jump).toBe(true); expect(e.best!.kg).toBe(42);
  });
});
describe('catch-up session', () => {
  it('proposes muscles under target, rested, from known exercises', () => { const d = demo('en', now), p = nextSession(d, 12, now); expect(p.length).toBeGreaterThan(0); for (const x of p) { expect(x.why.avg).toBeLessThan(12); expect(x.why.days === null || x.why.days >= 2).toBe(true); expect(x.name).not.toBe(''); expect(x.fresh).toBe(false); } });
  it('starts with the muscle furthest behind and closes its gap, up to 5 sets', () => { const d = demo('en', now), p = nextSession(d, 10, now), G = gain(d, p), r = recent(d, now); for (let i = 1; i < p.length; i++) expect(p[i].why.avg).toBeGreaterThanOrEqual(p[i - 1].why.avg); for (const x of p) { expect(x.sets).toBe(Math.min(5, Math.max(2, Math.ceil(10 - x.why.avg)))); expect(x.why.avg).toBeCloseTo(r[x.group]); expect(G[x.group]).toBeGreaterThanOrEqual(x.sets); } });
  it('counts assisting muscles of the session as half a set', () => { const d = demo('en', now), G = gain(d, [{ group: 'chest', tid: 'bench', sets: 4 } as any, { group: 'quadriceps', tid: 'lib:squat', sets: 2 } as any]); expect(G.chest).toBe(4); expect(G.triceps).toBe(2); expect(G.shoulders).toBe(2); expect(G.quadriceps).toBe(2); expect(G.glutes).toBe(1); expect(G.calves).toBe(0); });
  it('nothing is behind a goal already reached', () => { expect(late(demo('en', now), 1, now)).toEqual([]); expect(nextSession(demo('en', now), 1, now)).toEqual([]); });
});
describe('demo', () => { it('is labelled, deterministic, never in the future', () => { const a = demo('en', now), b = demo('en', now); expect(a.demo).toBe(true); expect(a).toEqual(b); expect(Math.max(...a.workouts.map(x => x.t))).toBeLessThanOrEqual(now); expect(now - a.workouts[0].t).toBeLessThan(8 * DAY); });
  it('trains the whole body evenly, with a small lag to catch up, whatever the day', () => {
    const d = demo('en', now), c = counts(series(d, periodOf('12m', d, now))), lag = ['lower_back', 'calves', 'abdominals'], even = GROUPS.filter(g => !lag.includes(g) && g !== 'neck').map(g => c[g].total); expect(Math.min(...even) / Math.max(...even)).toBeGreaterThan(0.75); for (const g of lag) expect(c[g as 'calves'].total).toBeLessThan(Math.min(...even));
    for (let k = 0; k < 21; k++) { const n = now + k * DAY, e = demo('en', n); expect(late(e, 10, n).slice(0, 3).map(x => x.g).sort()).toEqual([...lag].sort()); expect(nextSession(e, 10, n).length).toBeGreaterThanOrEqual(3); }
  });
});
vi.setConfig({ testTimeout: 10000 });
