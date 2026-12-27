/* Ombrage de cavité précalculé (occlusion ambiante par sommet, écrite dans COLOR_0).
   Usage : node ao.mjs entree.glb sortie.glb   (à relancer après chaque préparation d'un modèle) */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import * as T from 'three';import {MeshBVH} from 'three-mesh-bvh';
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [src,dst]=process.argv.slice(2),d=await io.read(src),root=d.getRoot();
if(root.listAccessors().some(a=>a.getName()==='ao'))throw new Error('déjà précalculé : '+src);
const LAMPE=/light|lamp|phare|clignotant|feux|optique|LEDS?|Material\.00[59]$|Material\.010$/i;
const prims=[],tri=[];
for(const n of root.listNodes()){const me=n.getMesh();if(!me)continue;const w=new T.Matrix4().fromArray(n.getWorldMatrix()),nm=new T.Matrix3().getNormalMatrix(w);
  for(const p of me.listPrimitives()){const m=p.getMaterial(),a=p.getAttribute('POSITION'),an=p.getAttribute('NORMAL'),ix=p.getIndices(),v=[],P=[],N=[];
    for(let i=0;i<a.getCount();i++){P.push(new T.Vector3().fromArray(a.getElement(i,v)).applyMatrix4(w));N.push(an?new T.Vector3().fromArray(an.getElement(i,v)).applyMatrix3(nm).normalize():null);}
    const c=ix?ix.getCount():a.getCount(),I=[];for(let i=0;i<c;i++)I.push(ix?ix.getScalar(i):i);
    if(!an){const s=P.map(()=>new T.Vector3()),t=new T.Triangle(),f=new T.Vector3();for(let i=0;i+2<c;i+=3){t.set(P[I[i]],P[I[i+1]],P[I[i+2]]);t.getNormal(f).multiplyScalar(t.getArea());for(let k=0;k<3;k++)s[I[i+k]].add(f);}for(let i=0;i<N.length;i++)N[i]=s[i].normalize();}
    const verre=m.getAlphaMode()==='BLEND'||/glass|window|verre/i.test(m.getName());
    if(!verre)for(const i of I)tri.push(P[i].x,P[i].y,P[i].z);
    prims.push({p,P,N,verre,lampe:LAMPE.test(m.getName())});}}
const b=new T.Box3();for(const q of prims)for(const v of q.P)b.expandByPoint(v);
const s=b.getSize(new T.Vector3()),L=Math.max(s.x,s.z),portee=L*.065,eps=L*.0009,sol=b.min.y;
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tri,3));const bvh=new MeshBVH(g);
const R=+(process.env.RAYONS||40),dirs=[];for(let i=0;i<R;i++){const u=(i+.5)/R,phi=i*2.399963,r=Math.sqrt(u);dirs.push([r*Math.cos(phi),r*Math.sin(phi),Math.sqrt(1-u)]);}
const ray=new T.Ray(),t1=new T.Vector3(),t2=new T.Vector3(),cache=new Map();
function ao(P,N){const k=[P.x,P.y,P.z].map(x=>Math.round(x/L*3000))+'|'+[N.x,N.y,N.z].map(x=>Math.round(x*5));let r=cache.get(k);if(r!==undefined)return r;
  t1.set(Math.abs(N.y)<.9?0:1,Math.abs(N.y)<.9?1:0,0).cross(N).normalize();t2.crossVectors(N,t1);let occ=0;
  for(const [x,y,z] of dirs){ray.direction.set(0,0,0).addScaledVector(t1,x).addScaledVector(t2,y).addScaledVector(N,z).normalize();ray.origin.copy(P).addScaledVector(N,eps).addScaledVector(ray.direction,eps);
    const h=bvh.raycastFirst(ray,T.DoubleSide,0,portee);let o=h?1-(h.distance/portee)**2:0;
    if(ray.direction.y<0){const ds=(sol-ray.origin.y)/ray.direction.y;if(ds<portee*1.5)o=Math.max(o,.7);} occ+=o;}
  r=Math.max(.16,1-.95*occ/R);cache.set(k,r);return r;}
for(const q of prims){const n=q.P.length,old=q.p.getAttribute('COLOR_0'),out=new Uint8Array(n*4),v=[1,1,1,1];
  for(let i=0;i<n;i++){const k=q.verre||q.lampe?1:ao(q.P[i],q.N[i]);if(old){v[3]=1;old.getElement(i,v);}
    for(let c=0;c<3;c++)out[i*4+c]=Math.round(255*Math.min(1,(old?v[c]:1)*k));out[i*4+3]=old&&old.getType()==='VEC4'?Math.round(255*v[3]):255;}
  q.p.setAttribute('COLOR_0',d.createAccessor('ao').setType('VEC4').setArray(out).setNormalized(true).setBuffer(root.listBuffers()[0]));}
await io.write(dst,d);console.log(dst,cache.size,'points');
