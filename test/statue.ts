import fs from 'node:fs'; import { expect, it } from 'vitest'; import { parse, sculpted } from '../src/three/body'; import { build, stl, textSdf } from '../src/statue/sdf'; import { round } from '../src/ui/statue';
const mask = () => { const w = 400, h = 60, a = new Uint8ClampedArray(w * h * 4); for (let k = 0; k < 9; k++) for (let y = 8; y < 52; y++) for (let x = 20 + k * 40; x < 32 + k * 40; x++) a[(y * w + x) * 4 + 3] = 255; return textSdf(a, w, h); };
const V: Record<string, number> = { chest: 1, lats: 0.8, upper_back: 0.7, biceps: 0.7, triceps: 0.6, shoulders: 0.8, quadriceps: 1, glutes: 1, calves: 0.4, adductors: 1 };
export const check = (sex: string, H: number, values = V, cells = 300) => it(`${sex} ${H} mm is one closed printable solid`, async () => {
  const f = fs.readFileSync(`public/models/${sex}.glb`), d = await parse(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer), s = (H * 0.92) / (d.height * 1000), y = d.height - 0.255, g = round(sculpted(d, values, Math.max(0, (2 / s - 16) / 2000)), d.geometry.getAttribute('normal'), y), r = build({ ...g, bodyHeight: d.height, height: H, cells, text: mask(), fine: { y, z: 0 } }), q = r.report;
  if (process.env.OUT) fs.writeFileSync(`${process.env.OUT}/${sex}-${H}-${Object.keys(values).length}.stl`, Buffer.from(stl(r.positions, r.index)));
  expect(q.openEdges).toBe(0); expect(q.badEdges).toBe(0); expect(q.parts).toBe(1); expect(q.watertight).toBe(true); expect(Math.abs(q.size[1] / H - 1)).toBeLessThan(0.015); expect(q.thin).toBeGreaterThan(1.2);
}, 180000);
