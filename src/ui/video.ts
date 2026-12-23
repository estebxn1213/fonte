import { ranked, totalSets } from '../data/aggregate'; import { muscle, nf, t } from '../i18n'; import type { App } from './app'; import { F } from './card';
/* A 9 second vertical film of the body being built, made in the browser. Totals only: no name, no date, no weight. */
const KINDS = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const videoKind = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? null : KINDS.find(k => MediaRecorder.isTypeSupported(k)) ?? null;
const INTRO = 900, BUILD = 5600, END = 2700, ease = (x: number) => x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
export async function film(a: App, tick: (f: number) => void, stop: () => boolean): Promise<File | null> {
  const kind = videoKind()!, k = matchMedia('(pointer:coarse)').matches ? 2 / 3 : 1, w = 1080 * k, h = 1920 * k, S = a.S, n = a.n, all = a.full, v = a.v!, b = v.bodies[0], bh = Math.round(1330 * k), set = v.film(w, bh), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { alpha: false })!;
  await Promise.all([document.fonts.load(`700 100px ${F}`), document.fonts.load("500 30px 'Inter Variable'")]); const mx = Math.max(1, ...S.sets), total = totalSets(S), big = nf(total, 0); x.font = `700 100px ${F}`; const size = Math.min(400, 100 * 960 / x.measureText(big).width);
  const T = (s: string, X: number, Y: number, z: number, col: string, al: CanvasTextAlign = 'left', f = `700 ${z}px ${F}`) => { x.font = f; x.fillStyle = col; x.textAlign = al; x.fillText(s, X, Y); }, I = (s: string, X: number, Y: number, z: number, col = '#A3A8AE', al: CanvasTextAlign = 'left') => T(s, X, Y, z, col, al, `500 ${z}px 'Inter Variable',sans-serif`);
  let shown = -2; const paint = (ms: number) => {
    const f = Math.min(1, Math.max(0, (ms - INTRO) / BUILD)), i = ms < INTRO ? -1 : Math.min(n - 1, Math.floor(f * n)), out = Math.min(1, Math.max(0, (ms - INTRO - BUILD) / 500));
    if (i !== shown) { shown = i; if (i < 0) b.setValues({}); else b.setValues(a.levelsAt(i)); }
    set.draw(0, { yaw: 0.42 + ease(Math.min(1, ms / (INTRO + BUILD))) * Math.PI * 2, pitch: 0.02, y: 0.9, x: 0, vis: 2.06 });
    x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1920); x.globalAlpha = 1;
    const now = i < 0 ? 0 : totalSets(S, 0, i); T(nf(now, 0), 56, 110 + size * 0.72, size, '#FFF'); T(t('sets').toUpperCase(), 62, 110 + size * 0.72 + 84, 78, '#008CFF'); I(a.periodName(), 64, 84, 34);
    x.drawImage(set.canvas, 0, 390, 1080, bh / k);
    if (out) { x.globalAlpha = out; const top = ranked(all).slice(0, 3); top.forEach((g, j) => { const y = 860 + j * 170 + (1 - ease(out)) * 40; T(nf(all[g].total, 0), 1016, y, 100, '#FFF', 'right'); I(muscle(g), 1016, y + 42, 32, '#A3A8AE', 'right'); }); x.globalAlpha = 1; }
    const bw = 952 / n; for (let j = 0; j < n; j++) { const q = Math.max(3, S.sets[j] / mx * 74); x.fillStyle = j === i && !out ? '#008CFF' : j <= i ? '#C9CCD0' : '#2C2C2E'; x.fillRect(64 + j * bw, 1786 - q, Math.max(1, bw - 3), q); }
    T('FONTE', 60, 1868, 64, '#FFF'); I(a.ds.demo ? t('demoTag') : t('shapeCard'), 1016, 1836, 28, '#A3A8AE', 'right'); I('fonte-hevy.vercel.app', 1016, 1872, 28, '#A3A8AE', 'right');
  };
  try {
    b.select(null); b.setLook('athlete', true); b.setValues({}, true); paint(0); const parts: Blob[] = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: kind, videoBitsPerSecond: k < 1 ? 6e6 : 9e6 }), done = new Promise<void>((ok, no) => { rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; rec.onstop = () => ok(); rec.onerror = () => no(new Error('recorder')); });
    rec.start(); let at = 0, last = performance.now(); const LEN = INTRO + BUILD + END;
    await new Promise<void>(ok => { const step = (now: number) => { if (stop()) return ok(); if (document.hidden) { if (rec.state === 'recording') rec.pause(); } else { if (rec.state === 'paused') rec.resume(); at += Math.min(100, now - last); paint(at); tick(Math.min(1, at / LEN)); } last = now; if (at >= LEN) ok(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
    rec.stop(); await done; if (stop()) return null; const type = kind.split(';')[0]; return new File(parts, `fonte.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type });
  } finally { set.end(); b.setValues(a.levelsAt(n - 1), true); }
}
