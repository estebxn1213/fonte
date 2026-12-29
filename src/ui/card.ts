import type { Counts } from '../data/aggregate'; import { ranked } from '../data/aggregate'; import type { Group } from '../data/types'; import { muscle, nf, t } from '../i18n';
export const F = "'Barlow Condensed'";
/** 1080 x 1920 picture of the cast statue. */
export async function statueCard(o: { sets: number; title: string; demo: boolean; statue: HTMLCanvasElement }): Promise<Blob> {
  await Promise.all([document.fonts.load(`700 100px ${F}`), document.fonts.load("500 30px 'Inter Variable'")]); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d')!, T = (s: string, X: number, Y: number, font: string, col: string, al: CanvasTextAlign = 'left') => { x.font = font; x.fillStyle = col; x.textAlign = al; x.fillText(s, X, Y); }, I = "500 30px 'Inter Variable',sans-serif";
  x.fillStyle = '#000000'; x.fillRect(0, 0, 1080, 1920); const g = x.createRadialGradient(540, 1010, 60, 540, 1010, 820); g.addColorStop(0, '#26282B'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(0, 150, 1080, 1770);
  T(o.title, 64, 96, I, '#C9CCD0'); const n = nf(o.sets, 0), s = t('sets').toUpperCase(); x.font = `700 100px ${F}`; const k = Math.min(270, 100 * 940 / (x.measureText(`${n} ${s}`).width)); T(n, 60, 130 + k * 0.72, `700 ${k}px ${F}`, '#FFFFFF'); const w = x.measureText(`${n} `).width; T(s, 60 + w, 130 + k * 0.72, `700 ${k}px ${F}`, '#008CFF');
  x.drawImage(o.statue, 0, 1920 - 165 - o.statue.height); T('FONTE', 60, 1862, `700 64px ${F}`, '#FFFFFF'); T(o.demo ? t('demoTag') : t('shapeCard'), 1016, 1832, "500 28px 'Inter Variable',sans-serif", '#A6ABB0', 'right'); T('fonte-hevy.vercel.app', 1016, 1868, "500 28px 'Inter Variable',sans-serif", '#A6ABB0', 'right'); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('card')), 'image/png'));
}
/** 1080 x 1920 story card. Totals only: no name, no date, no weight. */
export async function card(o: { sets: number; title: string; c: Counts; low: Group | null; demo: boolean; body: HTMLCanvasElement }): Promise<Blob> {
  await Promise.all([document.fonts.load(`700 100px ${F}`), document.fonts.load("500 30px 'Inter Variable'")]);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d')!, T = (s: string, X: number, Y: number, size: number, col: string, al: CanvasTextAlign = 'left', font = `700 ${size}px ${F}`) => { x.font = font; x.fillStyle = col; x.textAlign = al; x.fillText(s, X, Y); return x.measureText(s).width; }, I = (s: string, X: number, Y: number, size: number, col = '#8E949A', al: CanvasTextAlign = 'left') => T(s, X, Y, size, col, al, `500 ${size}px 'Inter Variable',sans-serif`);
  x.fillStyle = '#000000'; x.fillRect(0, 0, 1080, 1920); const n = nf(o.sets, 0); x.font = `700 100px ${F}`; const size = Math.min(520, 100 * 960 / x.measureText(n).width);
  T(n, 56, 120 + size * 0.72, size, '#FFFFFF'); T(t('sets').toUpperCase(), 62, 120 + size * 0.72 + 92, 84, '#008CFF'); I(o.title, 64, 92, 32);
  x.drawImage(o.body, 0, 1920 - o.body.height - 120);
  const top3 = ranked(o.c).slice(0, 3); let y = 960; for (const g of top3) { T(nf(o.c[g].total, 0), 1016, y, 92, '#FFFFFF', 'right'); I(muscle(g), 1016, y + 38, 30, '#8E949A', 'right'); y += 160; }
  if (o.low) { T(nf(o.c[o.low].total, 0), 1016, 1560, 92, '#AEB3B7', 'right'); I(muscle(o.low), 1016, 1598, 30, '#8E949A', 'right'); I(t('forgotten'), 1016, 1636, 30, '#8E949A', 'right'); }
  T('FONTE', 60, 1846, 64, '#FFFFFF'); I(o.demo ? t('demoTag') : t('shapeCard'), 1016, 1822, 28, '#8E949A', 'right'); I('fonte-hevy.vercel.app', 1016, 1858, 28, '#8E949A', 'right');
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('card')), 'image/png'));
}
