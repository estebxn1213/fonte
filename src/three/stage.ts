import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function makeRenderer(canvas?: HTMLCanvasElement, opts: THREE.WebGLRendererParameters = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', ...opts });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}
/** Studio: one key light, one weak fill, two rim lights that follow the camera, contact shadow on the floor. */
export class Studio {
  readonly rig = new THREE.Group(); readonly floor: THREE.Group; private wide = 1; key: THREE.DirectionalLight; private lights: THREE.DirectionalLight[] = [];
  constructor(readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer, { shadow = 2048 } = {}) {
    const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.2; p.dispose();
    const t = new THREE.Object3D(); t.position.set(0, 1, 0); this.rig.add(t);
    const L = (c: string, i: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); l.target = t; this.rig.add(l); return l; };
    this.key = L('#fff8f1', 3.3, -2.4, 3.3, 1.7); const k = this.key; k.castShadow = true; k.shadow.mapSize.set(shadow, shadow);
    Object.assign(k.shadow.camera, { left: -1.15, right: 1.15, top: 1.25, bottom: -1.25, near: 0.5, far: 8 }); k.shadow.bias = -0.0003; k.shadow.normalBias = 0.018; k.shadow.radius = 5;
    this.lights = [k, L('#9db4e6', 0.38, 2.6, 0.9, 2.4), L('#ffffff', 5.2, 1.9, 2.1, -1.9), L('#ffffff', 2.6, -2.2, 2.0, -1.8)];
    scene.add(this.rig); this.floor = floor(); scene.add(this.floor);
  }
  /** softer, more frontal light for a head seen close: the features show on both sides. 0 is the light of the body */
  portrait(k: number) { const a = [3.3, 0.38, 5.2, 2.6], b = [2.3, 1.15, 1.5, 0.9]; this.lights.forEach((l, i) => { l.intensity = a[i] + (b[i] - a[i]) * k; }); this.key.position.set(-2.4 + 0.7 * k, 3.3 - 0.9 * k, 1.7 + 1.3 * k); this.scene.environmentIntensity = 0.2 + 0.22 * k; }
  /** shrink the lit disc so it fades out inside a narrow frame instead of being cut; `half` is the visible half width in metres */
  fitFloor(half: number) { const s = Math.min(1, half * 0.92 / 0.56); if (s !== this.wide) { this.wide = s; this.floor.children[0].scale.set(s, s, 1); } }
  follow(cam: THREE.Camera, target: THREE.Vector3) { this.rig.rotation.y = Math.atan2(cam.position.x - target.x, cam.position.z - target.z); }
}
function floor() {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
  const spot = (cx: number, cy: number, rx: number, ry: number, a: number) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(0,0,0,${a})`); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(-1, -1, 2, 2); x.restore(); };
  spot(128, 128, 122, 84, 0.55); spot(98, 130, 26, 40, 0.8); spot(158, 130, 26, 40, 0.8);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.002;
  // soft disc that fades out before the edge of the frame
  const a = document.createElement('canvas'); a.width = a.height = 256; const y = a.getContext('2d')!, q = y.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#fff'); q.addColorStop(0.45, '#999'); q.addColorStop(1, '#000'); y.fillStyle = q; y.fillRect(0, 0, 256, 256);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 96), new THREE.MeshStandardMaterial({ color: '#111113', roughness: 1, envMapIntensity: 0.4, transparent: true, alphaMap: new THREE.CanvasTexture(a), depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true;
  m.renderOrder = 1; g.add(disc, m); return g;
}
