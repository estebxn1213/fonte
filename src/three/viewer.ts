import * as THREE from 'three';
import { Body, type Sex } from './body'; import type { Head } from './head'; import { makeRenderer, Studio } from './stage';
export interface Slot { body: 0 | 1; yaw: number; rect: [x: number, y: number, w: number, h: number]; m?: number } // rect in CSS pixels, from the top left; m: frame of a grid of small bodies
export interface Cam { yaw: number; pitch: number; y: number; x: number; vis: number; z: number } // vis: visible height in metres; z: depth of the point we turn around
const FOV = 18, ease = (t: number) => 1 - (1 - t) ** 3;
/** One canvas for the whole app. Each slot is a viewport on the same scene with its own yaw. Renders only when something moves. */
export class Viewer {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly studio: Studio; bodies: [Body, Body] = [new Body(), new Body()];
  readonly cam: Cam = { yaw: 0, pitch: 0.03, y: 0.9, x: 0, vis: 2.05, z: 0 }; slots: Slot[] = []; extra: THREE.Object3D | null = null; spin = 0; drag = true; zoom = 1;
  onFrame: (() => void) | null = null; onPick: ((zone: string | null) => void) | null = null; onTap: (() => void) | null = null; onSlot: ((m: number) => void) | null = null;
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60); private anim: { from: Cam; to: Cam; t: number; d: number } | null = null; private slotAnim: { from: Slot[]; to: Slot[]; t: number; d: number } | null = null; private dirty = true; private filming = false; private last = 0; private vel = 0; private size = [0, 0]; private slow = 0; private ratio: number;
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(readonly canvas: HTMLCanvasElement) {
    const small = innerWidth < 768; this.ratio = Math.min(devicePixelRatio, small ? 2 : 2); this.renderer = makeRenderer(canvas); this.renderer.autoClear = false; this.renderer.setClearColor(0, 0); this.studio = new Studio(this.scene, this.renderer, { shadow: small ? 1024 : 2048 });
    this.scene.add(this.bodies[0].group, this.bodies[1].group); this.resize(); addEventListener('resize', () => this.resize()); this.input(); requestAnimationFrame(this.loop);
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { this.dirty = true; });
  }
  async load(sex: Sex, head?: Head) { await Promise.all(this.bodies.map(b => b.load(sex, head))); this.touch(); }
  resize() { const w = innerWidth, h = innerHeight; this.size = [w, h]; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.touch(); }
  touch() { this.dirty = true; }
  layout(slots: Slot[], ms = 380) {
    if (ms && !this.reduced.matches && this.slots.length === slots.length) this.slotAnim = { from: this.slots.map(s => ({ ...s, rect: [...s.rect] })), to: slots, t: 0, d: ms }; else { this.slots = slots; this.slotAnim = null; } this.touch();
  }
  move(to: Partial<Cam>, ms = 400) { const t = { ...this.cam, z: 0, ...to }; if (!ms || this.reduced.matches) { Object.assign(this.cam, t); this.anim = null; } else { if (to.yaw !== undefined) { const k = Math.PI * 2; t.yaw = this.cam.yaw + ((((to.yaw - this.cam.yaw) % k) + k * 1.5) % k) - Math.PI; } this.anim = { from: { ...this.cam }, to: t, t: 0, d: ms }; } this.vel = 0; this.touch(); }
  private place(s: Slot, c = this.camera, cam = this.cam) {
    const [, , w, h] = s.rect, yaw = cam.yaw + s.yaw, vis = cam.vis / this.zoom, fit = Math.max(vis, (0.98 * vis / 2.05) * (h / Math.max(1, w))), d = fit / 2 / Math.tan((FOV / 2) * Math.PI / 180), y = cam.y;
    c.aspect = w / Math.max(1, h); const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(yaw) * Math.cos(cam.pitch)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), t = new THREE.Vector3(0, y, cam.z).addScaledVector(right, cam.x);
    c.position.copy(t).addScaledVector(dir, d); c.lookAt(t); c.updateProjectionMatrix(); c.updateMatrixWorld(); return { c, t };
  }
  private loop = (now: number) => {
    requestAnimationFrame(this.loop); const dt = Math.min(0.05, (now - this.last) / 1000), raw = now - this.last; this.last = now; if (document.hidden) return; const R = this.reduced.matches;
    if (this.anim) { const a = this.anim; a.t += dt * 1000; const k = ease(Math.min(1, a.t / a.d)); for (const p of ['yaw', 'pitch', 'y', 'x', 'vis', 'z'] as const) this.cam[p] = a.from[p] + (a.to[p] - a.from[p]) * k; if (a.t >= a.d) this.anim = null; this.dirty = true; }
    if (this.slotAnim) { const a = this.slotAnim; a.t += dt * 1000; const k = ease(Math.min(1, a.t / a.d)); this.slots = a.to.map((s, i) => ({ ...s, yaw: a.from[i].yaw + (s.yaw - a.from[i].yaw) * k, rect: s.rect.map((v, j) => a.from[i].rect[j] + (v - a.from[i].rect[j]) * k) as Slot['rect'] })); if (a.t >= a.d) { this.slots = a.to; this.slotAnim = null; } this.dirty = true; }
    if (this.spin && !R && !this.held) { this.cam.yaw += this.spin * dt; this.dirty = true; } if (Math.abs(this.vel) > 0.02 && !this.held) { this.cam.yaw += this.vel * dt; this.vel *= Math.exp(-dt * 4); this.dirty = true; }
    let moving = false; for (const b of this.bodies) if (b.mesh) moving = b.update(dt, R) || moving; if (this.filming || !moving && !this.dirty) return;
    // sustained slow frames: lower the resolution instead of dropping frames
    if (raw > 30 && raw < 200) { if (++this.slow > 40) { this.slow = 0; if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.5); this.resize(); } else if (this.slots.length > 2) this.spin = 0; } } else this.slow = Math.max(0, this.slow - 1);
    this.dirty = false; this.draw(); this.onFrame?.();
  };
  private draw() {
    const r = this.renderer; r.setScissorTest(false); r.clear(); if (!this.bodies[0].mesh) return; r.setScissorTest(true); const H = this.size[1], sh = r.shadowMap; let shaded = false;
    for (const s of this.slots) { const [x, y, w, h] = s.rect; if (w < 2 || h < 2) continue; if (s.m !== undefined) this.bodies[s.body].wear(s.m); sh.autoUpdate = !shaded; shaded = s.m !== undefined; /* same light on every small body: one shadow is enough */ this.bodies.forEach((b, i) => { b.group.visible = !this.extra && i === s.body; }); r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); const { c, t } = this.place(s); this.studio.follow(c, t); this.studio.fitFloor(this.slots.length > 1 ? c.position.distanceTo(t) * Math.tan(FOV * Math.PI / 360) * c.aspect * this.zoom : 1); r.render(this.scene, c); }
    sh.autoUpdate = true; if (shaded) this.bodies.forEach(b => b.mesh && b.wear());
  }
  /** screen position of a muscle in a slot; f > 0 when it faces the camera */
  project(i: number, zone: string, side = 1) {
    const s = this.slots[i], b = s && this.bodies[s.body]; if (!b?.data) return null; const a = b.anchor(zone, side); if (!a) return null; const { c } = this.place(s), f = a.n.dot(c.position.clone().sub(a.p).normalize()), v = a.p.project(c); return { x: s.rect[0] + (v.x * 0.5 + 0.5) * s.rect[2], y: s.rect[1] + (0.5 - v.y * 0.5) * s.rect[3], f };
  }
  /** still image with its own size and camera, for the share card and compare exports */
  still(w: number, h: number, slot: Omit<Slot, 'rect'>, cam: Omit<Cam, 'z'>) {
    const f = this.film(w, h, slot.body); f.draw(slot.yaw, cam); const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d')!.drawImage(f.canvas, 0, 0); f.end(); return out;
  }
  /** picture of the cast statue alone, on nothing */
  portrait(w: number, h: number, cam: Omit<Cam, 'z'>) {
    const src = this.extra as THREE.Mesh | null; if (!src) return null; const rt = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rt.setSize(w, h); rt.toneMapping = this.renderer.toneMapping; rt.toneMappingExposure = this.renderer.toneMappingExposure; rt.shadowMap.enabled = true; rt.shadowMap.type = THREE.PCFShadowMap;
    const sc = new THREE.Scene(), st = new Studio(sc, rt), mat = (src.material as THREE.Material).clone(), m = new THREE.Mesh(src.geometry.clone(), mat), eye = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60), z = this.zoom; m.position.copy(src.position); m.rotation.copy(src.rotation); m.scale.copy(src.scale); m.castShadow = m.receiveShadow = true; st.floor.visible = false; sc.add(m); this.zoom = 1; const { c, t } = this.place({ body: 0, yaw: 0, rect: [0, 0, w, h] }, eye, { ...cam, z: 0 }); this.zoom = z; st.follow(c, t); rt.render(sc, c);
    const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d')!.drawImage(rt.domElement, 0, 0); m.geometry.dispose(); mat.dispose(); rt.dispose(); rt.forceContextLoss(); return o;
  }
  /** a second set for one body: draws frames of any size while the page itself stands still */
  film(w: number, h: number, body: 0 | 1 = 0) {
    const rt = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rt.setSize(w, h); rt.toneMapping = this.renderer.toneMapping; rt.toneMappingExposure = this.renderer.toneMappingExposure; rt.shadowMap.enabled = true; rt.shadowMap.type = THREE.PCFShadowMap;
    const sc = new THREE.Scene(), st = new Studio(sc, rt), src = this.bodies[body], p = src.group.parent!, eye = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60); st.floor.visible = false; src.group.visible = true; sc.add(src.group); src.refresh(); this.filming = true;
    return {
      canvas: rt.domElement,
      draw: (yaw: number, cam: Omit<Cam, 'z'>) => { const z = this.zoom; this.zoom = 1; const { c, t } = this.place({ body, yaw, rect: [0, 0, w, h] }, eye, { ...cam, z: 0 }); this.zoom = z; st.follow(c, t); rt.render(sc, c); },
      end: () => { p.add(src.group); rt.dispose(); rt.forceContextLoss(); src.refresh(); this.filming = false; this.touch(); },
    };
  }
  private held = false;
  private input() {
    const c = this.canvas, pts = new Map<number, [number, number]>(); let sx = 0, sy = 0, moved = 0, lt = 0, pinch = 0;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); sx = e.clientX; sy = e.clientY; if (pts.size === 1) moved = 0; else moved = 99; this.held = true; this.vel = 0; pinch = 0; });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) { return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { this.zoom = Math.max(1, Math.min(2.6, this.zoom * d / pinch)); this.touch(); } pinch = d; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (!this.drag || moved < 5) return; this.anim = null; const k = 0.0075; this.cam.yaw -= dx * k; this.cam.pitch = Math.max(-0.25, Math.min(0.6, this.cam.pitch + dy * k * 0.5)); const n = performance.now(); this.vel = (-dx * k) / Math.max(0.008, (n - lt) / 1000); lt = n; this.touch();
    });
    const up = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; this.held = pts.size > 0; if (performance.now() - lt > 60) this.vel = 0; this.vel = Math.max(-6, Math.min(6, this.vel)); if (moved < 6 && e.type === 'pointerup') { this.onTap?.(); this.pick(sx, sy); } this.touch(); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { if (!this.drag) return; e.preventDefault(); this.zoom = Math.max(1, Math.min(2.6, this.zoom * Math.exp(-e.deltaY * 0.0012))); this.touch(); }, { passive: false });
  }
  private ray = new THREE.Raycaster();
  private pick(x: number, y: number) {
    const s = this.slots.find(({ rect: [a, b, w, h] }) => x >= a && x < a + w && y >= b && y < b + h); if (s?.m !== undefined) return this.onSlot?.(s.m); if (!this.onPick || this.extra) return; if (!s) return this.onPick(null); const { c } = this.place(s), [a, b, w, h] = s.rect; this.ray.setFromCamera(new THREE.Vector2(((x - a) / w) * 2 - 1, 1 - ((y - b) / h) * 2), c);
    const body = this.bodies[s.body], v = body.group.visible; body.group.visible = true; const hit = this.ray.intersectObject(body.mesh)[0]; body.group.visible = v; const z = hit?.face ? body.zoneAt(hit.face) : null; this.onPick(z && z !== 'none' ? z : null);
  }
}
