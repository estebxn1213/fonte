import { counts, DAY, scaleOf, series, sessionCounts } from '../data/aggregate'; import { GROUPS, type Group, type Workout } from '../data/types'; import { ago, muscle, nf, nSes, nSets, t } from '../i18n'; import { type App, esc } from './app';
/* The last 7 days against the weekly goals, and what the newest session put on the body. */
export interface Week { all: Workout[]; fresh: Workout[]; isNew: boolean; before: Record<Group, number>; add: Record<Group, number>; sets: number }
export function weekOf(a: App, now = Date.now()): Week {
  const d = a.ds, from = now - 7 * DAY, all = d.workouts.filter(w => w.t > from && w.t <= now), news = d.demo ? [] : all.filter(w => w.t > a.seen), isNew = a.seen > 0 && news.length > 0, fresh = isNew ? news : all.slice(0, 1), old = all.filter(w => !fresh.includes(w));
  const n = (l: Workout[]) => { const c = counts(series({ ...d, workouts: l }, { from, to: now + 1 })); return Object.fromEntries(GROUPS.map(g => [g, c[g].total])) as Record<Group, number>; }; return { all, fresh, isNew, before: n(old), add: n(fresh), sets: size(all) };
}
const size = (l: Workout[]) => l.reduce((s, w) => s + w.ex.reduce((x, e) => x + e.sets.length, 0), 0);
export const weekLevels = (a: App, w: Week, after: boolean) => Object.fromEntries(GROUPS.map(g => [g, Math.min(1, (w.before[g] + (after ? w.add[g] : 0)) / scaleOf(a.p.goals, g))])) as Record<Group, number>;
const gains = (add: Record<Group, number>, n: number) => GROUPS.filter(g => add[g] > 0).sort((x, y) => add[y] - add[x]).slice(0, n).map(g => `${muscle(g)} +${nf(add[g])}`).join(', ');
/** card on the body screen: the newest session, whatever its age */
export function lastCard(a: App) {
  const w = a.ds.workouts[0]; if (!w) return ''; const k = a.wk, n = k.isNew && k.fresh.length > 1, c = sessionCounts(a.ds, w), add = n ? k.add : Object.fromEntries(GROUPS.map(g => [g, c[g].total])) as Record<Group, number>;
  return `<div class="sec"><div class="between"><h3>${k.isNew ? t('wkNew') : t('lastT')}</h3><span class="muted">${n ? nSes(k.fresh.length) : ago(w.t)}</span></div><p style="color:#C9CCD0">${nSets(size(n ? k.fresh : [w]))}. ${gains(add, 3)}</p><a class="link" href="#/week">${t('wkGo')}</a></div>`;
}
export function weekPanel(a: App) {
  const w = a.wk, G = a.p.goals, goals = GROUPS.filter(g => G[g]), hit = goals.filter(g => w.before[g] + w.add[g] >= G[g] - 1e-6).length, l = GROUPS.filter(g => G[g] || w.before[g] + w.add[g] > 0).sort((x, y) => w.add[y] - w.add[x] || (w.before[y] + w.add[y]) / scaleOf(G, y) - (w.before[x] + w.add[x]) / scaleOf(G, x)), last = a.ds.workouts[0];
  return `<div class="sec" style="border-top:0;padding-top:8px"><a class="link" href="#/body">${t('body')}</a><h2>${t('wkT')}</h2><p class="say2">${w.all.length ? `${nSes(w.all.length)}, ${nSets(w.sets)}. ${goals.length ? t('wkHit', { a: hit, b: goals.length }) : ''}` : last ? t('wkNone', { d: ago(last.t) }) : t('empty')}</p>${w.fresh.length ? `<div style="margin-top:14px">${a.seg('wk', a.wkOn ? '1' : '0', [['0', t('wkBefore')], ['1', t('wkAfter')]], t('nBody'))}</div>` : ''}</div>
  ${w.fresh.length ? `<div class="sec"><h3>${w.isNew ? t('wkNew') : t('lastT')}</h3><p class="note">${w.fresh.map(x => `${esc(x.title)}, ${ago(x.t)}`).join('. ')}</p></div>` : ''}
  <div class="sec"><div class="between"><h3>${t('muscles')}</h3><span class="note">${t('wkOf')}</span></div><ul class="late">${l.map(g => { const s = scaleOf(G, g), b = Math.min(100, w.before[g] / s * 100), p = Math.min(100 - b, w.add[g] / s * 100); return `<li><span>${muscle(g)}</span><span class="lb"><i style="width:${b}%"></i><i class="b" style="left:calc(${b}% + ${b ? 2 : 0}px);width:max(0px,calc(${p}% - ${b ? 2 : 0}px))"></i></span><b class="num">${w.add[g] ? `${nf(w.before[g])} → ${nf(w.before[g] + w.add[g])}` : nf(w.before[g])}${G[g] ? `<span class="muted"> / ${G[g]}</span>` : ''}</b></li>`; }).join('')}</ul><p class="note key"><i></i>${t('wkBefore')}<i class="b"></i>${w.isNew ? t('wkNew') : t('lastT')}</p></div>
  <div class="sec"><a class="btn pri w" href="#/next">${t('behindGo')}</a></div>`;
}
