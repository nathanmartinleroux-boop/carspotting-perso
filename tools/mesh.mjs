/* Allège un GLB en un fichier .bin compact : carrosserie simplifiée + arêtes à tracer.
   Usage : node mesh.mjs entree.glb sortie.bin  (dépendances : @gltf-transform/core, extensions, meshoptimizer) */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as S } from "meshoptimizer";
import fs from "fs";
await S.ready;
const [, , entree, sortie] = process.argv;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(entree);
const P = [], I = [];
for (const n of doc.getRoot().listNodes()) {
  const mesh = n.getMesh(); if (!mesh) continue;
  const M = n.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    if (p.getMode() !== 4 || /^(floor|ground|shadow)/i.test(p.getMaterial()?.getName() || "")) continue; /* sol de présentation */
    const a = p.getAttribute("POSITION"), base = P.length / 3, v = [0, 0, 0];
    for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) P.push(M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]); }
    /* Plaques plates (sol, ombre portée) : très fines en hauteur et larges. */
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = base * 3; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    const d = hi.map((x, k) => x - lo[k]);
    if (d[1] < .01 * Math.max(d[0], d[2]) && Math.min(d[0], d[2]) > .3 * Math.max(d[0], d[2])) { console.log("plaque écartée", p.getMaterial()?.getName(), d.map((x) => x.toFixed(2)).join()); P.length = base * 3; continue; }
    const ix = p.getIndices(), nb = ix ? ix.getCount() : a.getCount();
    for (let i = 0; i < nb; i++) I.push(base + (ix ? ix.getScalar(i) : i));
  }
}
/* Centrage, longueur = 2, grand axe sur x, sol en y = 0. */
const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
for (let i = 0; i < P.length; i++) { const k = i % 3; min[k] = Math.min(min[k], P[i]); max[k] = Math.max(max[k], P[i]); }
const long = max[0] - min[0] >= max[2] - min[2], e = 2 / Math.max(max[0] - min[0], max[2] - min[2]);
for (let i = 0; i < P.length; i += 3) {
  const x = (P[i] - (min[0] + max[0]) / 2) * e, y = (P[i + 1] - min[1]) * e, z = (P[i + 2] - (min[2] + max[2]) / 2) * e;
  P[i] = long ? x : z; P[i + 1] = y; P[i + 2] = long ? z : -x;
}
/* Soudure des sommets confondus. */
const carte = new Map(), V = [], R = new Uint32Array(P.length / 3);
for (let i = 0; i < R.length; i++) {
  const c = [0, 1, 2].map((k) => Math.round(P[3 * i + k] * 1500)).join();
  let j = carte.get(c); if (j === undefined) { j = V.length / 3; carte.set(c, j); V.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]); }
  R[i] = j;
}
const T = [];
for (let i = 0; i < I.length; i += 3) { const a = R[I[i]], b = R[I[i + 1]], c = R[I[i + 2]]; if (a !== b && b !== c && a !== c) T.push(a, b, c); }
const pos = new Float32Array(V);
/* Arêtes vives et bords, chaînés en lignes ; les trop courtes sont écartées. */
const normale = (t) => { const [a, b, c] = [0, 1, 2].map((k) => T[t + k] * 3); const u = [0, 1, 2].map((k) => V[b + k] - V[a + k]), v = [0, 1, 2].map((k) => V[c + k] - V[a + k]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
const aretes = new Map();
for (let t = 0; t < T.length; t += 3) { const n = normale(t); for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + (k + 1) % 3], c = a < b ? a + "," + b : b + "," + a; (aretes.get(c) || aretes.set(c, []).get(c)).push(n); } }
const voisins = new Map();
const lier = (a, b) => (voisins.get(a) || voisins.set(a, new Set()).get(a)).add(b);
for (const [c, ns] of aretes) {
  const vive = ns.length === 1 || Math.abs(ns[0][0] * ns[1][0] + ns[0][1] * ns[1][1] + ns[0][2] * ns[1][2]) < Math.cos(32 * Math.PI / 180);
  if (vive) { const [a, b] = c.split(",").map(Number); lier(a, b); lier(b, a); }
}
const d = (a, b) => Math.hypot(V[3 * a] - V[3 * b], V[3 * a + 1] - V[3 * b + 1], V[3 * a + 2] - V[3 * b + 2]);
let chaines = [];
for (const depart of [...voisins.keys()].sort((a, b) => voisins.get(a).size - voisins.get(b).size)) {
  while (voisins.get(depart).size) {
    const ch = [depart]; let a = depart, l = 0, dir = null;
    while (voisins.get(a).size) {
      let best = null, s = -9;
      for (const b of voisins.get(a)) { const u = [0, 1, 2].map((k) => V[3 * b + k] - V[3 * a + k]), n = Math.hypot(...u) || 1; const q = dir ? (u[0] * dir[0] + u[1] * dir[1] + u[2] * dir[2]) / n : 0; if (q > s) { s = q; best = b; dir = u.map((x) => x / n); } }
      voisins.get(a).delete(best); voisins.get(best).delete(a); l += d(a, best); ch.push(best); a = best;
    }
    if (l > .06) chaines.push({ ch, l });
  }
}
chaines.sort((a, b) => b.l - a.l);
let n = 0; chaines = chaines.filter((c) => (n += c.ch.length - 1) <= 26000);
/* Chaque ligne reçoit son moment de tracé : balayage de l'avant vers l'arrière. */
const L = [];
for (const c of chaines) {
  let xs = c.ch.map((i) => V[3 * i]); if (xs[0] > xs[xs.length - 1]) { c.ch.reverse(); xs.reverse(); }
  const t0 = (Math.min(...xs) + 1) / 2 * .78; let fait = 0;
  for (let i = 1; i < c.ch.length; i++) {
    for (const [j, s] of [[c.ch[i - 1], fait], [c.ch[i], (fait += d(c.ch[i - 1], c.ch[i]))]]) L.push([V[3 * j], V[3 * j + 1], V[3 * j + 2], Math.min(1, t0 + .22 * s / c.l)]);
  }
}
/* Carrosserie simplifiée. */
let [ti] = S.simplify(new Uint32Array(T), pos, 3, 165000, .004, []);
const garde = new Map(), sv = [];
const idx = ti.map((i) => { let j = garde.get(i); if (j === undefined) { j = garde.size; garde.set(i, j); sv.push(V[3 * i], V[3 * i + 1], V[3 * i + 2]); } return j; });
const q = (x) => Math.round(x * 16000);
const h = Math.max(...sv.filter((_, i) => i % 3 === 1));
const tete = new Uint32Array([garde.size, idx.length, L.length, q(h)]);
const bp = Int16Array.from(sv, q); const bl = new Int16Array(L.length * 4);
L.forEach((p, i) => bl.set([q(p[0]), q(p[1]), q(p[2]), Math.round(p[3] * 32000)], i * 4));
const pad = Buffer.alloc((4 - (bp.byteLength + bl.byteLength) % 4) % 4);
fs.writeFileSync(sortie, Buffer.concat([tete, bp, bl, pad, idx].map((a) => Buffer.from(a.buffer || a, a.byteOffset || 0, a.byteLength))));
console.log(sortie, "tri", idx.length / 3, "segments", L.length / 2, "octets", fs.statSync(sortie).size);
