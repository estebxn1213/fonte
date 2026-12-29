import * as THREE from 'three'; import type { FaceRef } from './fit'; import { draw, type Drawn } from './draw'; import { FULL, OVAL, PRINT } from './frame'; import { trace } from './trace'; import tri from './tri.json';
/** `tone` multiplies the colour of the skin, `cut` is the relief of a print in millimetres. `face`: the points it was drawn for. */
export interface Print { texture: THREE.Texture; face: number[]; tone(u: number, v: number): number; cut(u: number, v: number): number }
let last: { s: string; f: number[]; job: Promise<Print> } | null = null;
export function print(s: string, f: number[]) { if (last?.s !== s || last.f !== f) last = { s, f, job: open(s, f) }; return last.job; }
async function open(s: string, f: number[]): Promise<Print> {
  const im = new Image(); im.src = s; await im.decode(); const { w, h } = PRINT, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, grey = { w, h, d: Float32Array.from({ length: w * h }, (_, i) => d[i * 4] / 255 * FULL) }; c.width = c.height = 0;
  return finish(draw(grey, im.naturalWidth < w ? f = trace(grey, f) : f), f); // prints saved before the points were set on the picture
}
/** The drawing as a texture: tone, then the two slopes of the relief, for light that turns with the head. */
export function finish({ w, h, tone, lift, cut }: Drawn, face: number[]): Print {
  const px = new Uint8Array(w * h * 4), k = w / (PRINT.x / 5) / 2; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { px[i * 4] = Math.round(255 * Math.min(1, Math.max(0, tone[i] / FULL))); px[i * 4 + 1] = byte((lift[x < w - 1 ? i + 1 : i] - lift[x ? i - 1 : i]) * k); px[i * 4 + 2] = byte((lift[y ? i - w : i] - lift[y < h - 1 ? i + w : i]) * k); px[i * 4 + 3] = 255; }
  const texture = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true;
  const read = (a: Float32Array) => (u: number, v: number) => { const x = Math.min(w - 1.001, Math.max(0, u * w - 0.5)), y = Math.min(h - 1.001, Math.max(0, v * h - 0.5)), i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, o = j * w + i; return (a[o] * (1 - p) + a[o + 1] * p) * (1 - q) + (a[o + w] * (1 - p) + a[o + w + 1] * p) * q; };
  return { texture, face, tone: read(tone), cut: read(cut) };
}
/** slope stored in a byte: 128 is flat, the ends are 2 in 1 */
const byte = (s: number) => Math.round(127.5 + 63.5 * Math.min(2, Math.max(-2, s)));
interface Seat { v: Uint32Array; t: Uint16Array; b: Float32Array; w: Float32Array }
const seats = new WeakMap<FaceRef, Seat>();
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** For each vertex of the front of the head: the triangle of face points it sits on, and how strongly it takes the print. Same for every photo. */
function seat(g: THREE.BufferGeometry, ref: FaceRef): Seat {
  const old = seats.get(ref); if (old) return old; const P = g.getAttribute('position'), N = g.getAttribute('normal'), A = ref.at, v: number[] = [], t: number[] = [], b: number[] = [], w: number[] = [], X = (i: number) => A[i * 3], Y = (i: number) => A[i * 3 + 1], T = tri.length / 3, box = new Float32Array(T * 4), BROW = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300].sort((a, c) => X(a) - X(c)), brow = (x: number) => { let i = 0; while (i < BROW.length - 2 && X(BROW[i + 1]) < x) i++; const a = BROW[i], c = BROW[i + 1], f = Math.min(1, Math.max(0, (x - X(a)) / (X(c) - X(a) || 1))); return Y(a) + (Y(c) - Y(a)) * f - 0.6 * Math.max(0, Math.abs(x) - Math.abs(X(x < 0 ? BROW[0] : BROW[9]))); }; let y0 = 1e9, y1 = -1e9, x1 = 0; for (const i of OVAL) { y0 = Math.min(y0, Y(i)); y1 = Math.max(y1, Y(i)); x1 = Math.max(x1, Math.abs(X(i))); }
  for (let k = 0; k < T; k++) { const [i, j, l] = [tri[k * 3], tri[k * 3 + 1], tri[k * 3 + 2]]; box.set([Math.min(X(i), X(j), X(l)), Math.max(X(i), X(j), X(l)), Math.min(Y(i), Y(j), Y(l)), Math.max(Y(i), Y(j), Y(l))], k * 4); }
  for (let n = 0; n < P.count; n++) {
    const x = P.getX(n), y = P.getY(n), z = P.getZ(n); if (y < y0 || y > y1 || Math.abs(x) > x1 || z < -0.05) continue; let edge = 1e9; for (let i = 0; i < OVAL.length; i++) { const a = OVAL[i], c = OVAL[(i + 1) % OVAL.length], dx = X(c) - X(a), dy = Y(c) - Y(a), s = Math.min(1, Math.max(0, ((x - X(a)) * dx + (y - Y(a)) * dy) / (dx * dx + dy * dy || 1))); edge = Math.min(edge, Math.hypot(x - X(a) - s * dx, y - Y(a) - s * dy)); }
    const f = step(0.004, 0.02, edge) * step(0.1, 0.45, N.getZ(n)) * (1 - step(0.004, 0.02, y - brow(x))); if (!f && y > brow(x) + 0.03) continue;
    let best = 1e9, bt = -1, bb = [0, 0, 0]; for (let k = 0; k < T; k++) {
      if (x < box[k * 4] - 0.003 || x > box[k * 4 + 1] + 0.003 || y < box[k * 4 + 2] - 0.003 || y > box[k * 4 + 3] + 0.003) continue; const i = tri[k * 3], j = tri[k * 3 + 1], l = tri[k * 3 + 2], D = (Y(j) - Y(l)) * (X(i) - X(l)) + (X(l) - X(j)) * (Y(i) - Y(l)); if (Math.abs(D) < 1e-10) continue;
      let p = ((Y(j) - Y(l)) * (x - X(l)) + (X(l) - X(j)) * (y - Y(l))) / D, q = ((Y(l) - Y(i)) * (x - X(l)) + (X(i) - X(l)) * (y - Y(l))) / D, r = 1 - p - q; const out = p < 0 || q < 0 || r < 0; if (out) { p = Math.max(0, p); q = Math.max(0, q); r = Math.max(0, r); const s = p + q + r; p /= s; q /= s; r /= s; }
      const px = p * X(i) + q * X(j) + r * X(l), py = p * Y(i) + q * Y(j) + r * Y(l), pz = p * A[i * 3 + 2] + q * A[j * 3 + 2] + r * A[l * 3 + 2], d = Math.hypot(px - x, py - y) * 4 + Math.abs(pz - z) * 0.2; if (d < best) { best = d; bt = k; bb = [p, q, r]; }
    }
    if (bt < 0) continue; v.push(n); t.push(bt); b.push(...bb); w.push(f);
  }
  const s = { v: Uint32Array.from(v), t: Uint16Array.from(t), b: Float32Array.from(b), w: Float32Array.from(w) }; seats.set(ref, s); return s;
}
/** Lays the print on a head already bent to the photo: place in the print and strength for each vertex. */
export function lay(g: THREE.BufferGeometry, rest: THREE.BufferGeometry, ref: FaceRef, face: number[]) {
  const s = seat(rest, ref), n = g.getAttribute('position').count, U = new Float32Array(n * 3);
  for (let k = 0; k < s.v.length; k++) { const i = s.v[k], j = s.t[k] * 3; let x = 0, y = 0; for (let c = 0; c < 3; c++) { x += face[tri[j + c] * 3] * s.b[k * 3 + c]; y += face[tri[j + c] * 3 + 1] * s.b[k * 3 + c]; } U[i * 3] = (x + PRINT.x) / (2 * PRINT.x); U[i * 3 + 1] = (PRINT.y - y) / (2 * PRINT.y); U[i * 3 + 2] = s.w[k]; }
  g.setAttribute('aU', new THREE.BufferAttribute(U, 3)); return g;
}
