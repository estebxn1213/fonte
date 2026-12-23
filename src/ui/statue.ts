import * as THREE from 'three'; import { loadBody, sculpted, type Sex } from '../three/body'; import { dressed, type Head, type Piece } from '../three/head'; import { base, stl, textSdf, zip, type Solid } from '../statue/sdf';
/** Below 90 mm the thinnest areas drop under 1.2 mm; above 400 mm hobby printers cannot follow. */
export const MIN_H = 90, MAX_H = 400;
export async function textMask(s: string, H: number) {
  const b = base(H), w = 1280, h = Math.round(w * (b.h * 0.62) / (b.w * 0.86)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; await document.fonts.load("700 100px 'Barlow Condensed'");
  x.textAlign = 'center'; x.font = "700 100px 'Barlow Condensed'"; x.letterSpacing = '3px'; const m = x.measureText(s), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, k = Math.min((w * 0.95) / m.width, (h * 0.94) / (up + dn)); x.font = `700 ${100 * k}px 'Barlow Condensed'`; x.letterSpacing = `${3 * k}px`; x.fillText(s, w / 2, h / 2 + ((up - dn) * k) / 2); /* accents and tails included */ return textSdf(x.getImageData(0, 0, w, h).data, w, h);
}
/** Brows, eyes and lips of a photo are cut a little deeper on a print than on screen, never more than 2 mm on the real head. */
export const engraving = (s: number) => Math.min(2, Math.max(0.7, 0.16 / s)) / 1000;
/** The head is carved finely enough to show the flat triangles of the model: long edges above `y` get a middle point on the curve given by the normals. */
export function round(g: { positions: Float32Array; index: Uint32Array }, N: { getX(i: number): number; getY(i: number): number; getZ(i: number): number }, y: number, long = 0.0024) {
  let P = Array.from(g.positions), M: number[] = [], I = Array.from(g.index); for (let i = 0; i < P.length / 3; i++) M.push(N.getX(i), N.getY(i), N.getZ(i));
  for (let pass = 0; pass < 2; pass++) {
    const n = P.length / 3, mid = new Map<number, number>(), out: number[] = [], cut = (a: number, b: number) => {
      if (P[a * 3 + 1] < y || P[b * 3 + 1] < y) return -1; const k = a < b ? a * n + b : b * n + a, old = mid.get(k); if (old !== undefined) return old; const e = [0, 1, 2].map(c => P[b * 3 + c] - P[a * 3 + c]); if (Math.hypot(...e) < long) { mid.set(k, -1); return -1; }
      const da = e[0] * M[a * 3] + e[1] * M[a * 3 + 1] + e[2] * M[a * 3 + 2], db = e[0] * M[b * 3] + e[1] * M[b * 3 + 1] + e[2] * M[b * 3 + 2], v = P.length / 3, m = [0, 1, 2].map(c => M[a * 3 + c] + M[b * 3 + c]), l = Math.hypot(...m) || 1, soft = M[a * 3] * M[b * 3] + M[a * 3 + 1] * M[b * 3 + 1] + M[a * 3 + 2] * M[b * 3 + 2] > 0.7 ? 1 : 0;
      for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 + soft * (db * M[b * 3 + c] - da * M[a * 3 + c]) / 8); M.push(m[c] / l); } mid.set(k, v); return v; };
    for (let t = 0; t < I.length; t += 3) { let [a, b, c] = [I[t], I[t + 1], I[t + 2]], [x, z, w] = [cut(a, b), cut(b, c), cut(c, a)]; const k = +(x >= 0) + +(z >= 0) + +(w >= 0);
      if (k === 3) { out.push(a, x, w, x, b, z, w, z, c, x, z, w); continue; } if (!k) { out.push(a, b, c); continue; }
      while (k === 1 ? x < 0 : w >= 0) [a, b, c, x, z, w] = [b, c, a, z, w, x]; if (k === 1) out.push(a, x, c, x, b, c); else out.push(x, b, z, a, x, z, a, z, c); } I = out;
  }
  return { positions: Float32Array.from(P), index: Uint32Array.from(I) };
}
let worker: Worker | null = null, seq = 0;
/** Strands and tips are thinner than a nozzle at statue size: hair grows a little along its normals. Glasses: see `propped`. `s`: print millimetres per real millimetre. `skin`: the body they sit on; what is hidden under it must not grow through the face. */
export function sturdy(pieces: Piece[], s: number, skin?: THREE.BufferGeometry): Piece[] {
  const k = Math.min(5, Math.max(0, (1.5 / s - 12) / 2)) / 1000, deep = skin && pieces.length ? buried(skin) : null; if (!k && !deep) return pieces;
  return pieces.map(p => { if (p.name.endsWith('-solid')) return propped(p, s); const g = p.geometry.clone(), P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal').array; const q = [0, 0, 0]; for (let i = 0; i < P.length; i += 3) { const u = deep ? deep(P[i], P[i + 1], P[i + 2], q) : 1; for (let c = 0; c < 3; c++) P[i + c] += N[i + c] * k * u - q[c] * (1 - u); } return { name: p.name, geometry: g }; });
}
/** Printed glasses are rods 8.2 mm thick on the real head, 0.65 mm on a 15 cm statue: too thin to stand alone. The arms grow to 1 mm on the print, the frame to 0.8 mm,
 *  and the back of the lenses is pulled 26 mm into the face, narrower towards the eye, so that the frame rests on something and still looks thin. */
function propped(p: Piece, s: number): Piece {
  const g = p.geometry.clone(), P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal').array, grow = (mm: number, most: number) => Math.min(most, Math.max(0, (mm / s - 8.2) / 2)) / 1000, arm = grow(1, 3.5), rim = grow(0.8, 2), soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let front = -1e9, x = 0, y = 0, n = 0; for (let i = 2; i < P.length; i += 3) front = Math.max(front, P[i]); for (let i = 0; i < P.length; i += 3) if (P[i + 2] > front - 0.016) { x += Math.abs(P[i]); y += P[i + 1]; n++; } x /= n; y /= n;
  for (let i = 0; i < P.length; i += 3) { const lens = soft(front - 0.03, front - 0.018, P[i + 2]), back = lens * soft(0.15, -0.15, N[i + 2]), k = arm + (rim - arm) * lens, side = Math.sign(P[i]), a = Math.abs(P[i]); for (let c = 0; c < 3; c++) P[i + c] += N[i + c] * k; P[i] += side * (x - a) * 0.3 * back * soft(0.006, 0.014, a); P[i + 1] += (y - P[i + 1]) * 0.3 * back; P[i + 2] -= 0.026 * back; }
  return { name: p.name, geometry: g };
}
/** 1 on or above the skin, 0 from 3 mm under it. `q` receives how to push a buried point further in: 3 mm against the skin. */
function buried(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), S = 0.008, box = new Map<string, number[]>(); let top = 0; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i)); for (let i = 0; i < P.count; i++) { if (P.getY(i) < top - 0.5) continue; const k = `${Math.floor(P.getX(i) / S)},${Math.floor(P.getY(i) / S)},${Math.floor(P.getZ(i) / S)}`, l = box.get(k); if (l) l.push(i); else box.set(k, [i]); }
  return (x: number, y: number, z: number, q: number[]) => { q[0] = q[1] = q[2] = 0; const a = Math.floor(x / S), b = Math.floor(y / S), c = Math.floor(z / S); let best = S * S, w = -1; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) for (const v of box.get(`${i},${j},${k}`) ?? []) { const e = (P.getX(v) - x) ** 2 + (P.getY(v) - y) ** 2 + (P.getZ(v) - z) ** 2; if (e < best) { best = e; w = v; } }
    if (w < 0) return 1; const d = (x - P.getX(w)) * N.getX(w) + (y - P.getY(w)) * N.getY(w) + (z - P.getZ(w)) * N.getZ(w); if (d >= 0) return 1; q[0] = N.getX(w) * 0.003; q[1] = N.getY(w) * 0.003; q[2] = N.getZ(w) * 0.003; return Math.max(0, 1 + d / 0.003); };
}
/** body and head pieces as one job: they overlap, the solid builder joins them. The tallest point, hair included, sets the scale. */
export function join(g: { positions: Float32Array; index: Uint32Array }, pieces: Piece[]) {
  if (!pieces.length) return g; const P = [g.positions, ...pieces.map(p => p.geometry.getAttribute('position').array as Float32Array)], I = [g.index, ...pieces.map(p => p.geometry.getIndex()!.array as Uint32Array)], sum = (a: { length: number }[]) => a.reduce((s, x) => s + x.length, 0), positions = new Float32Array(sum(P)), index = new Uint32Array(sum(I)); let a = 0, b = 0;
  P.forEach((p, k) => { positions.set(p, a); const v = a / 3; for (let i = 0; i < I[k].length; i++) index[b + i] = I[k][i] + v; a += p.length; b += I[k].length; }); return { positions, index };
}
export const tall = (p: Float32Array) => { let y = 0; for (let i = 1; i < p.length; i += 3) if (p[i] > y) y = p[i]; return y; };
export async function cast(o: { sex: Sex; head: Head; values: Record<string, number>; height: number; label: string; small: boolean }, tick: (f: number) => void): Promise<Solid> {
  const s = (o.height * 0.92) / ((await loadBody(o.sex)).height * 1000), { data: d, pieces } = await dressed(o.sex, o.head, true, engraving(s)), y = d.height - 0.255, g = join(round(sculpted(d, o.values, Math.max(0, (2 / s - 16) / 2000)), d.geometry.getAttribute('normal'), y), sturdy(pieces, s, d.geometry)), text = o.label ? await textMask(o.label, o.height) : null; worker?.terminate(); worker = new Worker(new URL('../statue/worker.ts', import.meta.url), { type: 'module' }); const id = ++seq, W = worker;
  return new Promise((ok, no) => { W.onmessage = e => { if (e.data.id !== id) return; if (e.data.f !== undefined) tick(e.data.f); else { W.terminate(); if (e.data.error) no(new Error(e.data.error)); else ok(e.data.r); } }; W.onerror = e => { W.terminate(); no(new Error(e.message)); }; W.postMessage({ id, ...g, bodyHeight: pieces.length ? tall(g.positions) : d.height, height: o.height, cells: Math.round((o.small ? 360 : 440) * (o.height > 200 ? 1.25 : 1)), text, fine: { y, z: 0 } }); });
}
export function mesh(s: Solid, H: number, m: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.scale.setScalar(1.9 / H); return o; }
export const finish = (k: 'stone' | 'bronze') => new THREE.MeshStandardMaterial(k === 'bronze' ? { color: '#8a5a35', metalness: 0.9, roughness: 0.42 } : { color: '#d8d3ca', roughness: 0.8 });
export const LICENCE = `FONTE STATUE
Licence: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)
https://creativecommons.org/licenses/by-sa/4.0/

You may share, change and sell this model and its prints, if you keep these credits,
say what you changed, and use the same licence.

Credits
- Fonte (https://fonte-hevy.vercel.app): body shaped by training volume.
- Base body: MakeHuman base mesh and targets (CC0), www.makehumancommunity.org
- Muscle regions and relief: fitmitwith-anatomy-atlas (CC BY-SA 4.0),
  https://github.com/slfresh/fitmitwith-anatomy-atlas
  derived from Z-Anatomy (CC BY-SA 4.0), https://www.z-anatomy.com
  and BodyParts3D (CC BY-SA 2.1 JP), The Database Center for Life Science.
- The female muscle regions are an adaptation of the male atlas.

The shape shows training volume. It is not a medical model or a real body.
Units: millimetres. Z is up.
`;
export const file = (s: Solid) => zip([{ name: 'fonte-statue.stl', data: new Uint8Array(stl(s.positions, s.index)) }, { name: 'LICENSE.txt', data: new TextEncoder().encode(LICENCE) }]);
export function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
