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
  rendu.setClearColor(0x000000, 1); rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.15;
  rendu.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  RectAreaLightUniformsLib.init();
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .03, 40);
  /* Reflets : un studio noir avec des boîtes à lumière. */
  const studio = new T.Scene(); studio.background = new T.Color(0x010102);
  const boite = (w, h, force, x, y, z) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(force, force, force * 1.04), side: T.DoubleSide })); b.position.set(x, y, z); b.lookAt(0, 0, 0); studio.add(b); };
  boite(7, 1.8, 3.2, 0, 4.5, 0); boite(8, .28, 4.5, 0, 1.1, 4.5); boite(8, .28, 3, 0, 1.1, -4.5); boite(.5, 3.5, 2.6, 5, 1.5, 1.5); boite(.5, 3.5, 1.8, -5, 1.5, -1.5);
  const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(studio, .02).texture; pm.dispose();
  const bande = new T.RectAreaLight(0xffffff, 6, .3, 1.6); scene.add(bande);
  const contre = new T.DirectionalLight(0xaebcdd, .8); contre.position.set(-1.5, 1.4, -2); scene.add(contre);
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
    const v = VOITURES[k], gltf = await chargeur.loadAsync("models3d/" + v.f + ".glb?v=85");
    const auto = gltf.scene, pose = new T.Group(); pose.add(auto);
    let boiteAuto = new T.Box3().setFromObject(auto), t = boiteAuto.getSize(new T.Vector3());
    if (t.z > t.x) pose.rotation.y = Math.PI / 2;
    const tour = new T.Group(); tour.add(pose); if (v.avant < 0) tour.rotation.y = Math.PI;
    const groupe = new T.Group(); groupe.add(tour);
    boiteAuto = new T.Box3().setFromObject(groupe); t = boiteAuto.getSize(new T.Vector3());
    const e = 2 / Math.max(t.x, t.z), c = boiteAuto.getCenter(new T.Vector3());
    groupe.scale.setScalar(e); groupe.position.set(-c.x * e, -boiteAuto.min.y * e, -c.z * e);
    const feux = [];
    auto.traverse((o) => {
      if (!o.isMesh) return; const mat = o.material;
      if (mat.transmission > 0) { mat.transmission = 0; mat.transparent = true; mat.opacity = .32; mat.roughness = .03; mat.depthWrite = false; }
      mat.envMapIntensity = 1.25;
      if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b > 0)) feux.push([mat, mat.emissiveIntensity]);
    });
    const miroir = groupe.clone(); miroir.scale.y = -e; miroir.position.y = -groupe.position.y;
    miroir.traverse((o) => { if (o.isMesh && o.material.transparent) o.visible = false; });
    return { groupe, miroir, feux, h: t.y * e };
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
  const credit = document.createElement("p"); credit.className = "credit3d"; toile.after(credit);
  let n = 0, p = 0, m = null, plans = null, t = 0, avant = null, decal = 0, elan = 0, doigt = null, numero = 0;
  async function montrer() {
    if (m) scene.remove(m.groupe, m.miroir);
    m = null;
    const k = ((n % VOITURES.length) + VOITURES.length) % VOITURES.length, v = VOITURES[k], moi = ++numero;
    let mm; try { mm = await charger(k); } catch (e) { console.error(e); pret(); return; }
    if (moi !== numero) return;
    m = mm; scene.add(m.groupe, m.miroir); plans = PLANS[v.f]; p = 0; t = 0; decal = 0; credit.textContent = v.nom;
    pret(); charger((k + 1) % VOITURES.length).catch(() => {});
  }
  function dessiner() {
    const L = toile.clientWidth, H = toile.clientHeight;
    if (!L || !H) return;
    const ech = rendu.getPixelRatio();
    if (toile.width !== Math.floor(L * ech) || toile.height !== Math.floor(H * ech)) rendu.setSize(L, H, false);
    const P = plans[p], u = Math.min(1, t / P.d), e = doux(u) * .65 + u * .35, asp = L / H, dernier = p === plans.length - 1;
    const cible = new T.Vector3(...[0, 1, 2].map((i) => mix(P.cible[0][i], P.cible[1][i], e))); cible.y *= m.h;
    const az = (mix(P.az[0], P.az[1], e) + decal) * Math.PI / 180, el = mix(P.el[0], P.el[1], e) * Math.PI / 180;
    /* La focale règle la perspective, la distance garde la largeur cadrée. */
    const fx = P.f / 18, fy = fx * asp, large = mix(P.W[0], P.W[1], e), dist = fx * large / 2 * Math.max(1, asp / 1.5);
    const vers = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    /* Raccord : filé latéral à la fin et au début de chaque voiture. */
    const file = dernier ? Math.pow(Math.max(0, (t - (P.d - .55)) / .55), 3) : p === 0 ? -Math.pow(Math.max(0, 1 - t / .7), 3) : 0;
    cible.addScaledVector(new T.Vector3(Math.cos(az), 0, -Math.sin(az)), file * large * .8);
    camera.fov = 2 * Math.atan(1 / fy) * 180 / Math.PI; camera.aspect = asp; camera.updateProjectionMatrix();
    camera.position.copy(cible).addScaledVector(vers, dist); camera.lookAt(cible);
    /* Balayage : la bande lumineuse glisse, les reflets du studio tournent avec elle. */
    const pos = mix(P.lum[0], P.lum[1], doux(u)), cote = vers.z < 0 ? -1 : 1;
    const noir = P.extinction ? doux((t - (P.d - 1.5)) / 1) : 0;
    const plein = (P.plein || 0) * doux((u - .1) / .55) * (1 - noir);
    bande.width = P.larg * 1.6; bande.height = 1.3;
    if (P.axe[0]) { bande.position.set(pos, 1.05, cote * .85); bande.lookAt(pos, .25, 0); }
    else if (P.axe[1]) { bande.position.copy(cible).addScaledVector(vers, .9); bande.position.y = pos + .15; bande.width = 1.4; bande.height = .1; bande.lookAt(cible.x, pos, cible.z); }
    else { bande.position.set(cible.x + vers.x * .9, .85, pos); bande.lookAt(cible); }
    bande.intensity = 9 * (1 - noir);
    scene.environmentIntensity = (.26 + .85 * plein) * (1 - .93 * noir);
    scene.environmentRotation.y = (P.axe[0] ? pos : u - .5) * .9;
    contre.intensity = .8 * (1 - noir) + .2;
    const feu = 1 + (P.feu || 0) * 3 * doux(u / .4);
    m.feux.forEach(([mat, base]) => { mat.emissiveIntensity = base * feu; });
    toile.style.opacity = Math.min(doux(t / .4), P.extinction ? 1 - doux((t - (P.d - .35)) / .35) : doux((P.d - t) / .35));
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
