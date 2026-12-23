import { describe, expect, it, vi } from 'vitest';
import { clay, counts, exercises, GOALS, isoWeek, levels, monday, periodOf, series, top, totalSets, DAY, type Goals } from '../src/data/aggregate';
import { demo } from '../src/data/demo'; import { normalize } from '../src/data/hevy'; import { gain, late, nextSession, pace, plan, recent, share } from '../src/data/next'; import { GROUPS } from '../src/data/types';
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
  it('cumulative weeks add up to the whole period', () => { const d = demo('en', now), s = series(d, periodOf('12m', d, now)), n = s.weeks.length, a = counts(s, 0, 20), b = counts(s, 21, n - 1), c = counts(s); for (const g of GROUPS) expect(a[g].total + b[g].total).toBeCloseTo(c[g].total); expect(totalSets(s)).toBe(d.workouts.filter(k => k.t >= s.period.from).reduce((x, k) => x + k.ex.reduce((y, e) => y + e.sets.length, 0), 0)); });
  it('each period gives its own body: more sets, more clay', () => {
    const d = demo('en', now), all = top(counts(series(d, periodOf('all', d, now)))), at = (k: 'all' | '12m' | '12w' | 'y1') => { const s = series(d, periodOf(k, d, now)), c = counts(s); return levels(c, { mode: 'top' }, clay(top(c), all), s.weeks.length); }, max = (l: Record<string, number>) => Math.max(...Object.values(l));
    expect(max(at('all'))).toBeCloseTo(1); expect(max(at('12m'))).toBeLessThan(0.95); expect(max(at('12m'))).toBeGreaterThan(0.6); expect(max(at('12w'))).toBeLessThan(max(at('12m')) * 0.65); expect(max(at('12w'))).toBeGreaterThan(0.2);
    const y = at('y1'), m = at('12m'); expect(y.chest / y.quadriceps).toBeGreaterThan(2 * m.chest / m.quadriceps); expect(clay(0, 0)).toBe(0);
  });
  it('levels stay within 0..1 in both references', () => { const d = demo('en', now), s = series(d, periodOf('12m', d, now)), c = counts(s); for (const r of [{ mode: 'top' } as const, { mode: 'target', goals: GOALS } as const]) for (const v of Object.values(levels(c, r, top(c), s.weeks.length))) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } });
});
describe('records', () => {
  it('does not call a machine change a record', () => {
    const d = { demo: false, user: null, unit: 'kg' as const, ...normalize([w('1', '2026-12-01', 'A', [set('normal', 40)]), w('2', '2026-12-08', 'A', [set('normal', 80)]), w('3', '2026-12-10', 'A', [set('normal', 42)])], tpl) };
    const e = exercises(d, 'chest', periodOf('y0', d, now))[0]; expect(e.jump).toBe(true); expect(e.best!.kg).toBe(42);
  });
});
describe('catch-up session', () => {
  const all = (n: number) => Object.fromEntries(GROUPS.map(g => [g, n])) as Goals, sets = (p: { sets: number }[]) => p.reduce((x, k) => x + k.sets, 0);
  it('proposes muscles under their own goal, rested, from known exercises', () => { const d = demo('en', now), p = nextSession(d, GOALS, 60, now); expect(p.length).toBeGreaterThan(2); for (const x of p) { expect(x.why.target).toBe(GOALS[x.group]); expect(x.why.avg).toBeLessThan(GOALS[x.group]); expect(x.why.days === null || x.why.days >= 2).toBe(true); expect(x.name).not.toBe(''); expect(x.fresh).toBe(false); } });
  it('with enough time, closes every gap up to 5 sets, the smallest share of its goal first', () => { const d = demo('en', now), p = nextSession(d, GOALS, 180, now), G = gain(d, p), r = recent(d, now); for (let i = 1; i < p.length; i++) expect(p[i].why.avg / p[i].why.target).toBeGreaterThanOrEqual(p[i - 1].why.avg / p[i - 1].why.target); for (const x of p) { expect(x.sets).toBe(Math.min(5, Math.max(2, Math.ceil(GOALS[x.group] - x.why.avg)))); expect(x.why.avg).toBeCloseTo(r[x.group]); expect(G[x.group]).toBeGreaterThanOrEqual(x.sets); } });
  it('a goal belongs to one muscle: changing it moves no other', () => { const d = demo('en', now), a = late(d, GOALS, now), b = late(d, { ...GOALS, chest: 20 }, now), c = late(d, { ...GOALS, calves: 0 }, now); expect(a.some(x => x.g === 'chest')).toBe(false); expect(b.find(x => x.g === 'chest')!.target).toBe(20); expect(b.filter(x => x.g !== 'chest')).toEqual(a); expect(c).toEqual(a.filter(x => x.g !== 'calves')); });
  it('fits in the time given, whatever the time and the day, and never shrinks with more time', () => {
    for (let k = 0; k < 7; k++) { const n = now + k * DAY, d = demo('en', n), per = pace(d, n).per; let was = 0; for (let m = 10; m <= 180; m += 5) for (const g of [GOALS, all(20)]) { const p = nextSession(d, g, m, n), s = sets(p); expect(s * per).toBeLessThanOrEqual(Math.max(m, 2 * per)); expect(p.length).toBeLessThanOrEqual(6); for (const x of p) expect(x.sets).toBeGreaterThanOrEqual(2); if (g === GOALS) { expect(s).toBeGreaterThanOrEqual(was); was = s; } } }
  });
  it('shares the sets: 3 each while the time lasts, the rest to the furthest behind', () => { expect(share([5, 4, 3, 2], 6)).toEqual([3, 3, 0, 0]); expect(share([5, 4, 3, 2], 9)).toEqual([3, 3, 3, 0]); expect(share([5, 4, 3, 2], 10)).toEqual([4, 3, 3, 0]); expect(share([5, 4, 3, 2], 11)).toEqual([3, 3, 3, 2]); expect(share([5, 4, 3, 2], 99)).toEqual([5, 4, 3, 2]); expect(share([2, 4, 2], 6)).toEqual([2, 4, 0]); expect(share([5, 5], 1)).toEqual([2, 0]); expect(share([], 9)).toEqual([]); expect(share([5, 5, 5, 5, 5, 5, 5], 99)).toEqual([5, 5, 5, 5, 5, 5, 0]); });
  it('measures the pace on real session lengths, and says when it cannot', () => {
    const S = (day: number, sets_: number, min: number) => ({ ...w('p' + day, `2026-12-${String(day).padStart(2, '0')}`, 'A', Array.from({ length: sets_ }, () => set('normal'))), end_time: new Date(Date.parse(`2026-12-${String(day).padStart(2, '0')}T10:00:00+00:00`) + min * 60000).toISOString() });
    const mk = (l: any[]) => ({ demo: false, user: null, unit: 'kg' as const, ...normalize(l, tpl) }), five = [S(1, 10, 20), S(2, 10, 30), S(3, 10, 40), S(4, 10, 25), S(5, 10, 35)];
    expect(pace(mk(five), now)).toEqual({ per: 3, n: 5 }); expect(pace(mk([...five, S(6, 10, 700), S(7, 1, 60)]), now)).toEqual({ per: 3, n: 5 }); expect(pace(mk(five.slice(0, 4)), now)).toEqual({ per: 3, n: 0 }); expect(mk([w('z', '2026-12-08', 'A', [set('normal')])]).workouts[0].min).toBeUndefined();
    const d = demo('en', now), l = d.workouts.slice(0, 30).map(x => x.min! / x.ex.reduce((a, e) => a + e.sets.length, 0)).sort((a, b) => a - b); expect(pace(d, now).per).toBeCloseTo((l[14] + l[15]) / 2); expect(pace(d, now).n).toBe(30);
  });
  it('counts assisting muscles of the session as half a set', () => { const d = demo('en', now), G = gain(d, [{ group: 'chest', tid: 'bench', sets: 4 } as any, { group: 'quadriceps', tid: 'lib:squat', sets: 2 } as any]); expect(G.chest).toBe(4); expect(G.triceps).toBe(2); expect(G.shoulders).toBe(2); expect(G.quadriceps).toBe(2); expect(G.glutes).toBe(1); expect(G.calves).toBe(0); });
  it('after a long break from an exercise, starts lighter instead of adding', () => {
    const d = demo('en', now), h = d.workouts.find(x => x.ex.some(e => e.tid === 'bench'))!, x = { g: 'chest' as const, avg: 0, days: 0 }, at = (days: number) => plan(d, x, { tid: 'bench', name: '' }, 3, 10, [], h.t + days * DAY), was = h.ex.find(e => e.tid === 'bench')!.sets[0];
    expect(at(27).why.up).not.toBe('back'); for (const [days, k] of [[28, 0.9], [83, 0.9], [84, 0.8], [300, 0.8]]) { const p = at(days); expect(p.why.up).toBe('back'); expect(p.kg!).toBeLessThan(was.kg!); expect(Math.abs(p.kg! - was.kg! * k)).toBeLessThanOrEqual(1.25); expect(p.reps).toBeLessThanOrEqual(was.reps!); expect(p.why.at).toBe(h.t); }
    const b = d.workouts.find(y => y.ex.some(e => e.tid === 'pullup'))!, p = plan(d, x, { tid: 'pullup', name: '' }, 3, 10, [], b.t + 90 * DAY); expect(p.kg).toBeNull(); expect(p.why.up).toBe('back'); expect(p.reps).toBeLessThan(b.ex.find(e => e.tid === 'pullup')!.sets[0].reps!);
  });
  it('proposes library exercises in the language of the page, once each, with their own history', () => {
    const T = [{ id: 'X1', title: 'Cable Crunch', type: 'weight_reps', primary_muscle_group: 'abdominals', secondary_muscle_groups: [] }, { id: 'X2', title: 'Hip Thrust (Barbell)', type: 'weight_reps', primary_muscle_group: 'glutes', secondary_muscle_groups: [] }], W = (id: string, day: string, tid: string, title: string) => ({ id, title: '', start_time: day + 'T10:00:00Z', end_time: day + 'T11:00:00Z', exercises: [{ exercise_template_id: tid, title, sets: [{ type: 'normal', weight_kg: 30, reps: 8 }] }] });
    const D = { demo: false, user: null, unit: 'kg' as const, ...normalize([W('a', '2026-11-30', 'X1', 'Crunch Poulie'), W('b', '2025-06-02', 'X2', 'Hip thrust à la barre')], T) }, two = { ...all(0), abdominals: 8, glutes: 10 }, p = nextSession(D, two, 180, now, true), of = (g: string) => p.find(x => x.group === g)!;
    expect(of('abdominals').options.map(o => o.name)).toEqual(['Crunch Poulie', 'Relevé de jambes suspendu']); expect(of('glutes').name).toBe('Hip thrust à la barre'); expect(of('glutes').fresh).toBe(false); expect(of('glutes').why.up).toBe('back'); expect(nextSession(D, two, 180, now).find(x => x.group === 'abdominals')!.options[1].name).toBe('Hanging Leg Raise');
  });
  it('nothing is behind a goal already reached', () => { expect(late(demo('en', now), all(1), now)).toEqual([]); expect(nextSession(demo('en', now), all(1), 60, now)).toEqual([]); });
});
describe('demo', () => { it('is labelled, deterministic, never in the future', () => { const a = demo('en', now), b = demo('en', now); expect(a.demo).toBe(true); expect(a).toEqual(b); expect(Math.max(...a.workouts.map(x => x.t))).toBeLessThanOrEqual(now); expect(now - a.workouts[0].t).toBeLessThan(8 * DAY); });
  it('trains the whole body evenly, with a small lag to catch up, whatever the day', () => {
    const d = demo('en', now), c = counts(series(d, periodOf('12m', d, now))), lag = ['lower_back', 'calves', 'abdominals'], even = GROUPS.filter(g => !lag.includes(g) && g !== 'neck').map(g => c[g].total); expect(Math.min(...even) / Math.max(...even)).toBeGreaterThan(0.75); for (const g of lag) expect(c[g as 'calves'].total).toBeLessThan(Math.min(...even));
    for (let k = 0; k < 21; k++) { const n = now + k * DAY, e = demo('en', n); expect(late(e, GOALS, n).slice(0, 3).map(x => x.g).sort()).toEqual([...lag].sort()); expect(nextSession(e, GOALS, 60, n).length).toBeGreaterThanOrEqual(3); }
  });
});
vi.setConfig({ testTimeout: 10000 });
