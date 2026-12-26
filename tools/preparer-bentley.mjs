import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('conv/bentley_s.glb'),r=d.getRoot();
const tex=f=>d.createTexture(f).setImage(fs.readFileSync(f)).setMimeType('image/png');
const zones={headlight:[tex('opt_av.png'),.45,.33,.63,.16],taillight:[tex('opt_ar.png'),.24,.51,.74,.08]};
for(const n of r.listNodes()){const me=n.getMesh();if(!me)continue;const M=n.getWorldMatrix();for(const p of me.listPrimitives()){const z=zones[p.getMaterial().getName()];if(!z)continue;
  const a=p.getAttribute('POSITION'),uv=new Float32Array(a.getCount()*2),v=[0,0,0];for(let i=0;i<a.getCount();i++){a.getElement(i,v);const X=M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],Y=M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13];uv[2*i]=(Math.abs(X)-z[1])/z[2];uv[2*i+1]=(z[3]-Y)/z[4];}
  p.setAttribute('TEXCOORD_0',d.createAccessor().setType('VEC2').setArray(uv).setBuffer(r.listBuffers()[0]));p.getMaterial().setBaseColorTexture(z[0]).setBaseColorFactor([1,1,1,1]).setMetallicFactor(.2);}}
/* Matières : métal poli, métal satiné, métal brossé au lieu d'un aspect plastique uniforme. */
for(const m of r.listMaterials()){const n=m.getName();
  if(/^rim_/.test(n))m.setBaseColorFactor([.62,.64,.68,1]).setMetallicFactor(1).setRoughnessFactor(n.endsWith('FF')?.14:.1);
  else if(n==='silver')m.setBaseColorFactor([.5,.52,.55,1]).setMetallicFactor(1).setRoughnessFactor(.22);
  else if(/^metal_satin/.test(n))m.setMetallicFactor(.95).setRoughnessFactor(.3);
  else if(/brushed/.test(n))m.setBaseColorFactor([.035,.036,.04,1]).setMetallicFactor(.9).setRoughnessFactor(.34);
  else if(/^leather|^ID0|^cloth/.test(n))m.setMetallicFactor(0).setRoughnessFactor(.6);}
await io.write('conv/bentley_t.glb',d);
