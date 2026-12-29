/** The detector is a few millimetres off on eyes, brows and mouth. These functions find them in the picture itself and move the 468 points there. No DOM: runs in tests. */
import { solve } from './fit'; import { OVAL, PRINT } from './frame';
/** Grey picture in the frame of the print: 1 is the brightness of the skin around. */
export interface Grey { w: number; h: number; d: Float32Array }
export const EYES = [{ out: 33, in: 133, up: [246, 161, 160, 159, 158, 157, 173], low: [7, 163, 144, 145, 153, 154, 155] }, { out: 263, in: 362, up: [466, 388, 387, 386, 385, 384, 398], low: [249, 390, 373, 374, 380, 381, 382] }];
/** upper edge from the temple to the nose, then the lower edge back */
export const BROWS = [[70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]];
export const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95], PAIRS = [[191, 95], [80, 88], [81, 178], [82, 87], [13, 14], [312, 317], [311, 402], [310, 318], [415, 324]];
const NOSE = [195, 5, 4, 1, 2, 98, 327, 64, 294, 48, 278, 129, 358, 50, 280];
export type XY = [number, number];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), sq = (v: number) => v * v;
/** brightness at a place given in millimetres from the centre of the face */
export const lens = (g: Grey) => { const kx = g.w / (PRINT.x / 5), ky = g.h / (PRINT.y / 5); return (x: number, y: number) => { const a = clamp((x + PRINT.x / 10) * kx - 0.5, 0, g.w - 1.001), b = clamp((PRINT.y / 10 - y) * ky - 0.5, 0, g.h - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, o = j * g.w + i; return (g.d[o] * (1 - u) + g.d[o + 1] * u) * (1 - v) + (g.d[o + g.w] * (1 - u) + g.d[o + g.w + 1] * u) * v; }; };
export const point = (f: ArrayLike<number>, i: number): XY => [f[i * 3] / 10, f[i * 3 + 1] / 10];
export function blur(a: Float32Array, W: number, H: number, r: number, times = 2) {
  if (r < 1) return a; const t = new Float32Array(a.length), run = (s: Float32Array, d: Float32Array, n: number, m: number, i: number, j: number) => { for (let k = 0; k < m; k++) { let v = 0; for (let x = -r; x <= r; x++) v += s[k * j + Math.min(n - 1, Math.max(0, x)) * i]; for (let x = 0; x < n; x++) { d[k * j + x * i] = v / (2 * r + 1); v += s[k * j + Math.min(n - 1, x + r + 1) * i] - s[k * j + Math.max(0, x - r) * i]; } } };
  for (let k = 0; k < times; k++) { run(a, t, W, H, 1, W); run(t, a, H, W, W, 1); } return a;
}
export const soften = (g: Grey, mm: number): Grey => ({ ...g, d: blur(Float32Array.from(g.d), g.w, g.h, Math.round(mm * g.w / (PRINT.x / 5))) });
/** Middle of the coloured part of both eyes, in millimetres: a dark disc 11.7 mm wide, as in every adult. Both eyes look the same way. */
export function irises(g: Grey, face: ArrayLike<number>): XY[] {
  const at = lens(soften(g, 0.4)), v = (x: number, y: number) => Math.min(1.1, at(x, y)), side = [-40, -24, -8, 8, 24, 40, 140, 156, 172, 188, 204, 220].map(a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
  const maps = EYES.map(e => { const a = point(face, e.out), b = point(face, e.in), all = [e.out, e.in, ...e.up, ...e.low].map(i => point(face, i)), mx = (a[0] + b[0]) / 2, my = all.reduce((s, p) => s + p[1], 0) / all.length, list: { dx: number; dy: number; s: number }[] = [];
    for (let dy = -4; dy <= 8; dy += 0.5) for (let dx = -7; dx <= 7; dx += 0.5) { const x = mx + dx, y = my + dy; let best = -9; for (const r of [5.3, 5.8, 6.3]) { let out = 0, rim = 0, core = 0; for (const [c, s] of side) { out += v(x + c * (r + 1), y + s * (r + 1)); rim += v(x + c * (r - 1), y + s * (r - 1)); core += v(x + c * r * 0.45, y + s * r * 0.45); } best = Math.max(best, (out - rim + 0.7 * (out - core)) / side.length); }
      list.push({ dx, dy, s: best - 0.1 * (sq(dx / 5) + sq((dy - 1.5) / 4)) }); }
    return { mx, my, list: list.sort((p, q) => q.s - p.s).slice(0, 160) }; });
  let best = -99, out: XY[] = [[maps[0].mx, maps[0].my], [maps[1].mx, maps[1].my]]; for (const p of maps[0].list) for (const q of maps[1].list) { const s = p.s + q.s - 0.1 * (sq((p.dx - q.dx) / 2) + sq((p.dy - q.dy) / 1.5)); if (s > best) { best = s; out = [[maps[0].mx + p.dx, maps[0].my + p.dy], [maps[1].mx + q.dx, maps[1].my + q.dy]]; } } return out;
}
/** moves some of the points and lets their neighbours follow; nose and outline stay */
export function pull(face: ArrayLike<number>, moves: Map<number, XY>): number[] {
  const m = new Map<number, XY>([...OVAL, ...NOSE].map(i => [i, [0, 0]])); moves.forEach((v, i) => m.set(i, v)); const K = [...m.keys()], n = K.length, phi = (r: number) => { const t = 1 - r / 45; return t <= 0 ? 0 : t ** 4 * (4 * r / 45 + 1); }, P = K.map(i => point(face, i)), A = new Float64Array(n * n), D = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) { for (let j = 0; j <= i; j++) A[i * n + j] = phi(Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1])) + (i === j ? 0.002 : 0); const [x, y] = m.get(K[i])!; D[i * 2] = x; D[i * 2 + 1] = y; } solve(A, n, D, 2);
  const o = Array.from(face); for (let i = 0; i < o.length / 3; i++) { const [x, y] = point(face, i); let u = 0, v = 0; for (let k = 0; k < n; k++) { const f = phi(Math.hypot(x - P[k][0], y - P[k][1])); u += f * D[k * 2]; v += f * D[k * 2 + 1]; } o[i * 3] = Math.round(o[i * 3] + u * 10); o[i * 3 + 1] = Math.round(o[i * 3 + 1] + v * 10); } return o;
}
/** Eyelids, brows and mouth where the picture shows them. */
export function trace(g: Grey, face: number[]): number[] {
  const moves = new Map<number, XY>(), at = lens(soften(g, 0.5)), P = (i: number) => point(face, i), C = irises(g, face), top = [0, 0];
  EYES.forEach((e, k) => {
    const [cx, cy] = C[k], a = P(e.out), b = P(e.in), row = (y: number) => { let s = 0; for (const x of [-2, -1, 0, 1, 2]) s += Math.min(1.1, at(cx + x, y)); return s / 5; }, mid = (a[1] + b[1]) / 2, line = (x: number) => cy - 1 + 0.8 * (a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) - mid);
    let up = 4.2, s0 = -9; for (let d = 1.5; d <= 7; d += 0.25) { const s = row(cy + d + 0.9) - row(cy + d - 0.9) - 0.08 * sq((d - 4) / 2); if (s > s0) { s0 = s; up = d; } } let low = 5, s1 = -9; for (let d = 3; d <= 7.5; d += 0.25) { const s = row(cy - d - 0.9) - row(cy - d + 0.9) - 0.08 * sq((d - 5) / 1.5); if (s > s1) { s1 = s; low = d; } }
    top[k] = cy + up; const flat = (i: number) => { const [x, y] = P(i); return Math.abs(y - (a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))); }, hu = Math.max(...e.up.map(flat), 0.5), hl = Math.max(...e.low.map(flat), 0.5), put = (i: number, y: number) => moves.set(i, [0, y - P(i)[1]]);
    put(e.out, line(a[0])); put(e.in, line(b[0])); for (const i of e.up) put(i, line(P(i)[0]) + (cy + up - line(cx)) * flat(i) / hu); for (const i of e.low) put(i, line(P(i)[0]) - (line(cx) - cy + low) * flat(i) / hl);
  });
  // brows: the darkest band of their shape, above the eyelid
  const maps = BROWS.map((B, k) => { const Q = B.map(P), y0 = Math.min(...Q.map(p => p[1])), x0 = Math.min(...Q.map(p => p[0])), x1 = Math.max(...Q.map(p => p[0])), inn: XY[] = [], over: XY[] = [], under: XY[] = [], edge = (l: XY[], x: number) => { for (let i = 0; i < 4; i++) { const [p, q] = [l[i], l[i + 1]]; if ((x - p[0]) * (x - q[0]) <= 0) return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0] || 1); } return null; }, hi = Q.slice(0, 5), lo = Q.slice(5);
    for (let x = x0 + 1; x < x1; x += 1.5) { const u = edge(hi, x), l = edge(lo, x); if (u === null || l === null) continue; for (const f of [0.15, 0.4, 0.65, 0.9]) inn.push([x, l + (u - l) * f]); over.push([x, u + 1.5], [x, u + 3]); under.push([x, l - 1.5], [x, l - 2.5]); }
    const mean = (l: XY[], dx: number, dy: number) => l.reduce((s, [x, y]) => s + Math.min(1.1, at(x + dx, y + dy)), 0) / (l.length || 1), list: { dx: number; dy: number; s: number }[] = []; for (let dy = -9; dy <= 5; dy += 0.5) { if (y0 + dy < top[k] + 1.5) continue; for (let dx = -3; dx <= 3; dx++) list.push({ dx, dy, s: 0.6 * mean(over, dx, dy) + 0.4 * mean(under, dx, dy) - mean(inn, dx, dy) - 0.05 * (sq((dy + 2) / 4) + sq(dx / 3)) }); } return list; });
  let best = -99, pick: { dx: number; dy: number }[] | null = null; for (const p of maps[0]) for (const q of maps[1]) { const s = p.s + q.s - 0.05 * (sq((p.dy - q.dy) / 2) + sq((p.dx + q.dx) / 2)); if (s > best) { best = s; pick = [p, q]; } }
  if (pick) BROWS.forEach((B, k) => { const { dx, dy } = pick![k]; for (let i = 0; i < 5; i++) { const u = P(B[i]), l = P(B[9 - i]), x = (u[0] + l[0]) / 2 + dx; let s = 1e-6, m = 0; const c = (u[1] + l[1]) / 2 + dy, half = (u[1] - l[1]) / 2 + 2; for (let y = -half; y <= half; y += 0.5) { const w = sq(Math.max(0, 0.97 - at(x, c + y))); s += w; m += w * y; } const bend = clamp(m / s * Math.min(1, s / 0.05), -2.5, 2.5) * 0.6; moves.set(B[i], [dx, dy + bend]); moves.set(B[9 - i], [dx, dy + bend]); } });
  // mouth: the dark line between closed lips
  const wide = Math.hypot(P(61)[0] - P(291)[0], P(61)[1] - P(291)[1]), gap = (P(13)[1] - P(14)[1]) / wide; let shift = 0; if (gap < 0.06) { let s0 = 9; for (let dy = -4; dy <= 4; dy += 0.25) { let s = 0; for (const [i, j] of PAIRS) { const p = P(i), q = P(j); s += Math.min(1.1, at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + dy)); } s = s / PAIRS.length + 0.05 * sq(dy / 2.5); if (s < s0) { s0 = s; shift = dy; } } }
  for (const i of [...LIPS, ...INNER]) moves.set(i, [0, shift]); return pull(face, moves);
}
