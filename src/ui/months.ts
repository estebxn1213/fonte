import type { Month } from '../data/aggregate'; import { GROUPS, type Group } from '../data/types'; import { getLang, muscle, nf, nSes, nSets, t } from '../i18n'; import type { Slot } from '../three/viewer'; import { type App, hex } from './app';
/* Twelve months, twelve bodies: the same person, one month per frame, one scale for all. */
const LABEL = 46;
const fmt = (x: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(getLang(), o).format(x);
export const monthName = (m: Month) => fmt(m.from, { month: 'long', year: 'numeric' });
/** the scale of the whole grid: the hardest muscle of the hardest month */
const peak = (M: Month[]) => Math.max(0.01, ...M.flatMap(m => GROUPS.map(g => m.per[g])));
export const monthLevels = (M: Month[]) => { const mx = peak(M); return M.map(m => Object.fromEntries(GROUPS.map(g => [g, m.per[g] / mx])) as Record<Group, number>); };
/** black or white, whichever reads better on the cell */
const ink = (c: string) => { const l = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4), y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; return (y + 0.05) / 0.05 > 1.05 / (y + 0.05) ? ';color:#000' : ''; };
/** the number of columns that gives the tallest bodies */
export function cells(n: number, x: number, y: number, w: number, h: number) {
  let cols = 1, best = 0; for (let c = 1; c <= n; c++) { const s = Math.min(h / Math.ceil(n / c) - LABEL, w / c / 0.52); if (s > best) { best = s; cols = c; } }
  const rows = Math.ceil(n / cols), cw = Math.min(w / cols, best * 0.8), ch = Math.min(h / rows, best + LABEL + 24), top = y + (h - ch * rows) / 2;
  return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), k = r === rows - 1 ? n - r * cols : cols; return { x: x + (w - cw * k) / 2 + (i % cols) * cw, y: top + r * ch, w: cw, h: ch - LABEL }; });
}
export const monthSlots = (n: number, x: number, y: number, w: number, h: number): Slot[] => cells(n, x, y, w, h).map((c, m) => ({ body: 0, yaw: 0, m, rect: [c.x, c.y, c.w, c.h] }));
/** one real button under each body: the canvas is not enough for a keyboard or a screen reader */
export function monthTags(a: App) {
  const s = document.querySelector('#stage')!.getBoundingClientRect(), M = a.mon; return cells(M.length, s.left, s.top, s.width, s.height).map((c, i) => { const d = new Date(M[i].from), y = i === 0 || d.getMonth() === 0; return `<button class="mon" data-a="mon" data-v="${i}" aria-pressed="${a.sel.includes(i)}" aria-label="${monthName(M[i])}, ${nSets(M[i].sets)}" style="left:${c.x}px;width:${c.w}px;top:${c.y + c.h}px"><b>${fmt(M[i].from, { month: 'short' }).replace('.', '')}${y ? ` <i>${String(d.getFullYear()).slice(2)}</i>` : ''}</b><span>${nf(M[i].sets, 0)}</span></button>`; }).join('');
}
export function monthsPanel(a: App, spans: string) {
  const M = a.mon, L = monthLevels(M), one = a.sel.length ? M[a.sel[0]] : null, big = M.reduce((x, y) => y.sets > x.sets ? y : x), top = (m: Month) => [...GROUPS].sort((x, y) => m.per[y] - m.per[x])[0], G = GROUPS.map(g => ({ g, s: M.reduce((x, m) => x + m.per[g], 0) })).filter(x => x.s > 0).sort((x, y) => y.s - x.s);
  const say = one ? `<b>${t('mAgain', { m: monthName(one) })}</b>${nSets(one.sets)}, ${nSes(one.sessions)}.${one.sets ? ` ${t('mTop', { m: muscle(top(one)), n: nf(one.per[top(one)]) })}` : ''}` : `<b>${t('mPick')}</b>${t('mBig', { m: monthName(big), n: nf(big.sets, 0) })}`;
  return `<div class="sec" style="border-top:0"><h2>${t('mT', { n: M.length })}</h2><div style="margin-top:12px">${spans}</div><p class="say2" aria-live="polite">${say}</p></div>
  <div class="sec"><h3>${t('mHeat')}</h3><p class="note" style="margin-bottom:10px">${t('mX')}</p><table class="heat"><thead><tr><td></td>${M.map(m => `<th scope="col" abbr="${monthName(m)}">${fmt(m.from, { month: 'narrow' })}</th>`).join('')}</tr></thead><tbody>${G.map(({ g }) => `<tr><th scope="row">${muscle(g)}</th>${M.map((m, i) => { const v = Math.round(m.per[g]); return `<td style="background:${hex(L[i][g])}${ink(hex(L[i][g]))}" title="${muscle(g)}, ${monthName(m)}: ${nf(m.per[g])}">${v || ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
