import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),d=await io.read('conv/r8.glb');let i=0;
for(const m of d.getRoot().listMaterials()){const n=m.getName();m.setRoughnessFactor(.3+(i++)*.001);
if(n==='light'||n==='glass_projector')m.setName('headlight_'+n).setBaseColorFactor([.6,.65,.7,1]);
else if(/^tail_light_red/.test(n))m.setName('taillight_'+n.slice(-1)).setBaseColorFactor([.2+i*.001,0,0,1]);
else if(n==='glass_lamp')m.setName('headlightglass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.3]);
else if(n==='glass_window')m.setName('glass').setAlphaMode('BLEND').setBaseColorFactor([0,0,0,.4]);}
await io.write('conv/r8_s.glb',d);
