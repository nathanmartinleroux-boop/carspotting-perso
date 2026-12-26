import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const [, , e, s] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(e);
/* Retire les plaques plates (sol, ombre de présentation). */
for (const n of doc.getRoot().listNodes()) {
  const mesh = n.getMesh(); if (!mesh) continue; const M = n.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const a = p.getAttribute("POSITION"), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], v = [0, 0, 0];
    for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) { const x = M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } }
    const d = hi.map((x, k) => x - lo[k]), nom = p.getMaterial()?.getName() || "";
    if (/^(floor|ground|shadow)/i.test(nom) || (d[1] < .01 * Math.max(d[0], d[2]) && Math.min(d[0], d[2]) > .3 * Math.max(d[0], d[2]))) { console.log("écarté", nom); p.dispose(); }
  }
}
await io.write(s, doc);
