/* Turns the sculpted body into one closed, printable solid. Pure functions: no DOM, runs in a worker and in tests. Units: millimetres, y up. */
export interface TextMask { w: number; h: number; d: Float32Array } // signed distance in mask pixels, negative inside the letters
export interface Job { positions: Float32Array; index: Uint32Array; bodyHeight: number; height: number; cells: number; text: TextMask | null; /** head to carve three times finer, in metres: above y, and once more in front of z (the face) */ fine?: { y: number; z: number } }
export interface Solid { positions: Float32Array; index: Uint32Array; report: Report }
export interface Report { watertight: boolean; openEdges: number; badEdges: number; parts: number; triangles: number; volume: number; size: [number, number, number]; thin: number; base: [number, number]; voxel: number }
export const base = (H: number) => ({ w: H * 0.40, d: H * 0.27, h: H * 0.085, r: H * 0.012 });

export function build(j: Job, tick: (f: number) => void = () => {}): Solid {
  const H = j.height, h = H / j.cells, b = base(H), sink = H * 0.006, s = (H - b.h + sink) / j.bodyHeight, n = j.positions.length / 3, P = new Float32Array(n * 3);
  let x0 = -b.w / 2, x1 = b.w / 2, z0 = -b.d / 2, z1 = b.d / 2, zf0 = 1e9, zf1 = -1e9;
  for (let i = 0; i < n; i++) if (j.positions[i * 3 + 1] < 0.03 * j.bodyHeight) { zf0 = Math.min(zf0, j.positions[i * 3 + 2]); zf1 = Math.max(zf1, j.positions[i * 3 + 2]); }
  const cz = (zf0 + zf1) / 2;
  for (let i = 0; i < n; i++) { const x = P[i * 3] = j.positions[i * 3] * s, z = P[i * 3 + 2] = (j.positions[i * 3 + 2] - cz) * s; P[i * 3 + 1] = b.h - sink + j.positions[i * 3 + 1] * s; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const pad = 3.5, ox = x0 - pad * h + h * 0.00137, oy = -pad * h + 0.00091 * h, oz = z0 - pad * h + 0.00173 * h, X = Math.ceil((x1 - x0) / h + 2 * pad) + 1, Y = Math.ceil(H / h + 2 * pad) + 1, Z = Math.ceil((z1 - z0) / h + 2 * pad) + 1;
  const far = 3 * h, F = sample(P, j.index, X, Y, Z, h, ox, oy, oz, 1.8, () => tick(0.25));
  tick(0.6);
  // 3. base (rounded box) and engraving on its front face
  const tx = j.text, tw = b.w * 0.86, th = b.h * 0.62, px = tx ? Math.max(tx.w / tw, tx.h / th) : 1, deep = Math.max(0.7, H * 0.0055);
  for (let z = 0, o = 0; z < Z; z++) { const wz = oz + z * h; for (let y = 0; y < Y; y++) { const wy = oy + y * h; for (let x = 0; x < X; x++, o++) {
    if (wy > b.h + far) continue; const wx = ox + x * h, qx = Math.abs(wx) - b.w / 2 + b.r, qy = Math.abs(wy - b.h / 2) - b.h / 2 + b.r * 0.35, qz = Math.abs(wz) - b.d / 2 + b.r, ex = Math.max(qx, 0), ez = Math.max(qz, 0), side = Math.hypot(ex, ez) + Math.min(Math.max(qx, qz), 0) - b.r, sy = qy - b.r * 0.35;
    let f = Math.max(side, sy); if (side > 0 && sy > 0) f = Math.hypot(side, sy); f = Math.max(-far, Math.min(far, f)); let v = Math.min(F[o], f);
    if (tx && wz > b.d / 2 - deep - far && wz < b.d / 2 + far) { const u = wx * px + tx.w / 2, w = (b.h / 2 - wy) * px + tx.h / 2; if (u >= 1 && w >= 1 && u < tx.w - 2 && w < tx.h - 2) { const iu = u | 0, iw = w | 0, fu = u - iu, fw = w - iw, g = iw * tx.w + iu, m = ((tx.d[g] * (1 - fu) + tx.d[g + 1] * fu) * (1 - fw) + (tx.d[g + tx.w] * (1 - fu) + tx.d[g + tx.w + 1] * fu) * fw) / px; v = Math.max(v, -Math.max(m, b.d / 2 - deep - wz)); } }
    F[o] = v;
  } } }
  clean(F, X, Y, Z, h); tick(0.8);
  const m = nets(F, X, Y, Z, h, ox, oy, oz); tick(0.85); if (j.fine) detail(m, P, j.index, h, b.h - sink + j.fine.y * s, (j.fine.z - cz) * s); tick(0.95);
  return { ...m, report: inspect(m.positions, m.index, F, X, Y, Z, h, [ox, oy, oz], [b.w, b.d]) };
}
/** Signed distance to the skin on a grid, exact near it, negative inside. */
function sample(P: Float32Array, I: Uint32Array, X: number, Y: number, Z: number, h: number, ox: number, oy: number, oz: number, band = 1.8, half = () => {}) {
  const XY = X * Y;
  // 1. winding number along z rays: overlapping parts (arm against flank) become one volume
  const hits: number[][] = new Array(XY), T = I.length / 3;
  for (let t = 0; t < T; t++) {
    const a = I[t * 3] * 3, c = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, ax = (P[a] - ox) / h, ay = (P[a + 1] - oy) / h, bx = (P[c] - ox) / h, by = (P[c + 1] - oy) / h, cx = (P[d] - ox) / h, cy = (P[d + 1] - oy) / h, ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!ar) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(X - 1, Math.floor(Math.max(ax, bx, cx))), k0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), k1 = Math.min(Y - 1, Math.floor(Math.max(ay, by, cy))), sg = ar > 0 ? 1 : -1;
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const u = ((bx - i) * (cy - k) - (cx - i) * (by - k)) * sg, v = ((cx - i) * (ay - k) - (ax - i) * (cy - k)) * sg, w = ((ax - i) * (by - k) - (bx - i) * (ay - k)) * sg; if (u < 0 || v < 0 || w < 0) continue; const q = u + v + w; if (!q) continue;
      (hits[k * X + i] ??= []).push(((P[a + 2] * u + P[c + 2] * v + P[d + 2] * w) / q - oz) / h, sg);
    }
  }
  const far = Math.max(3, band + 1) * h, F = new Float32Array(XY * Z).fill(far); // F[z*XY + y*X + x]
  for (let r = 0; r < XY; r++) { const q = hits[r]; if (!q) continue; const m = q.length / 2, o = Array.from({ length: m }, (_, i) => i).sort((p, k) => q[p * 2] - q[k * 2]); let w = 0; for (let i = 0; i < m - 1; i++) { w += q[o[i] * 2 + 1]; if (w !== 0) for (let z = Math.max(0, Math.ceil(q[o[i] * 2])); z <= Math.min(Z - 1, Math.floor(q[o[i + 1] * 2])); z++) F[z * XY + r] = -far; } }
  half();
  // 2. exact distance to the skin in a narrow band
  const R = band * h;
  for (let t = 0; t < T; t++) {
    const a = I[t * 3] * 3, c = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, lo = (k: number, o: number, m: number) => Math.max(0, Math.min(m - 1, Math.ceil((Math.min(P[a + k], P[c + k], P[d + k]) - R - o) / h))), hi = (k: number, o: number, m: number) => Math.max(0, Math.min(m - 1, Math.floor((Math.max(P[a + k], P[c + k], P[d + k]) + R - o) / h)));
    if ([X, Y, Z].some((m, k) => { const q = [ox, oy, oz][k]; return Math.max(P[a + k], P[c + k], P[d + k]) + R < q || Math.min(P[a + k], P[c + k], P[d + k]) - R > q + m * h; })) continue;
    const i0 = lo(0, ox, X), i1 = hi(0, ox, X), j0 = lo(1, oy, Y), j1 = hi(1, oy, Y), k0 = lo(2, oz, Z), k1 = hi(2, oz, Z);
    for (let z = k0; z <= k1; z++) for (let y = j0; y <= j1; y++) for (let x = i0, o = z * XY + y * X + i0; x <= i1; x++, o++) { const f = F[o], e = dist2(ox + x * h, oy + y * h, oz + z * h, P, a, c, d); if (e < f * f) { const q = Math.sqrt(e); F[o] = f < 0 ? -q : q; } }
  }
  return F;
}
function dist2(px: number, py: number, pz: number, P: Float32Array, a: number, b: number, c: number) { // Ericson, closest point on triangle
  const ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b] - ax, by = P[b + 1] - ay, bz = P[b + 2] - az, cx = P[c] - ax, cy = P[c + 1] - ay, cz = P[c + 2] - az, x = px - ax, y = py - ay, z = pz - az, d1 = bx * x + by * y + bz * z, d2 = cx * x + cy * y + cz * z;
  const D = (u: number, v: number) => { const e = x - bx * u - cx * v, f = y - by * u - cy * v, g = z - bz * u - cz * v; return e * e + f * f + g * g; };
  if (d1 <= 0 && d2 <= 0) return D(0, 0); const bb = bx * bx + by * by + bz * bz, bc = bx * cx + by * cy + bz * cz, cc = cx * cx + cy * cy + cz * cz, d3 = d1 - bb, d4 = d2 - bc; if (d3 >= 0 && d4 <= d3) return D(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return D(d1 / (d1 - d3), 0); const d5 = d1 - bc, d6 = d2 - cc; if (d6 >= 0 && d5 <= d6) return D(0, 1); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return D(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return D(1 - w, w); } const k = 1 / (va + vb + vc); return D(vb * k, vc * k);
}
/** One part, no hidden cavity, no edge shared by four faces: what slicers call a manifold. */
function clean(F: Float32Array, X: number, Y: number, Z: number, h: number) {
  const XY = X * Y, N = F.length, eps = h * 0.05, nb = [1, -1, X, -X, XY, -XY], stack = new Int32Array(N), mark = new Uint8Array(N);
  const flood = (seed: number, inside: boolean, id: number) => { let c = 0, sp = 0; stack[sp++] = seed; mark[seed] = id; while (sp) { const o = stack[--sp]; c++; for (let k = 0; k < 6; k++) { const q = o + nb[k]; if (q >= 0 && q < N && !mark[q] && (F[q] < 0) === inside) { mark[q] = id; stack[sp++] = q; } } } return c; };
  for (let pass = 0; pass < 12; pass++) {
    mark.fill(0); flood(0, false, 1); const yb = 6; let seed = -1; for (let z = Z >> 1, x = X >> 1, o = z * XY + yb * X + x; o < N; o++) if (F[o] < 0) { seed = o; break; } flood(seed, true, 2);
    let ch = 0; for (let o = 0; o < N; o++) if (!mark[o]) { F[o] = F[o] < 0 ? eps : -eps; ch++; } // floating bits removed, cavities filled
    for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
      const o = z * XY + y * X + x, n = +(F[o] < 0) + +(F[o + 1] < 0) + +(F[o + X] < 0) + +(F[o + X + 1] < 0) + +(F[o + XY] < 0) + +(F[o + XY + 1] < 0) + +(F[o + XY + X] < 0) + +(F[o + XY + X + 1] < 0); if (!n || n === 8) continue; // all air or all solid: nothing to repair
      for (const [a, b] of [[1, X], [1, XY], [X, XY]]) { const p = F[o] < 0, q = F[o + a] < 0, r = F[o + b] < 0, t = F[o + a + b] < 0; if (p === t && q === r && p !== q) { if (p) F[o + a] = -eps; else F[o] = -eps; ch++; } }
      for (const [a, b] of [[0, 1 + X + XY], [1, X + XY], [X, 1 + XY], [XY, 1 + X]]) if (F[o + a] < 0 && F[o + b] < 0) { let c = 0; for (const e of [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1]) if (F[o + e] < 0) c++; if (c === 2) { F[o + (a & 1 ? a - 1 : a + 1)] = -eps; ch++; } }
      for (const [a, b] of [[0, 1 + X + XY], [1, X + XY], [X, 1 + XY], [XY, 1 + X]]) if (F[o + a] >= 0 && F[o + b] >= 0) { let c = 0; for (const e of [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1]) if (F[o + e] >= 0) c++; if (c === 2) { F[o + a] = -eps; ch++; } }
    }
    if (!ch) return;
  }
}
function nets(F: Float32Array, X: number, Y: number, Z: number, h: number, ox: number, oy: number, oz: number) {
  const XY = X * Y, id = new Int32Array(F.length).fill(-1), V: number[] = [], I: number[] = [], C = [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    const o = z * XY + y * X + x; let m = 0; for (let k = 0; k < 8; k++) if (F[o + C[k]] < 0) m |= 1 << k; if (!m || m === 255) continue; let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const p = F[o + C[a]], t = Math.max(0.02, Math.min(0.98, p / (p - F[o + C[b]]))); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    id[o] = V.length / 3; V.push(ox + (x + sx / c) * h, oy + (y + sy / c) * h, oz + (z + sz / c) * h);
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean) => { const D = (p: number, q: number) => (V[p * 3] - V[q * 3]) ** 2 + (V[p * 3 + 1] - V[q * 3 + 1]) ** 2 + (V[p * 3 + 2] - V[q * 3 + 2]) ** 2; if (f) [b, d] = [d, b]; if (D(a, c) <= D(b, d)) I.push(a, b, c, a, c, d); else I.push(b, c, d, b, d, a); };
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const o = z * XY + y * X + x, i = F[o] < 0;
    if (i !== F[o + 1] < 0) quad(id[o - X - XY], id[o - XY], id[o], id[o - X], !i); if (i !== F[o + X] < 0) quad(id[o - 1 - XY], id[o - 1], id[o], id[o - XY], !i); if (i !== F[o + XY] < 0) quad(id[o - 1 - X], id[o - X], id[o], id[o - 1], !i); }
  return { positions: new Float32Array(V), index: new Uint32Array(I) };
}
/** A head is 2 cm tall on a 15 cm statue: split its triangles, then lay the new points on a distance grid three times finer. Only points are added on existing edges, so a closed solid stays closed. */
function detail(m: { positions: Float32Array; index: Uint32Array }, P: Float32Array, I: Uint32Array, h: number, y0: number, z0: number) {
  const lo = [1e9, y0 - 3 * h, 1e9], hi = [-1e9, -1e9, -1e9], V = m.positions; let count = 0; for (let i = 0; i < V.length; i += 3) if (V[i + 1] > y0) { count++; for (let k = 0; k < 3; k++) { if (k !== 1) lo[k] = Math.min(lo[k], V[i + k]); hi[k] = Math.max(hi[k], V[i + k]); } } if (!count) return;
  const g = Math.max(h / 3, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 230), pad = 5 * g, o = [lo[0] - pad + g * 0.0013, lo[1] - pad + g * 0.0009, lo[2] - pad + g * 0.0017], [X, Y, Z] = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k] + 2 * pad) / g) + 1), G = sample(P, I, X, Y, Z, g, o[0], o[1], o[2], 2.6), XY = X * Y;
  for (const d of [1, X, XY]) { const T = G.slice(); for (let q = d; q < G.length - d; q++) if (Math.abs(T[q]) < 2.6 * g) G[q] = T[q] / 2 + (T[q - d] + T[q + d]) / 4; } // slits finer than the grid would tear the skin
  const at = (x: number, y: number, z: number) => { const a = (x - o[0]) / g, b = (y - o[1]) / g, c = (z - o[2]) / g, i = Math.max(0, Math.min(X - 2, Math.floor(a))), j = Math.max(0, Math.min(Y - 2, Math.floor(b))), k = Math.max(0, Math.min(Z - 2, Math.floor(c))), u = a - i, v = b - j, w = c - k, q = k * XY + j * X + i, L = (p: number) => (G[p] * (1 - u) + G[p + 1] * u) * (1 - v) + (G[p + X] * (1 - u) + G[p + X + 1] * u) * v; return L(q) * (1 - w) + L(q + XY) * w; };
  let pos = Array.from(V), idx = Array.from(m.index); const wide = 0.52 * (hi[0] - lo[0]);
  const lay = (from: number, y: number) => { for (let i = 0; i < pos.length; i += 3) { if (pos[i + 1] <= y) continue; const w = Math.min(1, (pos[i + 1] - y) / (3 * h)); for (let n = 0; n < from; n++) { const [x, b, z] = [pos[i], pos[i + 1], pos[i + 2]], f = at(x, b, z), e = g * 0.5, gx = at(x + e, b, z) - at(x - e, b, z), gy = at(x, b + e, z) - at(x, b - e, z), gz = at(x, b, z + e) - at(x, b, z - e), l = Math.hypot(gx, gy, gz); if (l < 0.25 * g) break; const d = Math.max(-0.5 * h, Math.min(0.5 * h, f)) * w * 0.9 / l; pos[i] -= gx * d; pos[i + 1] -= gy * d; pos[i + 2] -= gz * d; if (Math.abs(f) < 0.02 * g) break; } } };
  /** evens out the points before laying them again: folds at the edge of an eyelid open up */
  const relax = (y: number, times: number) => { for (let r = 0; r < times; r++) { const n = pos.length / 3, S = new Float32Array(n * 3), c = new Uint16Array(n); for (let t = 0; t < idx.length; t += 3) if (pos[idx[t] * 3 + 1] > y - h) for (let k = 0; k < 3; k++) { const a = idx[t + k] * 3, b = idx[t + (k + 1) % 3] * 3; S[a] += pos[b]; S[a + 1] += pos[b + 1]; S[a + 2] += pos[b + 2]; c[a / 3]++; } for (let i = 0; i < n; i++) if (c[i] && pos[i * 3 + 1] > y) { const w = 0.6 * Math.min(1, (pos[i * 3 + 1] - y) / (3 * h)); for (let k = 0; k < 3; k++) pos[i * 3 + k] += (S[i * 3 + k] / c[i] - pos[i * 3 + k]) * w; } } };
  const split = (on: (i: number) => boolean) => { const mid = new Map<number, number>(), n = pos.length / 3, out: number[] = [], cut = (a: number, b: number) => { if (!on(a) || !on(b)) return -1; const k = a < b ? a * n + b : b * n + a; let v = mid.get(k); if (v === undefined) { v = pos.length / 3; pos.push((pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2); mid.set(k, v); } return v; };
    for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], ab = cut(a, b), bc = cut(b, c), ca = cut(c, a); if (ab >= 0 && bc >= 0 && ca >= 0) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); else if (ab >= 0) out.push(a, ab, c, ab, b, c); else if (bc >= 0) out.push(b, bc, a, bc, c, a); else if (ca >= 0) out.push(c, ca, b, ca, a, b); else out.push(a, b, c); } idx = out; };
  lay(3, y0); split(i => pos[i * 3 + 1] > y0); relax(y0, 2); lay(3, y0); split(i => pos[i * 3 + 1] > y0 + h && pos[i * 3 + 2] > z0 && Math.abs(pos[i * 3]) < wide); relax(y0, 3); lay(3, y0); relax(y0, 1); lay(3, y0); m.positions = Float32Array.from(pos); m.index = Uint32Array.from(idx);
}
export function inspect(P: Float32Array, I: Uint32Array, F: Float32Array, X: number, Y: number, Z: number, h: number, o: number[], b: [number, number]): Report {
  const n = P.length / 3, E = new Map<number, number>(); let vol = 0, open = 0, bad = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], par = new Int32Array(n).map((_, i) => i), find = (a: number) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) { const a = I[t], c = I[t + 1], d = I[t + 2]; for (const [p, q] of [[a, c], [c, d], [d, a]]) { const k = p < q ? p * n + q : q * n + p; E.set(k, (E.get(k) ?? 0) + (p < q ? 1 : 1000)); par[find(p)] = find(q); }
    const e = (v: number, k: number) => P[v * 3 + k], ux = e(c, 0) - e(a, 0), uy = e(c, 1) - e(a, 1), uz = e(c, 2) - e(a, 2), vx = e(d, 0) - e(a, 0), vy = e(d, 1) - e(a, 1), vz = e(d, 2) - e(a, 2), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; vol += (e(a, 0) * nx + e(a, 1) * ny + e(a, 2) * nz) / 6; for (const v of [a, c, d]) { N[v * 3] += nx; N[v * 3 + 1] += ny; N[v * 3 + 2] += nz; } }
  for (const c of E.values()) { if (c === 1 || c === 1000) open++; else if (c !== 1001) bad++; } const parts = new Set<number>(); for (let i = 0; i < n; i++) { parts.add(find(i)); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); } }
  // wall thickness: walk inwards from the skin until we leave the solid; 1st percentile, engraving edges excluded
  const th: number[] = [], XY = X * Y; for (let i = 0; i < n; i += 7) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; let k = 1; for (; k < 60; k++) { const q = [0, 1, 2].map(a => Math.round((P[i * 3 + a] - (N[i * 3 + a] / l) * k * h * 0.5 - o[a]) / h)); if (F[q[2] * XY + q[1] * X + q[0]] >= 0) break; } if (k > 2) th.push(k * h * 0.5); } th.sort((a, c) => a - c);
  return { watertight: !open && !bad && vol > 0, openEdges: open, badEdges: bad, parts: parts.size, triangles: I.length / 3, volume: vol / 1000, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], thin: th[Math.floor(th.length * 0.01)] ?? 0, base: b, voxel: h };
}
/** exact Euclidean distance transform (Felzenszwalb) of a letter mask */
export function textSdf(alpha: Uint8ClampedArray, w: number, h: number): TextMask {
  const run = (inv: boolean) => { const f = new Float64Array(w * h); for (let i = 0; i < f.length; i++) f[i] = (alpha[i * 4 + 3] > 127) !== inv ? 0 : 1e12; const line = (n: number, at: (i: number) => number) => { const g = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); for (let i = 0; i < n; i++) g[i] = f[at(i)]; let k = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; f[at(q)] = (q - v[k]) ** 2 + g[v[k]]; } }; for (let x = 0; x < w; x++) line(h, i => i * w + x); for (let y = 0; y < h; y++) line(w, i => y * w + i); return f; };
  const out = run(false), inn = run(true), d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = Math.min(1e4, Math.sqrt(out[i])) - Math.min(1e4, Math.sqrt(inn[i])); return { w, h, d };
}
/** binary STL, z up, licence in the 80 byte header */
export function stl(P: Float32Array, I: Uint32Array) {
  const n = I.length / 3, b = new ArrayBuffer(84 + n * 50), v = new DataView(b), head = 'Fonte statue. CC BY-SA 4.0. MakeHuman, Z-Anatomy, BodyParts3D. mm'; for (let i = 0; i < head.length; i++) v.setUint8(i, head.charCodeAt(i)); v.setUint32(80, n, true);
  for (let t = 0, o = 84; t < n; t++, o += 50) { const p = [0, 1, 2].map(k => { const i = I[t * 3 + k] * 3; return [P[i], -P[i + 2], P[i + 1]]; }), u = [0, 1, 2].map(k => p[1][k] - p[0][k]), w = [0, 1, 2].map(k => p[2][k] - p[0][k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; for (let k = 0; k < 3; k++) v.setFloat32(o + k * 4, m[k] / l, true); for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) v.setFloat32(o + 12 + a * 12 + k * 4, p[a][k], true); }
  return b;
}
/** store-only zip, enough to keep the licence next to the model */
export function zip(files: { name: string; data: Uint8Array }[]) {
  const tb = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i; }), crc = (d: Uint8Array) => { let c = -1; for (let i = 0; i < d.length; i++) c = tb[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }, out: Uint8Array[] = [], cd: Uint8Array[] = []; let off = 0;
  for (const f of files) { const nm = new TextEncoder().encode(f.name), c = crc(f.data), mk = (sig: number, n: number, dir: boolean) => { const b = new Uint8Array(n + nm.length), v = new DataView(b.buffer); let o = 0; const w = (x: number, s: 2 | 4) => { if (s === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); o += s; }; w(sig, 4); if (dir) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x5c21, 2); w(c, 4); w(f.data.length, 4); w(f.data.length, 4); w(nm.length, 2); w(0, 2); if (dir) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(off, 4); } b.set(nm, n); return b; }; const l = mk(0x04034b50, 30, false); cd.push(mk(0x02014b50, 46, true)); out.push(l, f.data); off += l.length + f.data.length; }
  const cs = cd.reduce((a, b) => a + b.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, cs, true); v.setUint32(16, off, true); return new Blob([...out, ...cd, e] as BlobPart[], { type: 'application/zip' });
}
