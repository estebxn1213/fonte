// Simplifie, quantifie et ecrit un glTF binaire (KHR_mesh_quantization + EXT_meshopt_compression)
import fs from'node:fs';import{MeshoptSimplifier as S,MeshoptEncoder as E}from'meshoptimizer';
const[,,src,out,tris='120000']=process.argv;await S.ready;await E.ready;
const meta=JSON.parse(fs.readFileSync(src+'.json'));const rd=(f,T)=>{const b=fs.readFileSync(f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const V=rd(src+'.v.bin',Float32Array),I=rd(src+'.i.bin',Uint32Array),K=20,n=meta.n;
// colonnes : P3 N3 zone belly edge sw g3 occ cav cloth fib2 thin unit
const pos=new Float32Array(n*3),at=new Float32Array(n*7);
for(let i=0;i<n;i++){const o=i*K;pos.set(V.subarray(o,o+3),i*3);at.set([V[o+3],V[o+4],V[o+5],V[o+13],V[o+14]*.5,V[o+8],Math.max(-1,Math.min(1,V[o+15]/.01))],i*7)}
const[idx,err]=S.simplifyWithAttributes(I,pos,3,at,7,[.55,.55,.55,.12,.10,.10,.25],null,tris*3,.02,[]);
// reindexation compacte dans l'ordre du cache
const src0=idx.slice(),tmp=idx.slice();const[remap,m]=E.reorderMesh(tmp,true,true);
const ord=new Uint32Array(m);for(let i=0;i<n;i++)if(remap[i]!==0xffffffff)ord[remap[i]]=i;
const R=tmp; // reorderMesh ecrit deja les nouveaux indices
let ok=true;for(let i=0;i<R.length;i++)if(R[i]>=m){ok=false;break}if(!ok)throw Error('indices');
const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(let j=0;j<m;j++)for(let k=0;k<3;k++){const v=pos[ord[j]*3+k];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)}const sc=Math.max(...max.map((v,k)=>v-min[k]));
const c8=v=>Math.round(Math.max(0,Math.min(1,v))*255),s16=v=>Math.round(Math.max(-1,Math.min(1,v))*32767),n12=v=>Math.round(Math.max(-1,Math.min(1,v))*1023)*32;
const P=new Uint16Array(m*4),N=new Int16Array(m*4),A=new Uint8Array(m*4),B=new Int16Array(m*4),C=new Uint8Array(m*4),F=new Int16Array(m*2);const SW=.035,G=1.2,FB=.4;let gm=0;
for(let j=0;j<m;j++){const o=ord[j]*K,v=k=>V[o+k];for(let k=0;k<3;k++)P[j*4+k]=Math.round((v(k)-min[k])/sc*65535);
for(let k=0;k<3;k++)N[j*4+k]=n12(v(3+k));A.set([v(6),c8(v(7)),c8(v(8)),c8(v(18))],j*4);
gm=Math.max(gm,Math.hypot(v(10),v(11),v(12)));B.set([s16(v(9)/SW),s16(v(10)/G),s16(v(11)/G),s16(v(12)/G)],j*4);
C.set([c8(v(13)),c8(v(14)*.5+.5),c8(v(15)/.02*.5+.5),v(19)],j*4);F.set([s16(v(16)/FB),s16(v(17)/FB)],j*2)}
const chunks=[];let off=0;const bv=[],push=(u8,o)=>{const pad=(4-u8.length%4)%4;chunks.push(Buffer.from(u8),Buffer.alloc(pad));bv.push(o(off,u8.length));off+=u8.length+pad};let raw=0;
const attr=(arr,stride)=>{const b=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);const r0=raw;raw+=b.length;push(E.encodeVertexBuffer(b,m,stride),(o,l)=>({buffer:1,byteOffset:r0,byteLength:b.length,byteStride:stride,target:34962,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:o,byteLength:l,byteStride:stride,count:m,mode:'ATTRIBUTES'}}}))};
attr(P,8);attr(N,8);attr(A,4);attr(B,8);attr(C,4);attr(F,4);{const b=new Uint8Array(R.buffer,R.byteOffset,R.byteLength),r0=raw;raw+=b.length;push(E.encodeIndexBuffer(b,R.length,4),(o,l)=>({buffer:1,byteOffset:r0,byteLength:b.length,target:34963,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:o,byteLength:l,byteStride:4,count:R.length,mode:'TRIANGLES'}}}))}
const ac=(b,ct,t,norm,x={})=>({bufferView:b,componentType:ct,type:t,count:t==='SCALAR'?R.length:m,...(norm?{normalized:true}:{}),...x});const q=max.map((v,k)=>Math.round((v-min[k])/sc*65535)/65535);
const js={asset:{version:'2.0',generator:'Fonte body pipeline',copyright:'CC BY-SA 4.0. Body: MakeHuman (CC0). Muscle regions: Z-Anatomy, BodyParts3D, fitmitwith-anatomy-atlas.'},extensionsUsed:['KHR_mesh_quantization','EXT_meshopt_compression'],extensionsRequired:['KHR_mesh_quantization','EXT_meshopt_compression'],scene:0,scenes:[{nodes:[0]}],
nodes:[{mesh:0,name:'body',scale:[sc,sc,sc],translation:min,extras:{zones:meta.zones,height:meta.height,swell:SW,grad:G,fib:FB,cloth:.02}}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,_A:2,_B:3,_C:4,_F:5},indices:6}]}],
accessors:[ac(0,5123,'VEC3',1,{min:[0,0,0],max:q}),ac(1,5122,'VEC3',1),ac(2,5121,'VEC4',0),ac(3,5122,'VEC4',1),ac(4,5121,'VEC4',0),ac(5,5122,'VEC2',1),ac(6,5125,'SCALAR')],bufferViews:bv,buffers:[{byteLength:off},{byteLength:raw,extensions:{EXT_meshopt_compression:{fallback:true}}}]};
let j=Buffer.from(JSON.stringify(js));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const bin=Buffer.concat(chunks);const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+bin.length,8);h.writeUInt32LE(j.length,12);h.write('JSON',16);const h2=Buffer.alloc(8);h2.writeUInt32LE(bin.length,0);h2.write('BIN\0',4);
fs.writeFileSync(out,Buffer.concat([h,j,h2,bin]));console.log(out,'sommets',m,'triangles',R.length/3,'erreur',err.toFixed(5),'grad max',gm.toFixed(2),(fs.statSync(out).size/1e6).toFixed(2)+' Mo');
