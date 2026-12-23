import * as THREE from 'three'; import { sculpted, type Sex } from '../three/body'; import { dressed, type Head, type Piece } from '../three/head'; import { base, stl, textSdf, zip, type Solid } from '../statue/sdf';
/** Below 90 mm the thinnest areas drop under 1.2 mm; above 400 mm hobby printers cannot follow. */
export const MIN_H = 90, MAX_H = 400;
export async function textMask(s: string, H: number) {
  const b = base(H), w = 1280, h = Math.round(w * (b.h * 0.62) / (b.w * 0.86)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; await document.fonts.load("700 100px 'Barlow Condensed'");
  x.textAlign = 'center'; x.font = "700 100px 'Barlow Condensed'"; x.letterSpacing = '3px'; const m = x.measureText(s), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, k = Math.min((w * 0.95) / m.width, (h * 0.94) / (up + dn)); x.font = `700 ${100 * k}px 'Barlow Condensed'`; x.letterSpacing = `${3 * k}px`; x.fillText(s, w / 2, h / 2 + ((up - dn) * k) / 2); /* accents and tails included */ return textSdf(x.getImageData(0, 0, w, h).data, w, h);
}
let worker: Worker | null = null, seq = 0;
/** Strands and tips are thinner than a nozzle at statue size: hair grows a little along its normals (glasses are already sculpted for printing). `s`: print millimetres per real millimetre. */
export function sturdy(pieces: Piece[], s: number): Piece[] {
  const k = Math.min(5, Math.max(0, (1.5 / s - 12) / 2)) / 1000; if (!k) return pieces;
  return pieces.map(p => { if (p.name.endsWith('-solid')) return p; const g = p.geometry.clone(), P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal').array; for (let i = 0; i < P.length; i++) P[i] += N[i] * k; return { name: p.name, geometry: g }; });
}
/** body and head pieces as one job: they overlap, the solid builder joins them. The tallest point, hair included, sets the scale. */
export function join(g: { positions: Float32Array; index: Uint32Array }, pieces: Piece[]) {
  if (!pieces.length) return g; const P = [g.positions, ...pieces.map(p => p.geometry.getAttribute('position').array as Float32Array)], I = [g.index, ...pieces.map(p => p.geometry.getIndex()!.array as Uint32Array)], sum = (a: { length: number }[]) => a.reduce((s, x) => s + x.length, 0), positions = new Float32Array(sum(P)), index = new Uint32Array(sum(I)); let a = 0, b = 0;
  P.forEach((p, k) => { positions.set(p, a); const v = a / 3; for (let i = 0; i < I[k].length; i++) index[b + i] = I[k][i] + v; a += p.length; b += I[k].length; }); return { positions, index };
}
export const tall = (p: Float32Array) => { let y = 0; for (let i = 1; i < p.length; i += 3) if (p[i] > y) y = p[i]; return y; };
export async function cast(o: { sex: Sex; head: Head; values: Record<string, number>; height: number; label: string; small: boolean }, tick: (f: number) => void): Promise<Solid> {
  const { data: d, pieces } = await dressed(o.sex, o.head, true), s = (o.height * 0.92) / (d.height * 1000), g = join(sculpted(d, o.values, Math.max(0, (2 / s - 16) / 2000)), sturdy(pieces, s)), text = o.label ? await textMask(o.label, o.height) : null; worker?.terminate(); worker = new Worker(new URL('../statue/worker.ts', import.meta.url), { type: 'module' }); const id = ++seq, W = worker;
  return new Promise((ok, no) => { W.onmessage = e => { if (e.data.id !== id) return; if (e.data.f !== undefined) tick(e.data.f); else { W.terminate(); if (e.data.error) no(new Error(e.data.error)); else ok(e.data.r); } }; W.onerror = e => { W.terminate(); no(new Error(e.message)); }; W.postMessage({ id, ...g, bodyHeight: pieces.length ? tall(g.positions) : d.height, height: o.height, cells: Math.round((o.small ? 360 : 440) * (o.height > 200 ? 1.25 : 1)), text }); });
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
