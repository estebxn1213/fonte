import type { Config, Human } from '@vladmandic/human';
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
export async function detect(c: HTMLCanvasElement, strict = true) {
  const { p, w } = await read(c); if (!strict) return p; if (w < 60) throw new PhotoError('small'); if (Math.abs(turn(p)) > 0.42) throw new PhotoError('turned');
  const k = WIDE * FRAME / w, roll = Math.atan2(-(p[263 * 3 + 1] - p[33 * 3 + 1]), p[263 * 3] - p[33 * 3]), o = document.createElement('canvas'); o.width = o.height = FRAME; const g = o.getContext('2d')!; g.fillStyle = '#8a8d92'; g.fillRect(0, 0, FRAME, FRAME); g.imageSmoothingQuality = 'high'; g.translate(FRAME / 2, FRAME * 0.55); g.rotate(-roll); g.scale(k, k); g.translate(-p[6 * 3], p[6 * 3 + 1] - w * 0.12); g.drawImage(c, 0, 0);
  const q = (await read(o)).p, gap = Math.hypot(q[14 * 3] - q[13 * 3], q[14 * 3 + 1] - q[13 * 3 + 1]) / Math.hypot(q[291 * 3] - q[61 * 3], q[291 * 3 + 1] - q[61 * 3 + 1]); o.width = o.height = 0; if (gap > 0.45) throw new PhotoError('open'); return q;
}
/** head turned left or right, radians: from the two cheek edges (234, 454) */
export const turn = (p: number[]) => Math.atan2(p[454 * 3 + 2] - p[234 * 3 + 2], p[454 * 3] - p[234 * 3]);
/** the picture as numbers: centred, 14 cm wide, tenths of a millimetre */
export function shape(p: number[]) {
  const w = Math.hypot(p[454 * 3] - p[234 * 3], p[454 * 3 + 1] - p[234 * 3 + 1], p[454 * 3 + 2] - p[234 * 3 + 2]), m = [0, 1, 2].map(k => p.filter((_, i) => i % 3 === k).reduce((a, b) => a + b, 0) / 468); return p.map((v, i) => Math.round((v - m[i % 3]) / w * 1400));
}
