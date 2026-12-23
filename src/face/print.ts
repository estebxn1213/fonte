import * as THREE from 'three'; import type { FaceRef } from './fit'; import { FULL, OVAL, PRINT } from './frame'; import tri from './tri.json';
export interface Print { texture: THREE.Texture; at(u: number, v: number): number }
let last: { s: string; job: Promise<Print> } | null = null;
export function print(s: string) { if (last?.s !== s) last = { s, job: open(s) }; return last.job; }
async function open(s: string): Promise<Print> {
  const im = new Image(); im.src = s; await im.decode(); const { w, h } = PRINT, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, one = new Uint8Array(w * h); for (let i = 0; i < one.length; i++) one[i] = d[i * 4];
  const texture = new THREE.DataTexture(one, w, h, THREE.RedFormat); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.unpackAlignment = 1; texture.needsUpdate = true;
  const p = (x: number, y: number) => one[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  return { texture, at(u, v) { const x = u * w - 0.5, y = v * h - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; return ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b) / 255 * FULL; } };
}
interface Seat { v: Uint32Array; t: Uint16Array; b: Float32Array; w: Float32Array }
const seats = new WeakMap<FaceRef, Seat>();
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** For each vertex of the front of the head: the triangle of face points it sits on, and how strongly it takes the print. Same for every photo. */
function seat(g: THREE.BufferGeometry, ref: FaceRef): Seat {
  const old = seats.get(ref); if (old) return old; const P = g.getAttribute('position'), N = g.getAttribute('normal'), A = ref.at, v: number[] = [], t: number[] = [], b: number[] = [], w: number[] = [], X = (i: number) => A[i * 3], Y = (i: number) => A[i * 3 + 1], T = tri.length / 3, box = new Float32Array(T * 4), BROW = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300].sort((a, c) => X(a) - X(c)), brow = (x: number) => { let i = 0; while (i < BROW.length - 2 && X(BROW[i + 1]) < x) i++; const a = BROW[i], c = BROW[i + 1], f = Math.min(1, Math.max(0, (x - X(a)) / (X(c) - X(a) || 1))); return Y(a) + (Y(c) - Y(a)) * f - 0.6 * Math.max(0, Math.abs(x) - Math.abs(X(x < 0 ? BROW[0] : BROW[9]))); }; let y0 = 1e9, y1 = -1e9, x1 = 0; for (const i of OVAL) { y0 = Math.min(y0, Y(i)); y1 = Math.max(y1, Y(i)); x1 = Math.max(x1, Math.abs(X(i))); }
  for (let k = 0; k < T; k++) { const [i, j, l] = [tri[k * 3], tri[k * 3 + 1], tri[k * 3 + 2]]; box.set([Math.min(X(i), X(j), X(l)), Math.max(X(i), X(j), X(l)), Math.min(Y(i), Y(j), Y(l)), Math.max(Y(i), Y(j), Y(l))], k * 4); }
  for (let n = 0; n < P.count; n++) {
    const x = P.getX(n), y = P.getY(n), z = P.getZ(n); if (y < y0 || y > y1 || Math.abs(x) > x1 || z < -0.05) continue; let edge = 1e9; for (let i = 0; i < OVAL.length; i++) { const a = OVAL[i], c = OVAL[(i + 1) % OVAL.length], dx = X(c) - X(a), dy = Y(c) - Y(a), s = Math.min(1, Math.max(0, ((x - X(a)) * dx + (y - Y(a)) * dy) / (dx * dx + dy * dy || 1))); edge = Math.min(edge, Math.hypot(x - X(a) - s * dx, y - Y(a) - s * dy)); }
    const f = step(0.004, 0.02, edge) * step(0.1, 0.45, N.getZ(n)) * (1 - step(0.0015, 0.0085, y - brow(x))); if (!f && y > brow(x) + 0.02) continue;
    let best = 1e9, bt = -1, bb = [0, 0, 0]; for (let k = 0; k < T; k++) {
      if (x < box[k * 4] - 0.003 || x > box[k * 4 + 1] + 0.003 || y < box[k * 4 + 2] - 0.003 || y > box[k * 4 + 3] + 0.003) continue; const i = tri[k * 3], j = tri[k * 3 + 1], l = tri[k * 3 + 2], D = (Y(j) - Y(l)) * (X(i) - X(l)) + (X(l) - X(j)) * (Y(i) - Y(l)); if (Math.abs(D) < 1e-10) continue;
      let p = ((Y(j) - Y(l)) * (x - X(l)) + (X(l) - X(j)) * (y - Y(l))) / D, q = ((Y(l) - Y(i)) * (x - X(l)) + (X(i) - X(l)) * (y - Y(l))) / D, r = 1 - p - q; const out = p < 0 || q < 0 || r < 0; if (out) { p = Math.max(0, p); q = Math.max(0, q); r = Math.max(0, r); const s = p + q + r; p /= s; q /= s; r /= s; }
      const px = p * X(i) + q * X(j) + r * X(l), py = p * Y(i) + q * Y(j) + r * Y(l), pz = p * A[i * 3 + 2] + q * A[j * 3 + 2] + r * A[l * 3 + 2], d = Math.hypot(px - x, py - y) * 4 + Math.abs(pz - z) * 0.2; if (d < best) { best = d; bt = k; bb = [p, q, r]; }
    }
    if (bt < 0) continue; v.push(n); t.push(bt); b.push(...bb); w.push(f);
  }
  const s = { v: Uint32Array.from(v), t: Uint16Array.from(t), b: Float32Array.from(b), w: Float32Array.from(w) }; seats.set(ref, s); return s;
}
/** Lays the print on a head already bent to the photo: place in the print and strength for each vertex, and the dark lines cut in by `depth` metres. */
export function engrave(g: THREE.BufferGeometry, rest: THREE.BufferGeometry, ref: FaceRef, face: number[], pr: Print, depth: number) {
  const s = seat(rest, ref), P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal').array as Float32Array, n = P.length / 3, U = new Float32Array(n * 3), cut = new Float32Array(n), mark = new Uint8Array(n);
  const wide = depth > 0.001 ? 3 : 1.4, du = wide / PRINT.w, dv = wide / PRINT.h, soft = (u: number, v: number) => (pr.at(u, v) * 2 + pr.at(u + du, v) + pr.at(u - du, v) + pr.at(u, v + dv) + pr.at(u, v - dv)) / 6; // one pixel of noise must not become a hole
  for (let k = 0; k < s.v.length; k++) { const i = s.v[k], j = s.t[k] * 3; let x = 0, y = 0; for (let c = 0; c < 3; c++) { x += face[tri[j + c] * 3] * s.b[k * 3 + c]; y += face[tri[j + c] * 3 + 1] * s.b[k * 3 + c]; } const u = (x + PRINT.x) / (2 * PRINT.x), v = (PRINT.y - y) / (2 * PRINT.y); U[i * 3] = u; U[i * 3 + 1] = v; U[i * 3 + 2] = s.w[k]; cut[i] = -depth * s.w[k] * Math.min(1, Math.max(0, (0.92 - soft(u, v)) / 0.5)); mark[i] = 1; }
  if (depth) { const I = g.getIndex()!.array, face3: number[] = []; for (let i = 0; i < I.length; i += 3) if (mark[I[i]] || mark[I[i + 1]] || mark[I[i + 2]]) face3.push(I[i], I[i + 1], I[i + 2]);
    const flat = () => { const o = new Map<number, number[]>(); for (let i = 0; i < face3.length; i += 3) { const [a, b, c] = [face3[i] * 3, face3[i + 1] * 3, face3[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { const e = o.get(q); if (e) { e[0] += x; e[1] += y; e[2] += z; } else o.set(q, [x, y, z]); } } for (const e of o.values()) { const l = Math.hypot(e[0], e[1], e[2]) || 1; e[0] /= l; e[1] /= l; e[2] /= l; } return o; }, before = flat();
    for (let i = 0; i < n; i++) if (cut[i]) for (let k = 0; k < 3; k++) P[i * 3 + k] += N[i * 3 + k] * cut[i];
    const after = flat(); for (const [q, a] of after) { const b = before.get(q)!, x = N[q] + a[0] - b[0], y = N[q + 1] + a[1] - b[1], z = N[q + 2] + a[2] - b[2], l = Math.hypot(x, y, z) || 1; N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l; }
  }
  g.setAttribute('aU', new THREE.BufferAttribute(U, 3)); return g;
}
