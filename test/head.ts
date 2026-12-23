import fs from 'node:fs'; import { expect, it } from 'vitest'; import { bend, field } from '../src/face/fit'; import { build, stl } from '../src/statue/sdf'; import { parse, sculpted, type Sex } from '../src/three/body'; import { piece } from '../src/three/head'; import { join, sturdy, tall } from '../src/ui/statue'; import ref from '../src/face/ref.json';
const ab = (f: string) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const V = { chest: 1, lats: 0.8, upper_back: 0.7, biceps: 0.7, triceps: 0.6, shoulders: 0.8, quadriceps: 1, glutes: 1, calves: 0.4, adductors: 1 };
/** a stored face: what the detector saw on the other body, in tenths of a millimetre */
export const other = (s: Sex) => (ref as unknown as Record<Sex, { seen: number[] }>)[s === 'male' ? 'female' : 'male'].seen.map(v => Math.round(v * 10000));
/** the statue must stay one closed solid whatever is on the head */
export const cast = (sex: Sex, pieces: string[], H = 150, face = false, cells = 360) => it(`${sex}, ${pieces.join(' + ') || 'bare'}${face ? ', photo face' : ''}, ${H} mm: one closed printable solid`, async () => {
  const d = await parse(ab(`public/models/${sex}.glb`)), p = await Promise.all(pieces.map(async k => ({ name: k, geometry: await piece(ab(`public/models/head/${sex}-${k}.glb`)) })));
  if (face) { const f = field((ref as any)[sex], other(sex)); d.geometry = bend(d.geometry, f); for (const x of p) x.geometry = bend(x.geometry, f); }
  const s = (H * 0.92) / (d.height * 1000), g = join(sculpted(d, V, Math.max(0, (2 / s - 16) / 2000)), sturdy(p, s)), r = build({ ...g, bodyHeight: p.length ? tall(g.positions) : d.height, height: H, cells, text: null }), q = r.report;
  if (process.env.OUT) { fs.appendFileSync(`${process.env.OUT}/thin.txt`, `${sex} ${pieces.join('+')} ${H} ${face} ${q.thin.toFixed(2)} ${q.volume.toFixed(0)}\n`); fs.writeFileSync(`${process.env.OUT}/h-${sex}-${pieces.join('+')}-${H}${face ? '-f' : ''}.stl`, Buffer.from(stl(r.positions, r.index))); }
  expect(q.openEdges).toBe(0); expect(q.badEdges).toBe(0); expect(q.parts).toBe(1); expect(q.watertight).toBe(true); expect(Math.abs(q.size[1] / H - 1)).toBeLessThan(0.015); expect(q.thin).toBeGreaterThan(1.2);
}, 60000);
