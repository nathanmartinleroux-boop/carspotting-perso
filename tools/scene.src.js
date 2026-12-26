/* Accueil : voitures 3D en studio noir (three.js). Source de voiture3d.js :
   esbuild tools/scene.src.js --bundle --minify --format=iife --outfile=voiture3d.js
   Modèles préparés par tools/prep.mjs puis « gltf-transform optimize --compress meshopt --texture-compress webp --texture-size 1024 ». */
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";

window.voiture3d = (toile, pret) => {
  let rendu;
  try { rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: "high-performance" }); } catch (e) { return false; }
  rendu.setClearColor(0x000000, 1); rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1.05;
  rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  RectAreaLightUniformsLib.init();
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .03, 40);
  /* Reflets : un studio noir avec des boîtes à lumière. */
  const studio = new T.Scene(); studio.background = new T.Color(0x010102);
  /* Boîtes à lumière à bords doux. */
  const douce = document.createElement("canvas"); douce.width = douce.height = 128;
  { const x = douce.getContext("2d"), px = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const f = (v) => Math.min(1, Math.min(v, 127 - v) / 40), a = f(i) * f(j), c = Math.round(255 * a * a * (3 - 2 * a)); px.data.set([c, c, c, 255], (j * 128 + i) * 4); }
    x.putImageData(px, 0, 0); }
  const plaque = new T.CanvasTexture(douce);
  const boite = (w, h, force, x, y, z) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: plaque, color: new T.Color(force, force, force * 1.05), side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending })); b.position.set(x, y, z); b.lookAt(0, 0, 0); studio.add(b); };
  boite(8, 3, 2.6, 0, 4.5, 0); boite(9, .7, 4, 0, 1.2, 4.5); boite(9, .6, 2.4, 0, 1.1, -4.5); boite(1, 4, 2.4, 5, 1.5, 1.5); boite(1, 4, 1.6, -5, 1.5, -1.5);
  const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(studio, 0, .1, 100, { size: 512 }).texture; pm.dispose();
  const bande = new T.RectAreaLight(0xffffff, 6, .3, 1.6); scene.add(bande);
  const contre = new T.DirectionalLight(0xaebcdd, .8); contre.position.set(-1.5, 1.4, -2); scene.add(contre);
  /* Lumière principale avec ombres portées. */
  const principale = new T.DirectionalLight(0xffffff, 1.6); principale.castShadow = true;
  principale.shadow.mapSize.set(1024, 1024); principale.shadow.bias = -.0004; principale.shadow.normalBias = .006;
  Object.assign(principale.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .1, far: 8 }); scene.add(principale, principale.target);
  /* Halo des phares (blanc) et des feux (rouge), posé sur chaque optique. */
  const texHalo = (rvb) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), d = x.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, `rgba(${rvb},.9)`); d.addColorStop(.18, `rgba(${rvb},.38)`); d.addColorStop(.5, `rgba(${rvb},.07)`); d.addColorStop(1, `rgba(${rvb},0)`); x.fillStyle = d; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };
  const HALOS = [texHalo("255,30,14"), texHalo("214,228,255")];
  /* Peinture vernie et feux, repérés par le nom des matières de chaque modèle. */
  const PEINTURE = { countach: [/^Material\.012$/, 0x8a9099], f1: [/^McLaren_F1_1993/, 0xc4c9d1], diablo: [/Paint_Material/, 0x4a5e7c] };
  const FEUX = { countach: [[/^Material\.005$/, 0xdfe9ff, 2.4], [/^Material\.009$/, 0xff0500, 2.2]], f1: [[/^headlight_[12]$/, 0xeaf1ff, 2], [/^front_turn_signal$/, 0xffffff, 2], [/^(brakelight|rear_lamp|rear_turn_signal)$/, 0xff0800, 2.2]], diablo: [[/LightA_Material/, 0xffffff, 1.6], [/^Red_glass$/, 0xff0a02, 2.5]] };
  /* Sol : reflet de la voiture sous un voile noir qui se referme sur les bords. */
  const voile = document.createElement("canvas"); voile.width = voile.height = 256;
  const g = voile.getContext("2d"), d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  d.addColorStop(0, "rgba(0,0,0,.8)"); d.addColorStop(.22, "rgba(0,0,0,.9)"); d.addColorStop(.45, "rgba(0,0,0,1)"); d.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  const sol = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(voile), transparent: true, depthWrite: false, toneMapped: false }));
  sol.rotation.x = -Math.PI / 2; sol.renderOrder = -1; scene.add(sol);

  const VOITURES = [
    { f: "countach", avant: -1, nom: "Lamborghini Countach LPI 800-4" },
    { f: "f1", avant: 1, nom: "McLaren F1" },
    { f: "diablo", avant: 1, nom: "Lamborghini Diablo GT" }
  ];
  const chargeur = new GLTFLoader(); chargeur.setMeshoptDecoder(MeshoptDecoder);
  const charges = {};
  const charger = (k) => charges[k] || (charges[k] = (async () => {
    const v = VOITURES[k], gltf = await chargeur.loadAsync("models3d/" + v.f + ".glb?v=86");
    const auto = gltf.scene, pose = new T.Group(); pose.add(auto);
    let boiteAuto = new T.Box3().setFromObject(auto), t = boiteAuto.getSize(new T.Vector3());
    if (t.z > t.x) pose.rotation.y = Math.PI / 2;
    const tour = new T.Group(); tour.add(pose); if (v.avant < 0) tour.rotation.y = Math.PI;
    const groupe = new T.Group(); groupe.add(tour);
    boiteAuto = new T.Box3().setFromObject(groupe); t = boiteAuto.getSize(new T.Vector3());
    const e = 2 / Math.max(t.x, t.z), c = boiteAuto.getCenter(new T.Vector3());
    groupe.scale.setScalar(e); groupe.position.set(-c.x * e, -boiteAuto.min.y * e, -c.z * e);
    const feux = [], refaites = new Map(), aniso = rendu.capabilities.getMaxAnisotropy();
    const matiere = (m0, o) => {
      if (refaites.has(m0)) return refaites.get(m0);
      let mat = m0; const [motif, teinte] = PEINTURE[v.f];
      if (motif.test(m0.name)) mat = new T.MeshPhysicalMaterial({ name: m0.name, color: teinte, metalness: .7, roughness: .36, clearcoat: 1, clearcoatRoughness: .1, normalMap: m0.normalMap, side: m0.side });
      else { if (mat.transmission > 0) mat.transmission = 0; if (mat.transparent && mat.opacity < .6) { mat.opacity = .3; mat.roughness = 0; mat.depthWrite = false; } }
      mat.envMapIntensity = 1.15;
      for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) if (mat[k]) mat[k].anisotropy = aniso;
      const f = FEUX[v.f].find(([r]) => r.test(m0.name));
      if (f) { mat.emissive = new T.Color(f[1]); if (!mat.emissiveMap && mat.map) mat.emissiveMap = mat.map; mat.emissiveIntensity = f[2]; mat.needsUpdate = true; feux.push([mat, f[2]]); }
      else if (mat.emissive) mat.emissiveIntensity = Math.min(mat.emissiveIntensity, .15);
      refaites.set(m0, mat); return mat;
    };
    auto.traverse((o) => { if (!o.isMesh) return; const fm = FEUX[v.f].some(([r]) => r.test(o.material.name) && !/glass|turn/i.test(o.material.name)); o.material = matiere(o.material, o); o.userData.feu = fm; o.castShadow = !o.material.transparent; o.receiveShadow = true; });
    /* Une optique par quart de voiture : avant/arrière, gauche/droite. */
    groupe.updateMatrixWorld(true);
    const quarts = {}, pt = new T.Vector3();
    auto.traverse((o) => { if (!o.isMesh || !o.userData.feu) return; const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { pt.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (Math.abs(pt.x) < .6 || Math.abs(pt.z) < .08) continue; const c = (pt.x > 0) + "," + (pt.z > 0); const q = quarts[c] || (quarts[c] = { s: new T.Vector3(), n: 0, bout: 0, avant: pt.x > 0 }); q.s.add(pt); q.n++; q.bout = Math.max(q.bout, Math.abs(pt.x)); } });
    const halos = new T.Group();
    Object.values(quarts).forEach((q) => { const h = new T.Sprite(new T.SpriteMaterial({ map: HALOS[q.avant ? 1 : 0], blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); h.position.copy(q.s.divideScalar(q.n)); h.position.x = (q.avant ? 1 : -1) * (q.bout + .025); h.scale.setScalar(q.avant ? .3 : .24); h.userData.sens = q.avant ? 1 : -1; halos.add(h); });
    const miroir = groupe.clone(); miroir.scale.y = -e; miroir.position.y = -groupe.position.y;
    miroir.traverse((o) => { if (o.isMesh && o.material.transparent) o.visible = false; });
    return { groupe, miroir, halos, feux, h: t.y * e };
  })().catch((e) => { delete charges[k]; throw e; }));

  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = () => !document.hidden && document.getElementById("ajout").classList.contains("active") && !document.getElementById("ajout").classList.contains("compose");
  const doux = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const mix = (a, b, u) => a + (b - a) * u;
  const PLANS = {
    countach: [
      { d: 2.6, f: 100, cible: [[-.9, .62, .16], [-.86, .6, .3]], az: [-72, -62], el: [6, 5], W: [.6, .54], axe: [0, 1, 0], lum: [.42, .05], larg: .07, feu: 1 },
      { d: 2.8, f: 85, cible: [[-.45, .6, .4], [-.15, .6, .4]], az: [-38, -18], el: [9, 11], W: [1, .95], axe: [1, 0, 0], lum: [-.9, .35], larg: .16 },
      { d: 2.4, f: 70, cible: [[.55, .34, .42], [.6, .36, .42]], az: [22, 42], el: [3, 6], W: [.78, .7], axe: [1, 0, 0], lum: [.25, .95], larg: .13 },
      { d: 4, f: 50, cible: [[0, .45, 0], [0, .45, 0]], az: [0, -24], el: [5, 9], W: [2.05, 2.3], axe: [1, 0, 0], lum: [1.2, -1.2], larg: .4, plein: 1 }
    ],
    f1: [
      { d: 2.4, f: 85, cible: [[-.3, .95, 0], [0, .95, 0]], az: [34, 52], el: [30, 26], W: [1, .9], axe: [1, 0, 0], lum: [-.8, .4], larg: .13 },
      { d: 2.6, f: 100, cible: [[.86, .5, .2], [.86, .42, .22]], az: [72, 60], el: [20, 8], W: [.8, .62], axe: [0, 0, 1], lum: [-.4, .5], larg: .09 },
      { d: 2.6, f: 65, cible: [[.3, .45, .42], [-.35, .45, .42]], az: [12, -12], el: [7, 7], W: [1.05, 1.05], axe: [1, 0, 0], lum: [.75, -.6], larg: .15 },
      { d: 4, f: 50, cible: [[-.1, .48, 0], [-.6, .5, 0]], az: [-35, -78], el: [12, 7], W: [2.15, 1.3], axe: [1, 0, 0], lum: [-1.3, .9], larg: .35, plein: .8, feu: 1 }
    ],
    diablo: [
      { d: 2.4, f: 100, cible: [[.6, .3, .42], [.6, .3, .42]], az: [6, -10], el: [2, 4], W: [.46, .62], axe: [0, 1, 0], lum: [.02, .36], larg: .09 },
      { d: 2.6, f: 40, cible: [[.92, .25, -.1], [.9, .25, .15]], az: [78, 50], el: [2, 4], W: [1, 1.1], axe: [0, 0, 1], lum: [-.55, .55], larg: .13 },
      { d: 2.6, f: 75, cible: [[-.7, .72, 0], [-.55, .85, 0]], az: [-52, -66], el: [7, 30], W: [1.2, 1.1], axe: [1, 0, 0], lum: [-.2, -1.05], larg: .17 },
      { d: 4.2, f: 45, cible: [[0, .45, 0], [0, .45, 0]], az: [-28, -58], el: [6, 8], W: [2.05, 2.4], axe: [1, 0, 0], lum: [-1.2, 1.2], larg: .45, plein: 1, feu: 1, extinction: true }
    ]
  };
  /* Plans plus lents ; les gros plans sont resserrés (le dernier garde la voiture entière). */
  Object.values(PLANS).forEach((l) => l.forEach((q, i) => { q.d *= 1.8; if (i < l.length - 1) q.W = q.W.map((w) => w * .84); }));
  const credit = document.createElement("p"); credit.className = "credit3d"; toile.after(credit);
  let n = 0, p = 0, m = null, plans = null, t = 0, avant = null, decal = 0, elan = 0, doigt = null, numero = 0;
  async function montrer() {
    if (m) scene.remove(m.groupe, m.miroir, m.halos);
    m = null;
    const k = ((n % VOITURES.length) + VOITURES.length) % VOITURES.length, v = VOITURES[k], moi = ++numero;
    let mm; try { mm = await charger(k); } catch (e) { console.error(e); pret(); return; }
    if (moi !== numero) return;
    m = mm; scene.add(m.groupe, m.miroir, m.halos); plans = PLANS[v.f]; p = 0; t = 0; decal = 0; credit.textContent = v.nom;
    pret(); charger((k + 1) % VOITURES.length).catch(() => {});
  }
  function dessiner() {
    const L = toile.clientWidth, H = toile.clientHeight;
    if (!L || !H) return;
    const ech = rendu.getPixelRatio();
    if (toile.width !== Math.floor(L * ech) || toile.height !== Math.floor(H * ech)) { rendu.setSize(L, H, false); }
    const P = plans[p], u = Math.min(1, t / P.d), e = doux(u) * .65 + u * .35, asp = L / H, dernier = p === plans.length - 1;
    const cible = new T.Vector3(...[0, 1, 2].map((i) => mix(P.cible[0][i], P.cible[1][i], e))); cible.y *= m.h;
    const az = (mix(P.az[0], P.az[1], e) + decal) * Math.PI / 180, el = mix(P.el[0], P.el[1], e) * Math.PI / 180;
    /* La focale règle la perspective, la distance garde la largeur cadrée. */
    const fx = P.f / 18, fy = fx * asp, large = mix(P.W[0], P.W[1], e), dist = fx * large / 2 * Math.max(1, asp / 1.5);
    const vers = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    /* Raccord : filé latéral à la fin et au début de chaque voiture. */
    const file = dernier ? Math.pow(Math.max(0, (t - (P.d - 1.1)) / 1.1), 3) : p === 0 ? -Math.pow(Math.max(0, 1 - t / 1.2), 3) : 0;
    cible.addScaledVector(new T.Vector3(Math.cos(az), 0, -Math.sin(az)), file * large * .8);
    camera.fov = 2 * Math.atan(1 / fy) * 180 / Math.PI; camera.aspect = asp; camera.updateProjectionMatrix();
    camera.position.copy(cible).addScaledVector(vers, dist); camera.lookAt(cible);
    /* Balayage : la bande lumineuse glisse, les reflets du studio tournent avec elle. */
    const pos = mix(P.lum[0], P.lum[1], doux(u)), cote = vers.z < 0 ? -1 : 1;
    const noir = P.extinction ? doux((t - (P.d - 2.2)) / 1.5) : 0;
    const plein = (P.plein || 0) * doux((u - .1) / .55) * (1 - noir);
    bande.width = P.larg * 1.6; bande.height = 1.3;
    if (P.axe[0]) { bande.position.set(pos, 1.05, cote * .85); bande.lookAt(pos, .25, 0); }
    else if (P.axe[1]) { bande.position.copy(cible).addScaledVector(vers, .9); bande.position.y = pos + .15; bande.width = 1.4; bande.height = .1; bande.lookAt(cible.x, pos, cible.z); }
    else { bande.position.set(cible.x + vers.x * .9, .85, pos); bande.lookAt(cible); }
    bande.intensity = 6 * (1 - noir);
    principale.position.set(cible.x + pos * .6, 2.2, cote * 1.4); principale.target.position.set(cible.x, .2, 0);
    principale.intensity = (.9 + .9 * plein) * (1 - noir);
    scene.environmentIntensity = (.7 + .55 * plein) * (1 - .93 * noir);
    scene.environmentRotation.y = (P.axe[0] ? pos : u - .5) * .9;
    contre.intensity = .8 * (1 - noir) + .2;
    const feu = (.8 + .2 * doux(u / .4)) * (P.extinction ? 1 - .8 * doux((t - (P.d - 1)) / 1) : 1);
    m.feux.forEach(([mat, base]) => { mat.emissiveIntensity = base * feu; });
    /* Un phare ne rayonne que vers l'avant, un feu vers l'arrière. */
    m.halos.children.forEach((h) => { h.material.opacity = feu * doux((vers.x * h.userData.sens + .15) / .7); });
    toile.style.opacity = Math.min(doux(t / .9), P.extinction ? 1 - doux((t - (P.d - .7)) / .7) : doux((P.d - t) / .7));
    rendu.render(scene, camera);
  }
  function pas(maintenant) {
    requestAnimationFrame(pas);
    const dt = Math.min(.05, (maintenant - (avant ?? maintenant)) / 1000); avant = maintenant;
    if (!m || !visible()) return;
    if (calme()) { p = plans.length - 1; t = plans[p].d * .6; dessiner(); return; }
    if (doigt) { dessiner(); return; }
    t += dt; decal += elan; elan *= .93;
    if (t >= plans[p].d) { if (p < plans.length - 1) { p++; t = 0; decal = 0; } else { n++; montrer(); return; } }
    dessiner();
  }
  toile.aller = async (voiture, plan, u) => { n = voiture; await montrer(); p = plan; t = u * plans[p].d; doigt = { x: 0, d: 9 }; dessiner(); };
  /* Glisser pour tourner autour, toucher pour passer à la voiture suivante. */
  toile.addEventListener("pointerdown", (e) => { doigt = { x: e.clientX, d: 0 }; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener("pointermove", (e) => { if (!doigt) return; const d = e.clientX - doigt.x; doigt.x = e.clientX; doigt.d += Math.abs(d); elan = -d * .35; decal += elan; });
  const lacher = () => { if (doigt && doigt.d < 6) { n++; montrer(); } doigt = null; };
  toile.addEventListener("pointerup", lacher); toile.addEventListener("pointercancel", () => { doigt = null; });
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); m = null; });
  toile.addEventListener("webglcontextrestored", () => location.reload());
  montrer(); requestAnimationFrame(pas);
  return true;
};
