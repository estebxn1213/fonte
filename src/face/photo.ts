import type { Config, Human } from '@vladmandic/human'; import { FULL, OVAL, PRINT } from './frame';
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
/** Two passes: find the face, then frame it upright like the reference pictures of our own heads and read it again. */
async function upright(c: HTMLCanvasElement) {
  const { p, w } = await read(c); if (w < 60) throw new PhotoError('small'); if (Math.abs(turn(p)) > 0.42) throw new PhotoError('turned');
  const k = WIDE * FRAME / w, roll = Math.atan2(-(p[263 * 3 + 1] - p[33 * 3 + 1]), p[263 * 3] - p[33 * 3]), o = document.createElement('canvas'); o.width = o.height = FRAME; const g = o.getContext('2d')!; g.fillStyle = '#8a8d92'; g.fillRect(0, 0, FRAME, FRAME); g.imageSmoothingQuality = 'high'; g.translate(FRAME / 2, FRAME * 0.55); g.rotate(-roll); g.scale(k, k); g.translate(-p[6 * 3], p[6 * 3 + 1] - w * 0.12); g.drawImage(c, 0, 0);
  const q = (await read(o)).p, gap = Math.hypot(q[14 * 3] - q[13 * 3], q[14 * 3 + 1] - q[13 * 3 + 1]) / Math.hypot(q[291 * 3] - q[61 * 3], q[291 * 3 + 1] - q[61 * 3 + 1]); if (gap > 0.45) { o.width = o.height = 0; throw new PhotoError('open'); } return { q, o };
}
export const detect = async (c: HTMLCanvasElement, strict = true) => strict ? (await upright(c)).q : (await read(c)).p;
/** What the statue keeps of a photo: the shape of the face, and a small grey print of its features. */
export async function likeness(c: HTMLCanvasElement) { const { q, o } = await upright(c), face = shape(q), skin = imprint(o, q); o.width = o.height = 0; return { face, skin }; }
/** head turned left or right, radians: from the two cheek edges (234, 454) */
export const turn = (p: number[]) => Math.atan2(p[454 * 3 + 2] - p[234 * 3 + 2], p[454 * 3] - p[234 * 3]);
/** the picture as numbers: centred, 14 cm wide, tenths of a millimetre */
export function shape(p: number[]) {
  const w = Math.hypot(p[454 * 3] - p[234 * 3], p[454 * 3 + 1] - p[234 * 3 + 1], p[454 * 3 + 2] - p[234 * 3 + 2]), m = [0, 1, 2].map(k => p.filter((_, i) => i % 3 === k).reduce((a, b) => a + b, 0) / 468); return p.map((v, i) => Math.round((v - m[i % 3]) / w * 1400));
}
/** Brows, eyes, lips, folds: how much darker or lighter than the skin around them. The light of the room and the colour of the skin are divided out. */
function imprint(o: HTMLCanvasElement, q: number[]) {
  const { w: W, h: H, x: RX, y: RY } = PRINT, wide = Math.hypot(q[454 * 3] - q[234 * 3], q[454 * 3 + 1] - q[234 * 3 + 1], q[454 * 3 + 2] - q[234 * 3 + 2]), mx = q.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b, 0) / 468, my = q.filter((_, i) => i % 3 === 1).reduce((a, b) => a + b, 0) / 468, u = wide / 1400, px = 2 * RX * u / W, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(o, mx - RX * u, -my - RY * u, 2 * RX * u, 2 * RY * u, 0, 0, W, H); const im = g.getImageData(0, 0, W, H), n = W * H, L = new Float32Array(n), M = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = (0.3 * im.data[i * 4] + 0.59 * im.data[i * 4 + 1] + 0.11 * im.data[i * 4 + 2]) / 255 + 0.02;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); for (const k of OVAL) g.lineTo((q[k * 3] - mx + RX * u) / px, (-q[k * 3 + 1] + my + RY * u) / px); g.fill(); const m = g.getImageData(0, 0, W, H).data; for (let i = 0; i < n; i++) M[i] = m[i * 4] / 255;
  const inside = [...L].filter((_, i) => M[i] > 0.5).sort((a, b) => a - b), mid = inside[Math.floor(inside.length * 0.6)] ?? 0.5, A = L.map((v, i) => v * M[i]), B = M.slice(); for (let k = 0; k < 3; k++) { blur(A, W, H, Math.round(W * 0.075)); blur(B, W, H, Math.round(W * 0.075)); }
  for (let i = 0; i < n; i++) { const around = B[i] > 1e-3 ? (A[i] / B[i]) ** 0.75 * mid ** 0.25 : mid, r = L[i] / around; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, (1 + (r - 1) * M[i]) / FULL))); im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const s = c.toDataURL('image/jpeg', 0.86); c.width = c.height = 0; return s;
}
function blur(a: Float32Array, W: number, H: number, r: number) {
  const t = new Float32Array(a.length), run = (s: Float32Array, d: Float32Array, n: number, m: number, i: number, j: number) => { for (let k = 0; k < m; k++) { let v = 0; for (let x = -r; x <= r; x++) v += s[k * j + Math.min(n - 1, Math.max(0, x)) * i]; for (let x = 0; x < n; x++) { d[k * j + x * i] = v / (2 * r + 1); v += s[k * j + Math.min(n - 1, x + r + 1) * i] - s[k * j + Math.max(0, x - r) * i]; } } }; run(a, t, W, H, 1, W); run(t, a, H, W, W, 1);
}
