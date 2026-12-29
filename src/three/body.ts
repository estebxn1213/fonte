import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer';
import { BARE, dressed, TONES, type Head } from './head'; import { FULL } from '../face/frame'; import type { Print } from '../face/print';

export type Sex = 'male' | 'female';
export interface BodyData {
  geometry: THREE.BufferGeometry; zones: string[]; height: number; skin?: Print;
  /** centre and outward normal of each zone, left side of the body (x > 0) */
  anchors: Record<string, { p: THREE.Vector3; n: THREE.Vector3 }>;
}
const cache = new Map<Sex, Promise<BodyData>>();
export const loadBody = (sex: Sex) => {
  if (!cache.has(sex)) cache.set(sex, read(sex).catch(e => { cache.delete(sex); throw e; }));
  return cache.get(sex)!;
};

async function read(sex: Sex): Promise<BodyData> {
  const res = await fetch(`/models/${sex}.glb?v=${import.meta.env.VITE_BODY}`); if (!res.ok) throw new Error(`model ${res.status}`);
  return parse(await res.arrayBuffer());
}
/** Minimal reader for our own glTF files (quantized + meshopt, one mesh). */
export async function gltf(buf: ArrayBuffer) {
  await MeshoptDecoder.ready; const dv = new DataView(buf), jl = dv.getUint32(12, true);
  const js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), base = 28 + jl;
  const view = (i: number) => {
    const x = js.bufferViews[i].extensions.EXT_meshopt_compression, out = new Uint8Array(x.count * x.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(buf, base + x.byteOffset, x.byteLength), x.mode);
    return out.buffer;
  };
  return { js, view };
}
export async function parse(buf: ArrayBuffer): Promise<BodyData> {
  const { js, view } = await gltf(buf), node = js.nodes[0], ex = node.extras, n = js.accessors[0].count as number;
  const P = new Uint16Array(view(0)), N = new Int16Array(view(1)), A = new Uint8Array(view(2)), B = new Int16Array(view(3)), C = new Uint8Array(view(4)), F = new Int16Array(view(5));
  const pos = new Float32Array(n * 3), s = node.scale[0] / 65535, t = node.translation as number[];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[i * 4 + k] * s + t[k];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true));
  g.setAttribute('aA', new THREE.BufferAttribute(A, 4, false));
  g.setAttribute('aB', new THREE.BufferAttribute(B, 4, true));
  g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true));
  g.setAttribute('aF', new THREE.BufferAttribute(F, 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(view(6)), 1));
  g.computeBoundingSphere(); g.boundingSphere!.radius += 0.06;
  const zones = ex.zones as string[], anchors: BodyData['anchors'] = {};
  zones.forEach((z, zi) => {
    const c = new THREE.Vector3(); let w = 0, full = 0; // full: thickest point of this muscle, flat muscles never reach 255
    for (let i = 0; i < n; i++) if (A[i * 4] === zi && pos[i * 3] > 0) { full = Math.max(full, A[i * 4 + 1]); const k = (A[i * 4 + 1] / 255) ** 4; c.x += pos[i * 3] * k; c.y += pos[i * 3 + 1] * k; c.z += pos[i * 3 + 2] * k; w += k; }
    if (!w) return; c.divideScalar(w);
    let best = 1e9, bi = 0;
    for (let i = 0; i < n; i++) if (A[i * 4] === zi && pos[i * 3] > 0 && A[i * 4 + 1] >= full * 0.66) { const d = (pos[i * 3] - c.x) ** 2 + (pos[i * 3 + 1] - c.y) ** 2 + (pos[i * 3 + 2] - c.z) ** 2; if (d < best) { best = d; bi = i; } }
    anchors[z] = { p: new THREE.Vector3(pos[bi * 3], pos[bi * 3 + 1], pos[bi * 3 + 2]), n: new THREE.Vector3(N[bi * 4], N[bi * 4 + 1], N[bi * 4 + 2]).normalize() };
  });
  return { geometry: g, zones, height: ex.height, anchors };
}

export const SW = 0.035, GR = 1.2, FB = 0.4, CLOTH = 0.02;
/** displacement factor: below the pivot a zone gets thinner, above it grows */
export const swellOf = (t: number) => -0.3 + 1.3 * Math.pow(Math.max(0, Math.min(1, t)), 0.8);

/** One hue, dark to vivid: slate when untrained, Hevy blue (#008CFF) at full size, so the most trained muscle is the brightest. */
export const RAMP = ['#3B4048', '#2A527F', '#1272CC', '#0A93FF'];
const ramp = RAMP.map(c => new THREE.Color(c));
export function heat(t: number, out = new THREE.Color()) {
  const x = Math.min(2.9999, Math.max(0, t) * 3), i = Math.floor(x);
  return out.copy(ramp[i]).lerp(ramp[i + 1], x - i);
}

/** Real sculpted vertices in metres, for the statue. `thicken` (metres) is added on hands only. */
export function sculpted(d: BodyData, values: Record<string, number>, thicken = 0) {
  const g = d.geometry, P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal'), A = g.getAttribute('aA').array as Uint8Array, B = g.getAttribute('aB').array as Int16Array, k = d.zones.map((z, i) => i ? swellOf(values[z] ?? 0) : 0), out = new Float32Array(P.length);
  for (let i = 0, n = P.length / 3; i < n; i++) { const e = Math.max(-1, B[i * 4] / 32767) * SW * k[A[i * 4]] + (A[i * 4 + 3] / 255) * thicken; out[i * 3] = P[i * 3] + N.getX(i) * e; out[i * 3 + 1] = P[i * 3 + 1] + N.getY(i) * e; out[i * 3 + 2] = P[i * 3 + 2] + N.getZ(i) * e; }
  return { positions: out, index: g.getIndex()!.array as Uint32Array };
}
export type Look = 'athlete' | 'anatomy' | 'stone' | 'bronze';
export class Body {
  readonly group = new THREE.Group();
  mesh!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  data!: BodyData;
  private u = {
    uZ: { value: Array.from({ length: 18 }, () => new THREE.Vector4(0.2, 0.2, 0.2, 0)) },
    uSculpt: { value: 1 }, uAnat: { value: 0 }, uHeat: { value: 1 }, uSel: { value: new THREE.Vector2(-1, -1) }, uDim: { value: 0 },
    uBase: { value: new THREE.Color('#b3b5b9') }, uClothC: { value: new THREE.Color('#141416') }, uCloth: { value: 1 }, uStone: { value: 0 }, uFace: { value: 0 }, uPrint: { value: null as THREE.Texture | null },
  };
  private cur = new Float32Array(18).fill(0); private goal = new Float32Array(18).fill(0);
  private goals = { sculpt: 1, anat: 0, dim: 0, heat: 1 };
  look: Look = 'athlete'; private head: Head = BARE; private extras: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []; private turn = 0;
  /** flat piece of cloth between the thighs, in the shade: without it one sees through the shorts */
  private gusset = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0a0a0b', side: THREE.DoubleSide }));

  async load(sex: Sex, head: Head = BARE) {
    const n = ++this.turn, { data: d, pieces } = await dressed(sex, head); if (n !== this.turn) return this; this.data = d; this.head = head; this.u.uFace.value = d.skin ? 1 : 0; this.u.uPrint.value = d.skin?.texture ?? null;
    if (!this.mesh) {
      this.mesh = new THREE.Mesh(d.geometry, this.material()); this.mesh.castShadow = this.mesh.receiveShadow = true;
      this.mesh.customDepthMaterial = this.depth(); this.group.add(this.mesh, this.gusset);
    } else this.mesh.geometry = d.geometry;
    const h = d.height, m = sex === 'male', lo = m ? 0.459 : 0.47, hi = 0.508; this.gusset.position.set(0, (lo + hi) / 2 * h, m ? -0.09 : -0.065); this.gusset.scale.set(0.045, (hi - lo) * h, 1);
    this.extras.forEach(m => { this.group.remove(m); m.material.dispose(); });
    this.extras = pieces.map(({ name, geometry }) => { const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true })); m.name = name; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }); this.dress(); this.push();
    return this;
  }
  /** hair, beard and glasses follow the finish of the body */
  private dress() { const s = this.look === 'stone' || this.look === 'bronze'; for (const m of this.extras) { const g = m.name === 'square' || m.name === 'round'; m.material.metalness = this.look === 'bronze' ? 0.9 : 0; m.material.roughness = this.look === 'bronze' ? 0.42 : s ? 0.78 : g ? 0.3 : 0.55; } }
  refresh() { this.mesh.material.needsUpdate = true; this.extras.forEach(m => { m.material.needsUpdate = true; }); }
  /** values per zone, 0..1 relative to the chosen reference */
  setValues(v: Record<string, number>, instant = false) {
    this.data.zones.forEach((z, i) => { this.goal[i] = v[z] ?? 0; if (instant) this.cur[i] = this.goal[i]; });
    if (instant) this.push();
  }
  /** small multiples: one set of values per frame, drawn with the same mesh. They grow one after the other. */
  private grid: { cur: Float32Array<ArrayBufferLike>; goal: Float32Array<ArrayBufferLike>; wait: number }[] = [];
  setGrid(l: Record<string, number>[] | null, instant = false) { const old = this.grid; this.grid = (l ?? []).map((v, k) => { const goal = Float32Array.from(this.u.uZ.value, (_, i) => v[this.data.zones[i]] ?? 0); return { goal, cur: instant ? goal.slice() : old[k]?.cur ?? new Float32Array(18), wait: instant || old[k] ? 0 : k * 0.07 }; }); }
  /** put on the values of one frame before drawing it; no argument: back to the body itself */
  wear(k?: number) { this.push(k === undefined ? this.cur : this.grid[k]?.cur ?? this.cur); }
  value(zone: string) { return this.cur[this.data.zones.indexOf(zone)] ?? 0; }
  setSculpt(on: boolean, instant = false) { this.goals.sculpt = on ? 1 : 0; if (instant) this.u.uSculpt.value = this.goals.sculpt; }
  get sculpt() { return this.u.uSculpt.value; }
  /** one or two muscles stay lit, the rest goes dark */
  select(z: string | string[] | null) { const l = z === null ? [] : [z].flat(); if (l.length) this.u.uSel.value.set(...l.concat(l).slice(0, 2).map(x => this.data.zones.indexOf(x)) as [number, number]); this.goals.dim = l.length ? 1 : 0; }
  setLook(l: Look, instant = false) {
    this.look = l; this.goals.anat = l === 'anatomy' ? 1 : 0; this.goals.heat = l === 'stone' || l === 'bronze' ? 0 : 1; this.u.uCloth.value = 1; this.u.uStone.value = l === 'stone' || l === 'bronze' ? 1 : 0;
    this.u.uBase.value.set(l === 'bronze' ? '#8a5a35' : l === 'stone' ? '#d8d3ca' : '#b3b5b9');
    const m = this.mesh.material; m.metalness = l === 'bronze' ? 0.9 : 0; m.roughness = l === 'bronze' ? 0.42 : l === 'stone' ? 0.78 : 0.58;
    this.dress(); this.tint(); if (instant) { this.u.uAnat.value = this.goals.anat; this.u.uHeat.value = this.goals.heat; }
  }
  /** returns true while something is still moving */
  update(dt: number, reduced = false) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 9); let moving = false;
    for (let i = 0; i < 18; i++) { const d = this.goal[i] - this.cur[i]; if (Math.abs(d) > 1e-4) { this.cur[i] += d * k; moving = true; } }
    for (const f of this.grid) { if ((f.wait -= dt) > 0) { moving = true; continue; } for (let i = 0; i < 18; i++) { const d = f.goal[i] - f.cur[i]; if (Math.abs(d) > 1e-4) { f.cur[i] += d * (reduced ? 1 : k * 0.6); moving = true; } } }
    const ease = (u: { value: number }, g: number) => { const d = g - u.value; if (Math.abs(d) > 1e-3) { u.value += d * k; moving = true; } else u.value = g; };
    ease(this.u.uSculpt, this.goals.sculpt); ease(this.u.uAnat, this.goals.anat); ease(this.u.uDim, this.goals.dim); ease(this.u.uHeat, this.goals.heat);
    if (moving) this.push(); return moving;
  }
  private push(a: Float32Array<ArrayBufferLike> = this.cur) { const c = new THREE.Color(); this.u.uZ.value.forEach((v, i) => { heat(a[i], c); v.set(c.r, c.g, c.b, i ? swellOf(a[i]) : 0); }); this.tint(); }
  /** same cloth colour as the shader, from the glutes next to it */
  private tint() {
    const u = this.u, g = u.uZ.value[this.data.zones.indexOf('glutes')], c = this.gusset.material.color; this.gusset.visible = u.uAnat.value < 0.5;
    if (u.uStone.value) c.copy(u.uBase.value).multiplyScalar(0.93); else c.copy(u.uClothC.value).multiplyScalar(0.5).add(new THREE.Color(g.x, g.y, g.z).multiplyScalar(0.4 * u.uHeat.value));
    c.multiplyScalar((u.uStone.value ? 0.3 : 0.22) * (1 - 0.8 * u.uDim.value)); // shade between the thighs
    for (const m of this.extras) m.material.color.copy(u.uStone.value ? u.uBase.value : new THREE.Color(m.name === 'square' || m.name === 'round' ? '#0d0d0f' : TONES[this.head.tone])).multiplyScalar(1 - 0.8 * u.uDim.value);
  }

  /** sculpted surface position of a zone anchor, in world space */
  anchor(zone: string, side = 1) {
    const a = this.data.anchors[zone]; if (!a) return null;
    const v = a.p.clone().addScaledVector(a.n, 0.012 * Math.max(0, swellOf(this.value(zone))) * this.sculpt), n = a.n.clone(); v.x *= side; n.x *= side;
    return { p: this.group.localToWorld(v), n: n.transformDirection(this.group.matrixWorld) };
  }
  zoneAt(face: THREE.Face) { const a = this.mesh.geometry.getAttribute('aA'); const z = [face.a, face.b, face.c].map(i => a.getX(i)); return this.data.zones[z[0] === z[1] || z[0] === z[2] ? z[0] : z[1]]; }

  private vertex(s: { vertexShader: string; uniforms: Record<string, unknown> }) {
    Object.assign(s.uniforms, this.u);
    s.vertexShader = `attribute vec4 aA,aB,aC;attribute vec2 aF;attribute vec3 aU;varying vec3 vU;uniform vec4 uZ[18];uniform float uSculpt;uniform vec2 uSel;varying vec4 vA,vC;varying vec2 vF;varying vec3 vHeat;varying float vZone,vSel;\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `int zi=int(aA.x+.5);vec4 zz=uZ[zi];float sw=zz.w*uSculpt;vec3 objectNormal=normalize(normal-aB.yzw*${GR.toFixed(1)}*sw);
        #ifdef USE_TANGENT
        vec3 objectTangent=vec3(tangent.xyz);
        #endif
        vA=vec4(aA.x,aA.yzw/255.);vC=aC;vF=aF*${FB};vU=aU;vHeat=zz.rgb;vZone=aA.x;vSel=max(1.-step(.5,abs(aA.x-uSel.x)),1.-step(.5,abs(aA.x-uSel.y)));`)
      .replace('#include <begin_vertex>', `vec3 transformed=position+normal*aB.x*${SW}*uZ[int(aA.x+.5)].w*uSculpt;`);
  }
  private depth() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { this.vertex(s); }; return m; }
  private material() {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.58, metalness: 0, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#8892a6') });
    m.onBeforeCompile = s => {
      this.vertex(s);
      s.fragmentShader = `uniform float uAnat,uHeat,uDim,uCloth,uStone,uFace;uniform sampler2D uPrint;varying vec3 vU;uniform vec3 uBase,uClothC;varying vec4 vA,vC;varying vec2 vF;varying vec3 vHeat;varying float vZone,vSel;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
      float fibre(vec2 p){float w=max(length(dFdx(p)),length(dFdy(p)));float a=vn(p*260.),b=vn(p*620.+7.),c=vn(p*95.+3.);return .5+(c-.5)*.55*smoothstep(1.,.3,w*95.)+(a-.5)*.75*smoothstep(1.,.3,w*260.)+(b-.5)*.45*smoothstep(1.,.3,w*620.);}
      vec3 slope(vec3 p,vec3 n,float hx,float hy,float fd){vec3 sx=dFdx(p),sy=dFdy(p);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);d*=fd;return normalize(abs(d)*n-sign(d)*(hx*r1+hy*r2));}
      vec3 bump(vec3 p,vec3 n,float h,float k,float fd){vec3 sx=dFdx(p),sy=dFdy(p);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);d*=fd;vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k;return normalize(abs(d)*n-g);}
      ` + s.fragmentShader
        .replace('#include <color_fragment>', `
        float belly=vA.y,edge=vA.z,occ=vC.x,cav=vC.y*2.-1.,cd=(vC.z*2.-1.)*${CLOTH};
        float cl=smoothstep(-.5,.5,cd/max(fwidth(cd),1e-6))*uCloth*(1.-uAnat);
        float isZ=step(.5,vZone);float fb=fibre(vF);
        vec3 ath=mix(uBase,vHeat,uHeat*isZ*smoothstep(0.,.17,belly)*(.70+.30*belly));
        ath*=1.-.38*max(cav,0.)+.16*max(-cav,0.);
        float rim=smoothstep(0.,.10,belly);vec3 tendon=mix(uBase*.62,vec3(.62,.58,.52),rim);vec3 ana=mix(vHeat*.92+vec3(.03,.035,.045),tendon,(1.-smoothstep(.10,.55,belly))*.62)*mix(1.,mix(.62,1.22,fb),rim);ana*=mix(.34,1.,smoothstep(.0,.75,edge));ana=mix(uBase*.62,ana,isZ);ana*=1.-.35*max(cav,0.);
        vec3 col=mix(ath,ana,uAnat);
        vec3 fab=mix(uClothC,uClothC*.5+vHeat*.40,uHeat*isZ*smoothstep(.0,.12,belly)*.9);fab=mix(fab,uBase*.93,uStone);fab*=.94+.12*step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)*.25))*(1.-uStone);
        col=mix(col,fab,cl);
        if(uFace>.5&&vU.z>.001)col*=mix(1.,pow(texture2D(uPrint,vU.xy).r*${FULL.toFixed(1)},2.2),vU.z*mix(1.,.35,uStone));
        float sw_=max(fwidth(vSel),.02);float sel=smoothstep(.5-sw_,.5+sw_,vSel);col=mix(col,mix(vec3(dot(col,vec3(.3,.6,.1))),col,.45)*.20,(1.-sel*smoothstep(0.,.05,edge)*smoothstep(.0,.07,belly))*uDim);float ew=max(fwidth(edge),.004);float line=sel*uDim*smoothstep(.04,.12,belly)*smoothstep(.02,.02+ew*2.,edge)*(1.-smoothstep(.09,.09+ew*2.,edge));col=mix(col,vec3(1.),line);
        diffuseColor.rgb=col;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;roughnessFactor=mix(roughnessFactor,.44,uAnat*smoothstep(.1,.6,belly));roughnessFactor=mix(roughnessFactor,.9,cl*(1.-uStone));`)
        .replace('#include <normal_fragment_maps>', `
        {float amp=mix(.00010*isZ*belly*(1.-cl)*(1.-uStone),.00042*isZ,uAnat);normal=bump(-vViewPosition,normal,fb,amp,faceDirection);}
        if(uFace>.5&&vU.z>.001){vec2 g=(texture2D(uPrint,vU.xy).gb*255.-127.5)/63.5*vU.z*mix(1.,1.5,uStone);vec2 mx=dFdx(vU.xy)*vec2(.16,-.21),my=dFdy(vU.xy)*vec2(.16,-.21);normal=slope(-vViewPosition,normal,dot(g,mx),dot(g,my),faceDirection);}`)
        .replace('#include <aomap_fragment>', `
        float ao=mix(1.,occ,.92);reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.45,1.,smoothstep(0.,.75,occ));reflectedLight.directSpecular*=mix(.2,1.,smoothstep(.1,.8,occ));`);
    };
    return m;
  }
}
