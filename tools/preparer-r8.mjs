import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('conv/r8.glb');let i=0;
for(const m of d.getRoot().listMaterials()){const n=m.getName();m.setRoughnessFactor(.3+(i++)*.001);
if(n==='light'||n==='glass_projector')m.setName('headlight_'+n).setBaseColorFactor([.6,.65,.7,1]);
else if(/^tail_light_red/.test(n))m.setName('taillight_'+n.slice(-1)).setBaseColorFactor([.2+i*.001,0,0,1]);
else if(n==='glass_lamp')m.setName('headlightglass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.3]);
else if(n==='glass_window')m.setName('glass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.4]);}
/* Matières différenciées (couleurs du modèle inchangées) : chromes, jantes, plastiques, intérieur. */
const R={chrome:[1,.08],rims_1:[1,.22],Aluminium_1:[1,.28],Aluminum_2:[1,.34],metal_1:[1,.32],metal_2:[.9,.42],black_gloss:[0,.07],black_matt:[0,.72],grille:[.3,.55],
  trim:[0,.6],interior_roof:[0,.92],interior_1:[0,.8],interior_2:[0,.7],tyre:[0,.92],headlight_light:[.9,.1],headlight_glass_projector:[.4,.06],glass:[0,.02],headlightglass:[0,.02]};
for(const m of d.getRoot().listMaterials()){const r=R[m.getName()];if(r)m.setMetallicFactor(r[0]).setRoughnessFactor(r[1]+Math.random()*1e-4);}
await io.write('conv/r8_s.glb',d);
