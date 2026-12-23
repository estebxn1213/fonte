import { addWeeks, DAY, e1rm, exercises, inPeriod, monday, series, type Period } from '../data/aggregate'; import type { Finding } from '../data/findings'; import { strength } from '../data/strength'; import { GROUPS, type Dataset, type Group } from '../data/types'; import { muscle, nf, pct, t } from '../i18n'; import { type App, esc } from './app';
/* What the log does not show: one number, one sentence, and the proof drawn from the raw sets. */
export const blocks = (now = Date.now()): [Period, Period] => { const m = monday(now); return [{ from: addWeeks(m, -23), to: addWeeks(m, -11) }, { from: addWeeks(m, -11), to: now + 1 }]; };
export function say(f: Finding): { n: string; m: string; s: string; so: string } {
  const m = f.g.map(muscle).join(' / '), w = f.k === 'free' || f.k === 'flat' ? pct(f.is / (f.was || 1) - 1) : '';
  switch (f.k) {
    case 'hidden': return { n: `${Math.round(f.share * 100)}${t('pc')}`, m, s: t(f.direct ? 'fHidden' : 'fHidden0', { x: f.names.join(', ') }), so: t('fHiddenSo') };
    case 'pair': return { n: `×${nf(f.x)}`, m, s: t('fPair', { a: nf(f.a), b: nf(f.b) }), so: t('fPairSo') };
    case 'last': return { n: `${f.n}/${f.of}`, m, s: t('fLast', { a: f.n, b: f.of }), so: t('fLastSo') };
    case 'flat': return { n: w, m, s: t('fFlat', { b: pct(f.r - 1, 1) }), so: t('fFlatSo') };
    case 'free': return { n: pct(f.r - 1), m, s: t('fFree', { a: nf(f.was), b: nf(f.is) }), so: t('fFreeSo') };
    case 'drop': return { n: pct(-f.pct), m, s: t('fDrop', { a: nf(f.is), b: nf(f.was) }), so: t('fDropSo') };
  }
}
export const list = (a: App) => a.finds.length ? `<div class="sec"><h3>${t('fT')}</h3><ul class="finds">${a.finds.map((f, i) => { const x = say(f); return `<li><a href="#/found/${i + 1}"><b class="num">${x.n}</b><span><strong>${x.m}</strong>${esc(x.s)}</span></a></li>`; }).join('')}</ul></div>` : '';
const W = 332, H = 96, grid = '<path d="M0 95.5h332" stroke="#2C2C2E"/>';
const weeks = (d: Dataset, g: Group, p: Period) => { const s = series(d, p), k = GROUPS.indexOf(g); return s.weeks.map((_, i) => s.direct[i][k] + s.assist[i][k] / 2); };
/** weekly sets, the newer block in blue, the average of each block as a line */
function twoBlocks(v: number[], cut: number, a: number, b: number) {
  const n = v.length, mx = Math.max(1, ...v), y = (x: number) => 95 - x / mx * 78, bw = W / n; return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${t('weekly')}: ${nf(a)} → ${nf(b)}">${grid}${v.map((x, i) => `<rect x="${(i * bw + 1).toFixed(1)}" width="${(bw - 2).toFixed(1)}" y="${y(x).toFixed(1)}" height="${(95 - y(x)).toFixed(1)}" rx="1" fill="${i < cut ? '#3A3A3C' : '#0A5FA8'}"/>`).join('')}<path d="M0 ${y(a).toFixed(1)}H${(cut * bw - 2).toFixed(1)}" stroke="#C9CCD0" stroke-width="2"/><path d="M${(cut * bw + 2).toFixed(1)} ${y(b).toFixed(1)}H${W}" stroke="#A8DBFF" stroke-width="2"/><text x="0" y="${(y(a) - 6).toFixed(1)}" class="hl">${nf(a)}</text><text x="${W}" y="${(y(b) - 6).toFixed(1)}" text-anchor="end" class="hl">${nf(b)}</text></svg>`;
}
/** best set of every session on the same exercises, as a share of the level before */
function force(d: Dataset, g: Group, [A, B]: [Period, Period]) {
  const S = strength(d, A, B)[g]; if (!S) return ''; const med = (l: number[]) => { const s = [...l].sort((x, y) => x - y), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; }, pts: { t: number; v: number }[] = [], tids = new Set(d.workouts.flatMap(w => w.ex.filter(e => S.names.includes(e.name)).map(e => e.tid)));
  for (const tid of tids) { const P = d.workouts.filter(w => inPeriod(w, A) || inPeriod(w, B)).flatMap(w => w.ex.filter(e => e.tid === tid).map(e => ({ t: w.t, v: Math.max(0, ...e.sets.map(e1rm)) }))).filter(p => p.v), ref = med(P.filter(p => p.t < A.to).map(p => p.v)); pts.push(...P.map(p => ({ t: p.t, v: p.v / ref }))); }
  const lo = Math.min(0.9, ...pts.map(p => p.v)), hi = Math.max(1.1, ...pts.map(p => p.v)), x = (v: number) => 4 + (v - A.from) / (B.to - A.from) * (W - 8), y = (v: number) => 88 - (v - lo) / (hi - lo) * 74, c = x(A.to);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${t('force')}: ${pct(S.r - 1, 1)}">${grid}<path d="M${c.toFixed(1)} 4V95" stroke="#2C2C2E"/>${pts.map(p => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="2.6" fill="${p.t < A.to ? '#8E949A' : '#008CFF'}"/>`).join('')}<path d="M4 ${y(1).toFixed(1)}H${(c - 3).toFixed(1)}" stroke="#C9CCD0" stroke-width="2"/><path d="M${(c + 3).toFixed(1)} ${y(S.r).toFixed(1)}H${W - 4}" stroke="#A8DBFF" stroke-width="2"/><text x="${W}" y="${(y(S.r) - 8).toFixed(1)}" text-anchor="end" class="hl">${pct(S.r - 1, 1)}</text></svg><p class="note">${t('forceX')} ${esc(S.names.join(', '))}.</p>`;
}
const key = (a: string, b: string, c1 = '#8E949A', c2 = '#008CFF') => `<p class="note key"><i style="background:${c1}"></i>${a}<i class="b" style="background:${c2}"></i>${b}</p>`;
/** sessions as columns, first exercise on top: the muscle is the blue cell */
function order(d: Dataset, g: Group, p: Period) {
  const L = d.workouts.filter(w => inPeriod(w, p) && w.ex.length >= 4 && w.ex.some(e => d.templates[e.tid]?.p === g)).slice(0, 24).reverse(), n = Math.max(...L.map(w => w.ex.length)), cw = Math.min(20, W / L.length), h = 14;
  return `<svg viewBox="0 0 ${W} ${n * h}" width="100%" role="img" aria-label="${t('fLastX')}">${L.map((w, i) => w.ex.map((e, k) => `<rect x="${(i * cw + 1).toFixed(1)}" y="${k * h + 1}" width="${(cw - 2).toFixed(1)}" height="${h - 2}" rx="2" fill="${d.templates[e.tid]?.p === g ? '#008CFF' : '#2C2C2E'}"/>`).join('')).join('')}</svg><p class="note" style="margin-top:10px">${t('fLastX', { n: L.length })}</p>`;
}
const bar = (name: string, a: number, b: number, mx: number, v = a + b) => `<li><span class="nm">${esc(name)}</span><b class="num">${nf(v)}</b><span class="lb"><i style="width:${a / mx * 100}%"></i><i class="b" style="left:calc(${a / mx * 100}% + ${a ? 2 : 0}px);width:max(0px,calc(${b / mx * 100}% - ${a ? 2 : 0}px))"></i></span></li>`;
function proof(a: App, f: Finding) {
  const d = a.ds, p = a.S.period, g = f.g[0], c = a.full, legend = key(t('direct'), t('assist'), '#008CFF', '#A8DBFF');
  if (f.k === 'hidden') { const E = exercises(d, g, p).map(e => ({ e, v: e.sets * (e.assist ? 0.5 : 1) })).sort((x, y) => y.v - x.v).slice(0, 7), mx = Math.max(...E.map(x => x.v)); return `<ul class="pf">${E.map(({ e, v }) => bar(e.name, e.assist ? 0 : v, e.assist ? v : 0, mx)).join('')}</ul>${legend}`; }
  if (f.k === 'pair') { const mx = c[g].total; return `<ul class="pf">${f.g.map(x => bar(muscle(x), c[x].direct, c[x].assist / 2, mx)).join('')}</ul>${legend}`; }
  if (f.k === 'last') return order(d, g, p);
  if (f.k === 'drop') { const m = monday(Date.now()), v = weeks(d, g, { from: addWeeks(m, -16), to: Date.now() + DAY }); return `<h3>${t('weekly')}</h3>${twoBlocks(v, 12, f.was, f.is)}${key(t('fDropA'), t('w4'))}`; }
  const B = blocks(), v = [...weeks(d, g, B[0]), ...weeks(d, g, B[1])]; return `<h3>${t('weekly')}</h3>${twoBlocks(v, 12, f.was, f.is)}<h3 style="margin-top:20px">${t('force')}</h3>${force(d, g, B)}${key(t('fPrev12'), t('w12'))}`;
}
export function foundPanel(a: App) {
  const i = a.fi, f = a.finds[i], n = a.finds.length; if (!f) return `<div class="sec" style="border-top:0"><a class="link" href="#/body">${t('body')}</a><h2>${t('fT')}</h2><p style="margin-top:10px">${t('fNone')}</p></div>`; const x = say(f);
  return `<div class="sec" style="border-top:0;padding-top:8px"><div class="between"><a class="link" href="#/body">${t('body')}</a><span class="note">${i + 1} ${t('of')} ${n}</span></div><h2 class="sr">${x.m}: ${x.n}</h2><b class="num big2" aria-hidden="true">${x.n}</b><p class="say2"><b>${x.m}</b>${esc(x.s)}</p></div>
  <div class="sec">${proof(a, f)}</div><div class="sec"><p style="color:#C9CCD0">${x.so}</p></div>
  <div class="sec row2">${f.g.slice(0, 1).map(g => `<a class="btn" href="#/body/${g}">${t('fSee')}</a>`).join('')}${n > 1 ? `<a class="btn pri" href="#/found/${(i + 1) % n + 1}">${t('fNext')}</a>` : ''}</div>`;
}
/** work against strength for two periods, on the same exercises */
export function workBox(a: App, A: Period, B: Period, pa: Record<Group, number>, pb: Record<Group, number>) {
  const S = strength(a.ds, A, B), R = (Object.keys(S) as Group[]).filter(g => pa[g] >= 0.5).map(g => ({ g, r: S[g]!.r - 1, w: pb[g] / pa[g] - 1 })).sort((x, y) => y.r - x.r); if (!R.length) return `<div class="sec"><h3>${t('wT')}</h3><p class="note">${t('wNone')}</p></div>`;
  const mx = Math.max(0.05, ...R.map(x => Math.abs(x.r))), up = R[0].r >= 0.02 ? R[0] : null, flat = [...R].filter(x => x.w >= 0.15 && Math.abs(x.r) < 0.015).sort((x, y) => y.w - x.w)[0];
  return `<div class="sec"><h3>${t('wT')}</h3><p style="margin-bottom:12px;color:#C9CCD0">${up ? t('wUp', { m: muscle(up.g), r: pct(up.r), w: pct(up.w) }) : ''} ${flat ? t('wFlat', { m: muscle(flat.g), w: pct(flat.w) }) : ''}</p><ul class="gap wk"><li class="note"><span></span><span style="text-align:right">${t('sets')}</span><span></span><span style="text-align:right">${t('force')}</span></li>${R.map(x => `<li><span>${muscle(x.g)}</span><b class="num a">${pct(x.w)}</b><span class="dv"><i style="${x.r >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(x.r) / mx * 50}%;background:${x.r >= 0 ? '#008CFF' : '#8E949A'}"></i></span><b class="num">${pct(x.r)}</b></li>`).join('')}</ul><p class="note" style="margin-top:8px">${t('wX')}</p></div>`;
}
/** strength over the period on the muscle sheet: best set of each session of the exercise done most often */
export function curve(a: App, g: Group) {
  const e = exercises(a.ds, g, a.S.period).filter(x => !x.assist && x.history.length >= 6).sort((x, y) => y.history.length - x.history.length)[0]; if (!e) return ''; const h = e.history, v = h.map(p => p.v), lo = Math.min(...v) * 0.97, hi = Math.max(...v), t0 = h[0].t, x = (q: number) => 4 + (q - t0) / Math.max(1, h.at(-1)!.t - t0) * (W - 8), y = (q: number) => 90 - (q - lo) / Math.max(0.01, hi - lo) * 74, sm = h.map((_, i) => { const s = v.slice(Math.max(0, i - 2), i + 3).sort((m, n) => m - n); return s[s.length >> 1]; });
  return `<div class="sec"><div class="between"><h3>${t('force')}</h3><span class="muted">${a.kg(sm[0])} → ${a.kg(sm.at(-1)!)}</span></div><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(e.name)}: ${a.kg(sm[0])} → ${a.kg(sm.at(-1)!)}">${grid}${h.map(p => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="2.2" fill="#55555A"/>`).join('')}<path d="${sm.map((q, i) => `${i ? 'L' : 'M'}${x(h[i].t).toFixed(1)} ${y(q).toFixed(1)}`).join('')}" fill="none" stroke="#008CFF" stroke-width="2" stroke-linejoin="round"/></svg><p class="note">${t('curveX', { x: esc(e.name) })}</p></div>`;
}
