import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('conv/bentley_s.glb'),r=d.getRoot();
/* Optiques d'origine du modèle : verre transparent devant les pièces internes, rien n'est ajouté. */
for(const m of r.listMaterials()){const n=m.getName();
  if(n==='headlight')m.setName('headlightglass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.14]).setBaseColorTexture(null);
  else if(n==='matse')m.setName('optique_anneau').setBaseColorFactor([.72,.74,.78,1]).setMetallicFactor(.6).setRoughnessFactor(.12);
  else if(n==='lights')m.setName('optique_led').setBaseColorFactor([.8,.82,.86,1]).setMetallicFactor(.3).setRoughnessFactor(.21);
  else if(n==='taillight')m.setBaseColorFactor([.22,0,0,1]).setMetallicFactor(.2);}
/* Matières : métal poli, métal satiné, métal brossé au lieu d'un aspect plastique uniforme. */
for(const m of r.listMaterials()){const n=m.getName();
  if(/^rim_/.test(n))m.setBaseColorFactor([.62,.64,.68,1]).setMetallicFactor(1).setRoughnessFactor(n.endsWith('FF')?.14:.1);
  else if(n==='silver')m.setBaseColorFactor([.5,.52,.55,1]).setMetallicFactor(1).setRoughnessFactor(.22);
  else if(/^metal_satin/.test(n))m.setMetallicFactor(.95).setRoughnessFactor(.3);
  else if(/brushed/.test(n))m.setBaseColorFactor([.035,.036,.04,1]).setMetallicFactor(.9).setRoughnessFactor(.34);
  else if(/^leather|^ID0|^cloth/.test(n))m.setMetallicFactor(0).setRoughnessFactor(.6);}
await io.write('conv/bentley_t.glb',d);
