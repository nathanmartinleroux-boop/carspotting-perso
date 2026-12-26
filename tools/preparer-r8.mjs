import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('conv/r8.glb'),r=d.getRoot();let i=0;
const Z=JSON.parse(fs.readFileSync('r8_zones.json'));
const tex=f=>d.createTexture(f).setImage(fs.readFileSync(f)).setMimeType('image/png');
const verre={av:d.createMaterial('headlight').setRoughnessFactor(.06).setMetallicFactor(.2).setBaseColorTexture(tex('r8_av.png')),
             ar:d.createMaterial('taillight').setRoughnessFactor(.08).setMetallicFactor(.2).setBaseColorTexture(tex('r8_ar.png'))};
for(const m of r.listMaterials()){const n=m.getName();if(n==='headlight'||n==='taillight')continue;m.setRoughnessFactor(.3+(i++)*.001);
 if(n==='light'||n==='glass_projector'||n==='tail_light_red_2'||n==='tail_light_red_3')m.setName('fond_'+n).setBaseColorFactor([.012+i*.0002,.012,.014,1]);
 else if(n==='tail_light_red_1')m.setName('taillight_haut').setBaseColorFactor([.2,0,0,1]);
 else if(n==='glass_window')m.setName('glass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.4]);}
for(const node of r.listNodes()){const me=node.getMesh();if(!me)continue;const M=node.getWorldMatrix();
 for(const p of me.listPrimitives()){if(p.getMaterial().getName()!=='glass_lamp')continue;
  const a=p.getAttribute('POSITION'),ix=p.getIndices(),v=[0,0,0],W=i=>{a.getElement(i,v);return [0,1,2].map(k=>M[k]*v[0]+M[4+k]*v[1]+M[8+k]*v[2]+M[12+k])};
  const lots={av:[],ar:[]};for(let t=0;t<ix.getCount();t+=3){const tri=[0,1,2].map(j=>ix.getScalar(t+j));lots[W(tri[0])[2]>-22?'av':'ar'].push(...tri)}
  for(const [c,l] of Object.entries(lots)){if(!l.length)continue;const z=Z[c],uv=new Float32Array(a.getCount()*2);
   for(let i=0;i<a.getCount();i++){const q=W(i);uv[2*i]=(Math.abs(q[0]-z[4])-z[0])/z[1];uv[2*i+1]=(z[2]-q[1])/z[3]}
   me.addPrimitive(p.clone().setMaterial(verre[c]).setAttribute('TEXCOORD_0',d.createAccessor().setType('VEC2').setArray(uv).setBuffer(r.listBuffers()[0])).setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(l)).setBuffer(r.listBuffers()[0])))}
  p.dispose();}}
await io.write('conv/r8_s.glb',d);
