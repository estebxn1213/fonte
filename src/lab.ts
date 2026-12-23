import * as THREE from 'three'; import { Body, type Look, type Sex } from './three/body'; import { makeRenderer, Studio } from './three/stage';
const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 300), Hh = +(q.get('h') ?? 520), look = (q.get('look') ?? 'athlete') as Look, sexes = (q.get('sex') ?? 'male').split(',') as Sex[];
const angs = (q.get('a') ?? '0,35,90,180').split(',').map(Number), fov = +(q.get('fov') ?? 20), ty = +(q.get('y') ?? 0.88), dist = +(q.get('d') ?? 5.7), val = q.get('v') ?? 'mix', sculpt = q.get('s') !== '0';
const V: Record<string, number> = { chest: 1, lats: .8, upper_back: .6, biceps: .7, triceps: .5, shoulders: .75, forearms: .2, traps: .3, abdominals: .25, quadriceps: .15, hamstrings: .1, calves: .05, glutes: .12, lower_back: .1 };
const Z = 'chest shoulders biceps triceps forearms lats upper_back traps lower_back abdominals glutes abductors adductors quadriceps hamstrings calves neck'.split(' ');
const r = makeRenderer(undefined, { preserveDrawingBuffer: true }); r.setPixelRatio(2); r.setSize(W, Hh);
for (const s of sexes) { const sc = new THREE.Scene(), st = new Studio(sc, r), b = await new Body().load(s); sc.add(b.group);
  b.setValues(val === 'mix' ? V : Object.fromEntries(Z.map((z, i) => [z, val === 'zones' ? ((i * 7) % 17) / 16 : +val])), true); b.setSculpt(sculpt, true); b.setLook(look, true); if (q.get('sel')) { b.select(q.get('sel')); b.update(9, true); }
  for (const a of angs) { const c = new THREE.PerspectiveCamera(fov, W / Hh, .1, 30), t = new THREE.Vector3(0, ty, 0), k = a * Math.PI / 180; c.position.set(Math.sin(k) * dist, ty + +(q.get('up') ?? .1), Math.cos(k) * dist); c.lookAt(t); st.follow(c, t); r.render(sc, c); const i = new Image(W, Hh); i.src = r.domElement.toDataURL(); document.body.append(i); } }
document.title = 'ok';
