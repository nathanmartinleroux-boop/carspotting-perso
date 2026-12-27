/* Textures de la Diablo : agrandissement Lanczos + accentuation légère (aucun motif ajouté). */
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';import sharp from 'sharp';
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [src,dst]=process.argv.slice(2),d=await io.read(src);
for(const t of d.getRoot().listTextures()){const [w,h]=t.getSize(),f=Math.max(w,h)>=512?2:4;
  const out=await sharp(Buffer.from(t.getImage())).resize(w*f,h*f,{kernel:'lanczos3'}).sharpen({sigma:f*.55,m1:.6,m2:1.6}).webp({quality:93,alphaQuality:100}).toBuffer();
  t.setImage(new Uint8Array(out)).setMimeType('image/webp');}
await io.write(dst,d);
