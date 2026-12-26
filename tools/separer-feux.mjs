import {NodeIO,getBounds} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function faire(entree,sortie,regles,renommer){
  const d=await io.read(entree),r=d.getRoot(),b=getBounds(r.listScenes()[0]);
  const k=b.max[2]-b.min[2]>b.max[0]-b.min[0]?2:0,c=(b.max[k]+b.min[k])/2,e=2/(b.max[k]-b.min[k]);
  const mats={};const mat=(n,base)=>mats[n]??=base.clone().setName(n);
  const faits=new Set();
  for(const node of r.listNodes()){const mesh=node.getMesh();if(!mesh||faits.has(mesh))continue;faits.add(mesh);const M=node.getWorldMatrix();
    for(const p of mesh.listPrimitives()){const m=p.getMaterial(),regle=m&&regles[m.getName()];if(!regle)continue;
      const pos=p.getAttribute('POSITION'),idx=p.getIndices(),n=idx?idx.getCount():pos.getCount(),lots={},v=[0,0,0];
      for(let t=0;t<n;t+=3){const tri=[0,1,2].map(j=>idx?idx.getScalar(t+j):t+j);let X=0,Y=0,L=0;for(const i of tri){pos.getElement(i,v);L+=(M[2-k]*v[0]+M[4+2-k]*v[1]+M[8+2-k]*v[2]+M[14-k])*e/3;X+=((M[k]*v[0]+M[4+k]*v[1]+M[8+k]*v[2]+M[12+k])-c)*e/3;Y+=((M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13])-b.min[1])*e/3}
        (lots[regle(X,Y,L)]??=[]).push(...tri);}
      for(const [nom,l] of Object.entries(lots)){const q=p.clone().setMaterial(nom===m.getName()?m:mat(nom,m)).setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(l)).setBuffer(r.listBuffers()[0]));mesh.addPrimitive(q)}
      console.log(m.getName(),Object.entries(lots).map(([a,l])=>a+':'+l.length/3).join(' '));p.dispose();}}
  renommer(r.listMaterials());
  await io.write(sortie,d);
}
const verre=m=>m.setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.4]).setBaseColorTexture(null).setEmissiveFactor([0,0,0]);
await faire('conv/porsche_p.glb','conv/porsche_s.glb',{Light0031Mtl:(X)=>X>.6?'headlight':X<-.6?'taillight':'Light0031Mtl'},(l)=>{for(const m of l){if(m.getName()==='headlight')m.setRoughnessFactor(.11);if(m.getName()==='taillight')m.setRoughnessFactor(.12)}});
await faire('conv/bentley.glb','conv/bentley_s.glb',{},(l)=>{for(const m of l){const n=m.getName();
  if(n==='windowz')m.setName('headlight').setBaseColorFactor([.55,.6,.66,1]).setRoughnessFactor(.08);
  else if(n==='rearglassred')m.setName('taillight').setBaseColorFactor([.22,0,0,1]).setRoughnessFactor(.12);
  else if(n==='windowc'||n==='gls_window')verre(m.setName('glass'));
  else if(n==='carpaint_Matt')m.setName('jante').setBaseColorFactor([.05,.05,.055,1]).setMetallicFactor(.9).setRoughnessFactor(.3);
  else if(/^tire_/.test(n))m.setName('tire_'+n).setBaseColorFactor([.012,.012,.012,1]);
  else if(/^gls_colored/.test(n))m.setName('reflecteur').setBaseColorFactor([.12,0,0,1]);}});
await faire('conv/p1b.glb','conv/p1_s.glb',{},(l)=>{for(const m of l){const n=m.getName(),[r,g]=m.getBaseColorFactor();
  if(n==='Материал.033'||n==='Материал.031')m.setName('headlight').setBaseColorFactor([.6,.65,.7,1]).setRoughnessFactor(.09);
  else if(n==='Материал.004')verre(m.setName('headlightglass'));
  else if(n==='Материал.030')m.setName('taillight').setBaseColorFactor([.2,0,0,1]).setRoughnessFactor(.14);
  else if(n==='Материал.011'||n==='Материал.018')verre(m.setName('glass'));
  else if(n==='Материал.001'||n==='Материал.017')m.setName('paint_caisse').setBaseColorTexture(null).setBaseColorFactor([.045,.05,.058,1]);
  else if(r>.25&&r<.35&&g===0)m.setName('paint_accent').setBaseColorFactor([.45,.62,.01,1]);}});
/* Alfa 33 Stradale : modèle livré blanc, matières colorées ici (les textures d'ombrage sont conservées). */
const teintes={forMayaAOlambert17:['paint_rouge',[.36,.004,.006],.2,.3],forMayaAOmi_car_paint_phen2:['jante',[.55,.56,.58],.9,.32],forMayaAOphong2:['tire_alfa',[.012,.012,.012],0,.92],
  Chrome:['chrome',[.6,.62,.65],1,.12],Chrome_2:['chrome_2',[.5,.52,.55],1,.2],forMayaAOblinn11:['chrome_3',[.45,.46,.48],1,.25],forMayaAOGrill2:['calandre',[.25,.26,.28],.9,.35],
  forMayaAOlambert16:['noir_mat',[.015,.015,.016],.1,.7],forMayaAOlambert15:['echappement',[.22,.22,.23],.9,.4],forMayaAOphong5:['interieur',[.03,.02,.016],0,.6],forMayaAOblinn9:['interieur_2',[.04,.025,.018],0,.55],forMayaAOblinn6:['meca',[.18,.18,.2],.8,.4],
  lamp1:['headlight',[.7,.68,.6],.3,.08],forMayaAOrear_lights:['taillight',[.22,0,0],.2,.14],forMayaAOfrontLights:['phare',[.7,.68,.6],.3,.08]};
await faire('conv/alfa_p.glb','conv/alfa_s.glb',{mafina2hdrilambert9:(X,Y)=>X>.55&&Y<.45?'headlightglass':'glass',forMayaAOfrontLights:(X,Y,L)=>Math.abs(L)>.37?'clignotant':'forMayaAOfrontLights'},(l)=>{for(const m of l){const n=m.getName();
  if(n==='glass')verre(m);
  else if(n==='headlightglass')m.setAlphaMode('BLEND').setBaseColorTexture(null).setBaseColorFactor([0,0,0,.2]);
  else if(n==='clignotant')m.setAlphaMode('OPAQUE').setBaseColorFactor([.5,.16,.01,1]).setMetallicRoughnessTexture(null).setRoughnessFactor(.16);
  else if(teintes[n]){const [nom,c,me,ru]=teintes[n];m.setName(nom).setAlphaMode('OPAQUE').setBaseColorFactor([...c,1]).setMetallicFactor(me).setRoughnessFactor(ru).setMetallicRoughnessTexture(null);if(n==='lamp1')m.setAlphaMode('OPAQUE')}}});
