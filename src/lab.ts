import * as THREE from 'three'; import { Body, type Look, type Sex } from './three/body'; import { makeRenderer, Studio } from './three/stage'; import { BARE, HAIR, type Glasses, type Hair, type Head, type Tone } from './three/head';
const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 300), Hh = +(q.get('h') ?? 520), look = (q.get('look') ?? 'athlete') as Look, sexes = (q.get('sex') ?? 'male').split(',') as Sex[];
const angs = (q.get('a') ?? '0,35,90,180').split(',').map(Number), fov = +(q.get('fov') ?? 20), ty = +(q.get('y') ?? 0.88), dist = +(q.get('d') ?? 5.7), val = q.get('v') ?? 'mix', sculpt = q.get('s') !== '0';
const V: Record<string, number> = { chest: 1, lats: .8, upper_back: .6, biceps: .7, triceps: .5, shoulders: .75, forearms: .2, traps: .3, abdominals: .25, quadriceps: .15, hamstrings: .1, calves: .05, glutes: .12, lower_back: .1 };
const Z = 'chest shoulders biceps triceps forearms lats upper_back traps lower_back abdominals glutes abductors adductors quadriceps hamstrings calves neck'.split(' ');
const r = makeRenderer(undefined, { preserveDrawingBuffer: true }); r.setPixelRatio(2); r.setSize(W, Hh);
const head: Head = { ...BARE, hair: (q.get('hair') ?? 'none') as Hair, tone: (q.get('tone') ?? 'black') as Tone, beard: q.get('beard') === '1', glasses: (q.get('specs') ?? 'none') as Glasses };
/** front picture of a head, and where each pixel falls on its mesh */
export async function portrait(sex: Sex, h: Head = BARE, yaw = 0, px = 720) {
  const sc = new THREE.Scene(), R = makeRenderer(undefined, { preserveDrawingBuffer: true }), st = new Studio(sc, R), b = await new Body().load(sex, h), m = sex === 'male', vis = 0.36, c = new THREE.PerspectiveCamera(8, 1, 0.1, 20), t = new THREE.Vector3(0, b.data.height - 0.125, m ? -0.02 : 0.01), d = vis / 2 / Math.tan(4 * Math.PI / 180); sc.background = new THREE.Color('#8a8d92'); st.floor.visible = false; sc.environmentIntensity = 0.7;
  R.setPixelRatio(1); R.setSize(px, px); sc.add(b.group); b.setLook('stone', true); b.setValues({}, true); (b as unknown as { u: { uBase: { value: THREE.Color } } }).u.uBase.value.set('#c99a80'); b.update(1, true); c.position.set(Math.sin(yaw) * d, t.y, t.z + Math.cos(yaw) * d); c.lookAt(t); c.updateMatrixWorld(); st.follow(c, t); R.render(sc, c);
  const o = document.createElement('canvas'); o.width = o.height = px; o.getContext('2d')!.drawImage(R.domElement, 0, 0); R.dispose(); return { canvas: o, k: vis / px, camera: c, body: b, px };
}
/** face/ref.json: what the detector sees on our own heads, and the matching points of the mesh */
export async function reference() {
  const { detect } = await import('./face/photo'), out: Record<string, unknown> = {};
  for (const sex of ['male', 'female'] as Sex[]) {
    const { canvas, k, camera, body, px } = await portrait(sex), p = await detect(canvas, false), seen = p.map((v, i) => +((i % 3 === 0 ? v - px / 2 : i % 3 === 1 ? v + px / 2 : v) * k).toFixed(5)), g = body.data.geometry, P = g.getAttribute('position'), ray = new THREE.Raycaster(), at: number[] = []; let miss = 0;
    // only the head: 468 rays against the whole body would be slow
    const I = g.getIndex()!, keep: number[] = []; for (let i = 0; i < I.count; i += 3) if (P.getY(I.getX(i)) > body.data.height - 0.27) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); const hg = new THREE.BufferGeometry(); hg.setAttribute('position', P); hg.setIndex(keep); const mesh = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (let i = 0; i < 468; i++) { const x = p[i * 3] / px * 2 - 1, y = p[i * 3 + 1] / px * 2 + 1; ray.setFromCamera(new THREE.Vector2(x, y), camera); const h = ray.intersectObject(mesh)[0]; if (h && h.point.z > (sex === 'male' ? -0.075 : -0.048)) at.push(...h.point.toArray().map(v => +v.toFixed(5))); else { miss++; let best = 1e9, q = new THREE.Vector3(); const u = new THREE.Vector3(), w = new THREE.Vector3(); for (const j of keep) { u.fromBufferAttribute(P, j); ray.ray.closestPointToPoint(u, w); const e = w.distanceTo(u) + (u.z < (sex === 'male' ? -0.075 : -0.048) ? 1 : 0); if (e < best) { best = e; q = u.clone(); } } at.push(...q.toArray().map(v => +v.toFixed(5))); } }
    out[sex] = { seen, at }; document.body.append(canvas); const x = canvas.getContext('2d')!; x.fillStyle = '#00f'; for (let i = 0; i < 468; i++) x.fillRect(p[i * 3] - 1, -p[i * 3 + 1] - 1, 2, 2); console.log(sex, 'missed', miss);
  }
  return out;
}
Object.assign(window, { lab: { THREE, portrait, reference, HAIR, BARE } });
if (q.get('m') !== 'face') for (const s of sexes) { const sc = new THREE.Scene(), st = new Studio(sc, r), b = await new Body().load(s, head); sc.add(b.group);
  b.setValues(val === 'mix' ? V : Object.fromEntries(Z.map((z, i) => [z, val === 'zones' ? ((i * 7) % 17) / 16 : +val])), true); b.setSculpt(sculpt, true); b.setLook(look, true); if (q.get('sel')) { b.select(q.get('sel')); b.update(9, true); }
  for (const a of angs) { const c = new THREE.PerspectiveCamera(fov, W / Hh, .1, 30), t = new THREE.Vector3(0, ty, 0), k = a * Math.PI / 180; c.position.set(Math.sin(k) * dist, ty + +(q.get('up') ?? .1), Math.cos(k) * dist); c.lookAt(t); st.follow(c, t); r.render(sc, c); const i = new Image(W, Hh); i.src = r.domElement.toDataURL(); document.body.append(i); } }
document.title = 'ok';
