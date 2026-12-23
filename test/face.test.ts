import fs from 'node:fs'; import { expect, it } from 'vitest'; import ref from '../src/face/ref.json'; import { bend, field } from '../src/face/fit'; import { parse, type Sex } from '../src/three/body'; import { other } from './head';
const R = ref as unknown as Record<Sex, { seen: number[]; at: number[] }>, body = async (s: Sex) => { const b = fs.readFileSync(`public/models/${s}.glb`); return parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
const moved = (a: ArrayLike<number>, b: ArrayLike<number>) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m * 1000; };
for (const s of ['male', 'female'] as Sex[]) it(`${s}: its own face changes nothing, another face stays a face`, async () => {
  const d = await body(s), g = d.geometry, P = g.getAttribute('position').array, I = g.getIndex()!.array, own = bend(g, field(R[s], R[s].seen.map(v => Math.round(v * 10000)))).getAttribute('position').array; expect(moved(P, own)).toBeLessThan(0.3);
  const Q = bend(g, field(R[s], other(s))).getAttribute('position').array, m = moved(P, Q); expect(m).toBeGreaterThan(1); expect(m).toBeLessThan(20);
  // nothing below the neck moves, and no triangle turns inside out
  let low = 0, flip = 0; /* mm2: a few zero-area triangles of the scan do turn, unseen */ for (let i = 0; i < P.length; i += 3) if (P[i + 1] < d.height - 0.33) low = Math.max(low, Math.abs(P[i] - Q[i]) + Math.abs(P[i + 1] - Q[i + 1]) + Math.abs(P[i + 2] - Q[i + 2])); expect(low * 1000).toBeLessThan(0.05);
  const n = (A: ArrayLike<number>, t: number) => { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(k => A[b + k] - A[a + k]), v = [0, 1, 2].map(k => A[c + k] - A[a + k]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  for (let t = 0; t < I.length; t += 3) { if (P[I[t] * 3 + 1] < d.height - 0.33) continue; const a = n(P, t), b = n(Q, t); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0) flip += Math.hypot(...a) / 2 * 1e6; } expect(flip).toBeLessThan(0.5);
});
