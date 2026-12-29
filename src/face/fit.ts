import * as THREE from 'three'; import { OVAL } from './frame'; import { ahead, AT, spread } from './side';
/** Reference of one of our heads. seen: what the detector finds on a picture of it; at: where those points sit on the mesh. Metres, 468 x 3. */
export interface FaceRef { seen: number[]; at: number[] }
export interface Field { c: Float64Array; w: Float64Array; n: number }
const N = 468, REACH = 0.075, SOFT = 0.015, LIMIT = 0.022, DEPTH = 0.85;
/** the smooth field rounds off what is asked at the edge of the face: the jaw is pushed further, to land where the photo has it */
const GAIN = 1.4, RIM = new Set<number>(OVAL);
/** Best rotation, scale and shift of `p` onto `q` (Horn, quaternion by power iteration): removes pose, distance and size of the photo. */
export function align(p: ArrayLike<number>, q: ArrayLike<number>) {
  const n = p.length / 3, a = [0, 0, 0], b = [0, 0, 0]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { a[k] += p[i * 3 + k] / n; b[k] += q[i * 3 + k] / n; }
  const S = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let sp = 0; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const u = p[i * 3 + j] - a[j]; sp += u * u; for (let k = 0; k < 3; k++) S[j * 3 + k] += u * (q[i * 3 + k] - b[k]); }
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = S, M = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]], shift = M.reduce((m, r) => Math.max(m, r.reduce((s, v) => s + Math.abs(v), 0)), 0);
  let e = [1, 0.01, 0.02, 0.03]; for (let it = 0; it < 400; it++) { const v = M.map((r, i) => r[0] * e[0] + r[1] * e[1] + r[2] * e[2] + r[3] * e[3] + shift * e[i]), l = Math.hypot(...v) || 1; e = v.map(x => x / l); }
  const [w, x, y, z] = e, R = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
  let num = 0; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) num += R[k * 3 + j] * S[j * 3 + k]; const s = num / sp, out = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = b[k] + s * (R[k * 3] * (p[i * 3] - a[0]) + R[k * 3 + 1] * (p[i * 3 + 1] - a[1]) + R[k * 3 + 2] * (p[i * 3 + 2] - a[2])); return out;
}
/** Symmetric system by Cholesky, answer written over D (m columns). Only the lower half of A is read. */
export function solve(A: Float64Array, N: number, D: Float64Array, m: number) {
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) { let s = A[i * N + j]; for (let k = 0; k < j; k++) s -= A[i * N + k] * A[j * N + k]; A[i * N + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / A[j * N + j]; }
  for (let k = 0; k < m; k++) { for (let i = 0; i < N; i++) { let s = D[i * m + k]; for (let j = 0; j < i; j++) s -= A[i * N + j] * D[j * m + k]; D[i * m + k] = s / A[i * N + i]; } for (let i = N - 1; i >= 0; i--) { let s = D[i * m + k]; for (let j = i + 1; j < N; j++) s -= A[j * N + i] * D[j * m + k]; D[i * m + k] = s / A[i * N + i]; } }
}
const phi = (r: number) => { const t = 1 - r / REACH; return t <= 0 ? 0 : t ** 4 * (4 * r / REACH + 1); };
const UPPER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 76, 184, 74, 73, 72, 11, 302, 303, 304, 408, 306, 62, 183, 42, 41, 38, 12, 268, 271, 272, 407, 292, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308], LOWER = [146, 91, 181, 84, 17, 314, 405, 321, 375, 77, 90, 180, 85, 16, 315, 404, 320, 307, 96, 89, 179, 86, 15, 316, 403, 319, 325, 95, 88, 178, 87, 14, 317, 402, 318, 324];
/** A smile that shows the teeth would tear the closed mouth of the sculpture: keep its place, width and lip thickness, drop the opening. */
export function closeMouth(u: Float64Array, r: ArrayLike<number>) {
  const d = (p: ArrayLike<number>, i: number, j: number) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1]), wide = d(u, 61, 291), t = Math.min(1, Math.max(0, (d(u, 13, 14) / wide - 0.03) / 0.07)), k = t * t * (3 - 2 * t); if (!k) return u; const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mid = (p: ArrayLike<number>) => [(p[61 * 3] + p[291 * 3]) / 2, (p[13 * 3 + 1] + p[14 * 3 + 1]) / 2, (p[13 * 3 + 2] + p[14 * 3 + 2]) / 2], a = mid(u), b = mid(r), sx = lim(wide / d(r, 61, 291), 0.88, 1.1);
  for (const [L, s] of [[UPPER, lim(d(u, 0, 13) / d(r, 0, 13), 0.7, 1.4)], [LOWER, lim(d(u, 17, 14) / d(r, 17, 14), 0.7, 1.4)]] as [number[], number][]) for (const i of L) for (let c = 0; c < 3; c++) { const v = a[c] + (r[i * 3 + c] - b[c]) * (c === 0 ? sx : c === 1 ? s : 1); u[i * 3 + c] += (v - u[i * 3 + c]) * k; } return u;
}
/** Smooth displacement of space that carries our face onto the photographed one. It fades out before the ears and the back of the skull. `side`: the outline measured on a second picture, which decides alone how far the middle of the face comes forward. */
export function field(ref: FaceRef, face: ArrayLike<number>, side: ArrayLike<number> | null = null): Field {
  const u = closeMouth(align(Array.from(face, v => v / 10000), ref.seen), ref.seen), c = Float64Array.from(ref.at), d = new Float64Array(N * 3);
  for (let i = 0; i < N; i++) { const far = Math.min(1, Math.max(0, (Math.abs(c[i * 3]) - 0.042) / 0.018)), edge = 1 - 0.85 * far, v = [0, 1, 2].map(k => (u[i * 3 + k] - ref.seen[i * 3 + k]) * (k === 2 ? DEPTH * edge : RIM.has(i) ? GAIN : 1)), l = Math.hypot(...v), m = l > 0 ? LIMIT * Math.tanh(l / LIMIT) / l : 0; for (let k = 0; k < 3; k++) d[i * 3 + k] = v[k] * m; }
  const near = (i: number, j: number) => phi(Math.hypot(c[i * 3] - c[j * 3], c[i * 3 + 1] - c[j * 3 + 1], c[i * 3 + 2] - c[j * 3 + 2])), go = () => { const A = new Float64Array(N * N), w = d.slice(); for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) A[i * N + j] = near(i, j) + (i === j ? SOFT : 0); solve(A, N, w, 3); return w; };
  if (!side) return { c, w: go(), n: N };
  const want = ahead(side, c, AT.map(i => c[i * 3 + 1] + d[i * 3 + 1])), ask = want.slice(), flat = d.slice(); let w = d;
  // the smooth field rounds off a narrow nose: ask for more until the six places are where they were measured
  for (let it = 0; it < 4; it++) { const f = spread(ask, c); for (let i = 0; i < N; i++) { const [v, k] = f(c[i * 3], c[i * 3 + 1]); d[i * 3 + 2] = flat[i * 3 + 2] * (1 - k) + v * k; } w = go(); AT.forEach((i, k) => { let z = 0; for (let j = 0; j < N; j++) z += w[j * 3 + 2] * near(i, j); ask[k] = Math.max(-0.02, Math.min(0.02, ask[k] + want[k] - z)); }); }
  return { c, w, n: N };
}
/** Same mesh with its vertices carried by the field; normals follow exactly, through the Jacobian. */
export function bend(g: THREE.BufferGeometry, F: Field) {
  const P = g.getAttribute('position'), Q = g.getAttribute('normal'), n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), { c, w } = F, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < F.n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], c[i] - REACH); hi[i % 3] = Math.max(hi[i % 3], c[i] + REACH); }
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Q.getX(i), b = Q.getY(i), e = Q.getZ(i); let X = x, Y = y, Z = z, A = a, B = b, E = e;
    if (x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2]) {
      let j0 = 1, j1 = 0, j2 = 0, j3 = 0, j4 = 1, j5 = 0, j6 = 0, j7 = 0, j8 = 1;
      for (let k = 0; k < c.length; k += 3) { const dx = x - c[k], dy = y - c[k + 1], dz = z - c[k + 2], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= REACH * REACH) continue; const r = Math.sqrt(r2) / REACH, t = 1 - r, t3 = t * t * t, f = t3 * t * (4 * r + 1), h = -20 * t3 / (REACH * REACH), u = w[k], v = w[k + 1], m = w[k + 2]; X += u * f; Y += v * f; Z += m * f; j0 += u * h * dx; j1 += u * h * dy; j2 += u * h * dz; j3 += v * h * dx; j4 += v * h * dy; j5 += v * h * dz; j6 += m * h * dx; j7 += m * h * dy; j8 += m * h * dz; }
      A = (j4 * j8 - j5 * j7) * a + (j5 * j6 - j3 * j8) * b + (j3 * j7 - j4 * j6) * e; B = (j2 * j7 - j1 * j8) * a + (j0 * j8 - j2 * j6) * b + (j1 * j6 - j0 * j7) * e; E = (j1 * j5 - j2 * j4) * a + (j2 * j3 - j0 * j5) * b + (j0 * j4 - j1 * j3) * e; const l = Math.hypot(A, B, E) || 1; A /= l; B /= l; E /= l;
    }
    p[i * 3] = X; p[i * 3 + 1] = Y; p[i * 3 + 2] = Z; q[i * 3] = A; q[i * 3 + 1] = B; q[i * 3 + 2] = E;
  }
  const o = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) o.setAttribute(k, v); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setIndex(g.getIndex()); o.boundingSphere = g.boundingSphere!.clone(); o.boundingSphere.radius += LIMIT; return o;
}
