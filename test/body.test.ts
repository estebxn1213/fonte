import fs from 'node:fs'; import { expect, it } from 'vitest'; import { parse } from '../src/three/body'; import { GROUPS } from '../src/data/types';
for (const sex of ['male', 'female']) it(`${sex}: every muscle has its label anchor on its own side of the body`, async () => {
  const f = fs.readFileSync(`public/models/${sex}.glb`), d = await parse(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer), a = d.anchors;
  if (process.env.OUT) fs.writeFileSync(`${process.env.OUT}/anchors-${sex}.json`, JSON.stringify(Object.fromEntries(Object.entries(a).map(([z, v]) => [z, [...v.p.toArray(), ...v.n.toArray()].map(x => +x.toFixed(2))]))));
  for (const g of GROUPS) { expect(a[g], g).toBeDefined(); expect(a[g].p.x, g).toBeGreaterThan(0); }
  for (const g of ['traps', 'upper_back', 'lats', 'lower_back', 'glutes', 'hamstrings']) expect(a[g].n.z, g).toBeLessThan(0.1); for (const g of ['chest', 'abdominals', 'quadriceps']) expect(a[g].n.z, g).toBeGreaterThan(0.3);
  expect(a.traps.p.y / d.height).toBeLessThan(0.89); expect(a.traps.p.y).toBeGreaterThan(a.lats.p.y);
});
