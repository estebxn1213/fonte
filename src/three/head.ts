import * as THREE from 'three'; import type { FaceRef } from '../face/fit'; import { gltf, loadBody, type BodyData, type Sex } from './body';
export const HAIR = ['none', 'buzz', 'short', 'curly', 'afro', 'locks', 'long', 'ponytail', 'bun'] as const, GLASSES = ['none', 'square', 'round'] as const;
export type Hair = typeof HAIR[number]; export type Glasses = typeof GLASSES[number];
export const TONES = { black: '#1b1b1e', brown: '#43301f', blond: '#a88c58', grey: '#8d9196' } as const; export type Tone = keyof typeof TONES;
/** `face`: 468 landmarks of a photo, aligned and in tenths of a millimetre. `skin`: small grey print of the features. The photo itself is never kept. */
export interface Head { hair: Hair; tone: Tone; beard: boolean; glasses: Glasses; face: number[] | null; skin: string | null }
export const BARE: Head = { hair: 'none', tone: 'black', beard: false, glasses: 'none', face: null, skin: null };
export interface Piece { name: string; geometry: THREE.BufferGeometry }
export interface Dressed { data: BodyData; pieces: Piece[] }

const raw = new Map<string, Promise<THREE.BufferGeometry>>();
const load = (id: string) => { if (!raw.has(id)) raw.set(id, fetch(`/models/head/${id}.glb?v=${import.meta.env.VITE_BODY}`).then(r => { if (!r.ok) throw new Error(`model ${r.status}`); return r.arrayBuffer(); }).then(piece).catch(e => { raw.delete(id); throw e; })); return raw.get(id)!; };
/** reader for the head pieces: position, normal, baked shade */
export async function piece(buf: ArrayBuffer) {
  const { js, view } = await gltf(buf), node = js.nodes[0], n = js.accessors[0].count as number, P = new Uint16Array(view(0)), N = new Int8Array(view(1)), s = node.scale[0] / 65535, t = node.translation as number[], pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.round((0.3 + 0.7 * N[i * 4 + 3] / 127) * 255); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] * s + t[k]; nor[i * 3 + k] = N[i * 4 + k] / 127; col[i * 3 + k] = a; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(view(2)), 1)); g.computeBoundingSphere(); return g;
}
export const pieceNames = (h: Head, solid = false) => [...(h.hair !== 'none' ? [h.hair] : []), ...(h.beard ? ['beard'] : []), ...(h.glasses !== 'none' ? [h.glasses + (solid ? '-solid' : '')] : [])];

let last: { key: string; job: Promise<BodyData> } | null = null; const worn = new WeakMap<THREE.BufferGeometry, { f: number[]; g: THREE.BufferGeometry }>();
/** how deep the dark lines of a face are cut, in metres */
const CUT = 0.0007;
/** Body and head pieces of one person. `cut`: deeper lines for a small print. A photo moves the same field over skin, hair, beard and glasses, so they stay together. `solid`: glasses filled up to the face, for printing. */
export async function dressed(sex: Sex, h: Head, solid = false, cut = CUT): Promise<Dressed> {
  const names = pieceNames(h, solid), [d, ...G] = await Promise.all([loadBody(sex), ...names.map(n => load(`${sex}-${n}`))]); if (!h.face) return { data: d, pieces: G.map((geometry, i) => ({ name: names[i], geometry })) };
  const [{ field, bend }, { engrave, print }, refs] = await Promise.all([import('../face/fit'), import('../face/print'), import('../face/ref.json')]), ref = (refs.default as unknown as Record<Sex, FaceRef>)[sex], F = field(ref, h.face), key = `${sex}${cut}${h.face.join()}${h.skin}`, face = h.face, skin = h.skin ? await print(h.skin).catch(() => null) : null;
  if (last?.key !== key) last = { key, job: Promise.resolve().then(() => { const g = bend(d.geometry, F); return skin ? { ...d, geometry: engrave(g, d.geometry, ref, face, skin, cut), skin: skin.texture } : { ...d, geometry: g }; }) };
  return { data: await last.job, pieces: G.map((g, i) => { let w = worn.get(g); if (!w || w.f !== h.face) worn.set(g, w = { f: h.face!, g: bend(g, F) }); return { name: names[i], geometry: w.g }; }) };
}
