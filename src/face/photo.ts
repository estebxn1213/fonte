import type { Config, Human } from '@vladmandic/human'; import { solve } from './fit'; import { FULL, OVAL, PRINT } from './frame'; import { blur, trace } from './trace';
/** Reads a face on this device: detector and mesh model come from our own site, the picture goes nowhere. */
export type Trouble = 'none' | 'many' | 'turned' | 'small' | 'open' | 'file' | 'model';
export class PhotoError extends Error { constructor(readonly why: Trouble) { super(why); } }
let human: Promise<Human> | null = null;
const engine = () => human ??= (async () => {
  const { Human } = await import('@vladmandic/human'), off = { enabled: false }, c: Partial<Config> = { backend: 'webgl', modelBasePath: '/face/', cacheModels: false, cacheSensitivity: 0, debug: false, async: true, warmup: 'none', filter: { enabled: true, equalization: false }, gesture: off, body: off, hand: off, object: off, segmentation: off, face: { enabled: true, detector: { modelPath: 'blazeface.json', rotation: true, maxDetected: 3, minConfidence: 0.35 }, mesh: { enabled: true, modelPath: 'facemesh.json' }, attention: off, iris: off, emotion: off, description: off, antispoof: off, liveness: off, gear: off } } as Partial<Config>;
  const h = new Human(c); await h.load(); return h;
})().catch(e => { human = null; console.error(e); throw new PhotoError('model'); });
export async function picture(f: Blob, max = 1024) {
  let b: ImageBitmap; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new PhotoError('file'); }
  const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
}
/** The network gives depth in its own unit: this turns it into face widths. Measured on our two heads, whose real depth is known. */
const DEEP = 0.00707, FRAME = 720, WIDE = 0.364;
/** largest face of a picture as 468 points: x right, y up, z towards the camera, in pixels */
async function read(c: HTMLCanvasElement) {
  const r = await (await engine()).detect(c), F = r.face.filter(f => f.mesh?.length >= 468).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]); if (!F.length) throw new PhotoError('none');
  if (F[1] && F[1].box[2] * F[1].box[3] > 0.4 * F[0].box[2] * F[0].box[3]) throw new PhotoError('many');
  const m = F[0].mesh, [x, y, z] = [0, 1, 2].map(k => (m[454][k] ?? 0) - (m[234][k] ?? 0)), w = Math.hypot(x, y) / Math.sqrt(1 - Math.min(0.6, (z * DEEP) ** 2)); return { p: m.slice(0, 468).flatMap(([a, b, d]) => [a, -b, -(d ?? 0) * DEEP * w]), w };
}
/** Two passes: find the face, then frame it upright like the reference pictures of our own heads and read it again. `lay` draws the photo in that frame, at any size. */
async function upright(c: HTMLCanvasElement) {
  const { p, w } = await read(c); if (w < 60) throw new PhotoError('small'); if (Math.abs(turn(p)) > 0.42) throw new PhotoError('turned');
  const k = WIDE * FRAME / w, roll = Math.atan2(-(p[263 * 3 + 1] - p[33 * 3 + 1]), p[263 * 3] - p[33 * 3]), lay = (g: CanvasRenderingContext2D) => { g.imageSmoothingQuality = 'high'; g.translate(FRAME / 2, FRAME * 0.55); g.rotate(-roll); g.scale(k, k); g.translate(-p[6 * 3], p[6 * 3 + 1] - w * 0.12); g.drawImage(c, 0, 0); };
  const o = document.createElement('canvas'); o.width = o.height = FRAME; const g = o.getContext('2d')!; g.fillStyle = '#8a8d92'; g.fillRect(0, 0, FRAME, FRAME); lay(g);
  try { const q = (await read(o)).p, gap = Math.hypot(q[14 * 3] - q[13 * 3], q[14 * 3 + 1] - q[13 * 3 + 1]) / Math.hypot(q[291 * 3] - q[61 * 3], q[291 * 3 + 1] - q[61 * 3 + 1]); if (gap > 0.45) throw new PhotoError('open'); return { q, lay }; } finally { o.width = o.height = 0; }
}
/** quick look at one frame of the camera: place and width of the face (parts of the frame), pose, mouth, light */
export async function glance(c: HTMLCanvasElement) {
  const F = (await (await engine()).detect(c)).face.filter(f => f.mesh?.length >= 468).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]), none = { n: 0, x: 0, y: 0, w: 0, turn: 0, roll: 0, open: 0, light: 0, uneven: 0 }; if (!F.length) return none;
  const m = F[0].mesh, p = m.slice(0, 468).flatMap(([a, b, d]) => [a, -b, -(d ?? 0) * DEEP * Math.hypot(m[454][0] - m[234][0], m[454][1] - m[234][1])]), d = (i: number, j: number) => Math.hypot(m[i][0] - m[j][0], m[i][1] - m[j][1]), g = c.getContext('2d')!, r = d(234, 454) * 0.09, tone = (i: number) => { const s = Math.max(2, Math.round(r)), q = g.getImageData(Math.round(m[i][0] - s / 2), Math.round(m[i][1] - s / 2), s, s).data; let v = 0; for (let k = 0; k < q.length; k += 4) v += 0.3 * q[k] + 0.59 * q[k + 1] + 0.11 * q[k + 2]; return v / (q.length / 4) / 255; }, a = tone(50), b = tone(280);
  return { n: F.filter(f => f.box[2] * f.box[3] > 0.4 * F[0].box[2] * F[0].box[3]).length, x: (m[234][0] + m[454][0]) / 2 / c.width, y: (m[10][1] + m[152][1]) / 2 / c.height, w: d(234, 454) / c.width, turn: turn(p), roll: Math.atan2(m[263][1] - m[33][1], m[263][0] - m[33][0]), open: d(13, 14) / d(61, 291), light: (a + b) / 2, uneven: Math.abs(a - b) / Math.max(0.02, Math.max(a, b)) };
}
export const detect = async (c: HTMLCanvasElement, strict = true) => strict ? (await upright(c)).q : (await read(c)).p;
/** What the statue keeps of a photo: the shape of the face, and a small grey print of its features. */
export async function likeness(c: HTMLCanvasElement) { const { q, lay } = await upright(c), { grey, skin } = imprint(lay, q); return { face: trace(grey, shape(q)), skin }; }
/** head turned left or right, radians: from the two cheek edges (234, 454) */
export const turn = (p: number[]) => Math.atan2(p[454 * 3 + 2] - p[234 * 3 + 2], p[454 * 3] - p[234 * 3]);
/** the picture as numbers: centred, 14 cm wide, tenths of a millimetre */
export function shape(p: number[]) {
  const w = Math.hypot(p[454 * 3] - p[234 * 3], p[454 * 3 + 1] - p[234 * 3 + 1], p[454 * 3 + 2] - p[234 * 3 + 2]), m = [0, 1, 2].map(k => p.filter((_, i) => i % 3 === k).reduce((a, b) => a + b, 0) / 468); return p.map((v, i) => Math.round((v - m[i % 3]) / w * 1400));
}
/** Brows, eyes, lips, folds: how much darker or lighter than the skin around them. The light of the room and the colour of the skin are divided out: small details
 *  by the brightness just around, larger shades (eye sockets, stubble, cheeks) by a smooth fit of the light, then made even between left and right. */
function imprint(lay: (g: CanvasRenderingContext2D) => void, q: number[]) {
  const { w: W, h: H, x: RX, y: RY } = PRINT, n = W * H, wide = Math.hypot(q[454 * 3] - q[234 * 3], q[454 * 3 + 1] - q[234 * 3 + 1], q[454 * 3 + 2] - q[234 * 3 + 2]), mx = q.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b, 0) / 468, my = q.filter((_, i) => i % 3 === 1).reduce((a, b) => a + b, 0) / 468, u = wide / 1400, px = 2 * RX * u / W, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#8a8d92'; g.fillRect(0, 0, W, H); g.save(); g.scale(1 / px, 1 / px); g.translate(RX * u - mx, RY * u + my); lay(g); g.restore(); const im = g.getImageData(0, 0, W, H), L = new Float32Array(n), M = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = (0.3 * im.data[i * 4] + 0.59 * im.data[i * 4 + 1] + 0.11 * im.data[i * 4 + 2]) / 255 + 0.02;
  const X = (k: number) => (q[k * 3] - mx + RX * u) / px, Y = (k: number) => (-q[k * 3 + 1] + my + RY * u) / px; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); for (const k of OVAL) g.lineTo(X(k), Y(k)); g.fill(); const m = g.getImageData(0, 0, W, H).data; for (let i = 0; i < n; i++) M[i] = m[i * 4] / 255;
  const A = L.map((v, i) => v * M[i]), B = M.slice(), r = Math.round(W * 0.075); blur(A, W, H, r, 3); blur(B, W, H, r, 3); const around = A.map((a, i) => B[i] > 1e-3 ? a / B[i] : 0.5), light = lamp(around, M, W, H), mid = [10, 168, 1, 152].map(k => [X(k), Y(k)]), big = around.map((v, i) => Math.log(v) - light(i % W, Math.floor(i / W))), d = new Float32Array(n);
  for (let y = 0, i = 0; y < H; y++) { let k = 0; while (k < 2 && mid[k + 1][1] < y) k++; const [a, b] = [mid[k], mid[k + 1]], axis = a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))); for (let x = 0; x < W; x++, i++) { if (!M[i]) { d[i] = 1; continue; } const o = Math.round(2 * axis - x), j = o >= 0 && o < W && M[y * W + o] ? y * W + o : i; d[i] = 1 + (L[i] / around[i] * Math.exp(0.6 * (big[i] + big[j]) / 2) - 1) * M[i]; } }
  for (let i = 0; i < n; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, d[i] / FULL))); im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); const skin = c.toDataURL('image/jpeg', 0.82); c.width = c.height = 0; return { grey: { w: W, h: H, d }, skin };
}
/** The light of the room as a curved surface through the brightness of the skin (logarithm). Dark places such as a beard hardly count. */
function lamp(a: Float32Array, M: Float32Array, W: number, H: number) {
  const f = (x: number, y: number) => { const u = x / W * 2 - 1, v = y / H * 2 - 1; return [1, u, v, u * u, u * v, v * v]; }; let c = [0, 0, 0, 0, 0, 0];
  for (let it = 0; it < 5; it++) { const S = new Float64Array(36), D = new Float64Array(6); for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { const i = y * W + x; if (M[i] < 0.5) continue; const b = f(x, y), v = Math.log(a[i]), e = v - b.reduce((s, z, k) => s + z * c[k], 0), w = it && e < 0 ? 1 / (1 + (e / 0.08) ** 2) : 1; for (let j = 0; j < 6; j++) { D[j] += w * b[j] * v; for (let k = 0; k <= j; k++) S[j * 6 + k] += w * b[j] * b[k]; } } for (let k = 0; k < 6; k++) S[k * 7] += 1e-6; solve(S, 6, D, 1); c = Array.from(D); }
  return (x: number, y: number) => { const b = f(x, y); return b.reduce((s, z, k) => s + z * c[k], 0); };
}
