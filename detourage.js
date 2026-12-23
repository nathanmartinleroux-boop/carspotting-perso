/* SpotGarage - détourage du véhicule, calculé sur le téléphone (MediaPipe + DeepLab v3, licence Apache 2.0). */
(() => {
/* Adresse indiquée par la documentation MediaPipe, puis l'ancienne adresse Google en secours. */
const MODELES = ["https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-DeepLab-V3/resolve/main/deeplab_v3.tflite", "https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/1/deeplab_v3.tflite"];
async function modele() {
  for (const url of MODELES) { try { const r = await fetch(url); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch (e) {} }
  throw new Error("modèle indisponible");
}
const CLASSES = [6, 7]; /* bus, voiture */
let moteur = null;
const charger = () => moteur || (moteur = (async () => {
  const v = await import("./vendor/mediapipe/vision_bundle.mjs");
  const fichiers = await v.FilesetResolver.forVisionTasks("./vendor/mediapipe");
  return v.ImageSegmenter.createFromOptions(fichiers, { baseOptions: { modelAssetBuffer: await modele() }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false });
})().catch((e) => { moteur = null; throw e; }));
const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/* Probabilité « véhicule » pour chaque point de l'image. */
async function masque(src) {
  const r = (window.SEGMENTEUR_TEST || (await charger())).segment(src), m = CLASSES.map((k) => r.confidenceMasks[k]), w = m[0].width, h = m[0].height;
  const a = m[0].getAsFloat32Array(), b = m[1].getAsFloat32Array(), p = Float32Array.from(a, (x, i) => Math.max(x, b[i]));
  r.close?.(); return { p, w, h };
}
/* Ne garde que la plus grande zone : le véhicule principal. */
function principal({ p, w, h }) {
  const vu = new Uint8Array(w * h); let mieux = [], boite = null;
  for (let s = 0; s < w * h; s++) {
    if (vu[s] || p[s] < .5) continue;
    const zone = [s]; vu[s] = 1; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let k = 0; k < zone.length; k++) {
      const i = zone[k], x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !vu[j] && p[j] >= .5) { vu[j] = 1; zone.push(j); }
    }
    if (zone.length > mieux.length) { mieux = zone; boite = { x0, y0, x1: x1 + 1, y1: y1 + 1 }; }
  }
  return mieux.length > w * h * .01 ? { zone: mieux, boite } : null;
}
/* Deux passes : repérer le véhicule, puis recommencer sur ce cadrage pour des bords plus nets. */
async function detourer(dataUrl) {
  const im = new Image(); im.src = dataUrl; await im.decode();
  const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = toile(im.width * k, im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  const m1 = await masque(c), t = principal(m1); if (!t) return null;
  const ex = c.width / m1.w, ey = c.height / m1.h, b = t.boite, mx = (b.x1 - b.x0) * .12, my = (b.y1 - b.y0) * .12;
  const x = Math.max(0, (b.x0 - mx) * ex), y = Math.max(0, (b.y0 - my) * ey), W = Math.min(c.width, (b.x1 + mx) * ex) - x, H = Math.min(c.height, (b.y1 + my) * ey) - y;
  const zoom = toile(W, H), z = zoom.getContext("2d"); z.drawImage(c, x, y, W, H, 0, 0, zoom.width, zoom.height);
  const m2 = await masque(zoom), t2 = principal(m2); if (!t2) return null;
  const garde = new Uint8Array(m2.w * m2.h);
  t2.zone.forEach((i) => { const px = i % m2.w, py = (i / m2.w) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const u = px + dx, v = py + dy; if (u >= 0 && v >= 0 && u < m2.w && v < m2.h) garde[v * m2.w + u] = 1; } });
  const alpha = toile(m2.w, m2.h), g = alpha.getContext("2d"), d = g.createImageData(m2.w, m2.h);
  for (let i = 0; i < garde.length; i++) d.data[i * 4 + 3] = garde[i] ? Math.round(255 * Math.min(1, Math.max(0, (m2.p[i] - .3) / .4))) : 0;
  g.putImageData(d, 0, 0);
  z.globalCompositeOperation = "destination-in"; z.drawImage(alpha, 0, 0, zoom.width, zoom.height);
  return zoom.toDataURL("image/webp", .9);
}

/* Résultats conservés à part, pour ne pas remplir le stockage des spots. */
const base = new Promise((ok) => { try { const r = indexedDB.open("spotgarage-detour", 1); r.onupgradeneeded = () => r.result.createObjectStore("d"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
const acces = async (mode, f) => { const db = await base; if (!db) return undefined; return new Promise((ok) => { const r = f(db.transaction("d", mode).objectStore("d")); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); }); };
const actif = () => { try { return localStorage.getItem("spotgarage_detour") === "1"; } catch (e) { return false; } };
const option = $("opt-detour"), etat = $("detour-state");
let file = Promise.resolve();
const traiter = (img, id) => { file = file.then(async () => {
  const i = store.items.find((x) => x.id === id); if (!actif() || !i?.photo || !img.isConnected) return;
  let res = await acces("readonly", (s) => s.get(id));
  if (res === undefined) {
    etat.textContent = "Détourage en cours…";
    res = (await detourer(i.photo)) || "";
    await acces("readwrite", (s) => s.put(res, id)); etat.textContent = "";
  }
  if (res && actif()) { img.src = res; img.classList.add("detoure"); img.closest(".spot-card")?.classList.add("decoupe"); }
}).catch(() => { etat.textContent = "Détourage impossible : connexion nécessaire au premier usage."; }); };
const appliquer = () => {
  if (!actif()) return;
  $("grid").querySelectorAll(".spot-card > img:not(.detoure)").forEach((im) => traiter(im, Number(im.parentElement.dataset.id)));
};
new MutationObserver(appliquer).observe($("grid"), { childList: true });
$("grid").addEventListener("click", (e) => { const c = e.target.closest(".spot-card"), im = $("detail-body").querySelector("img.main"); if (c && im && actif()) traiter(im, Number(c.dataset.id)); });
option.checked = actif();
option.onchange = () => { try { localStorage.setItem("spotgarage_detour", option.checked ? "1" : "0"); } catch (e) {} etat.textContent = ""; renderGrid(); };
appliquer();
window.detourer = detourer;
})();
