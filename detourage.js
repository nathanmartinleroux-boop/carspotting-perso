/* SpotGarage - versions détourées : Gemini repère la voiture principale, puis SlimSAM la découpe sur le téléphone. Import manuel possible. */
(() => {
/* Images conservées à part, pour ne pas remplir le stockage des spots. */
const base = new Promise((ok) => { try { const r = indexedDB.open("spotgarage-decoupes", 1); r.onupgradeneeded = () => r.result.createObjectStore("d"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
const acces = async (mode, f) => { const db = await base; if (!db) return undefined; return new Promise((ok) => { const r = f(db.transaction("d", mode).objectStore("d")); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); }); };
/* Désactivé à chaque ouverture de l'appli : le choix n'est pas mémorisé. */
let allume = false;
const actif = () => allume;
const regler = (v) => { allume = v; $("opt-detour").checked = v; };
const montrer = async (img, id) => {
  if (!actif()) return;
  const res = await acces("readonly", (s) => s.get(id));
  if (res && res.startsWith("data:") && img.isConnected) { img.src = res; img.classList.add("detoure"); img.closest(".spot-card")?.classList.add("decoupe"); }
};
const appliquer = () => $("grid").querySelectorAll(".spot-card > img:not(.detoure)").forEach((im) => montrer(im, Number(im.parentElement.dataset.id)));
new MutationObserver(appliquer).observe($("grid"), { childList: true });
/* Réduit l'image et refuse celles qui n'ont aucune transparence. */
async function preparer(fichier) {
  const im = new Image(), url = URL.createObjectURL(fichier); im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); x.drawImage(im, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let vides = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) vides++;
  return vides > d.length / 4 * .05 ? c.toDataURL("image/webp", .9) : null;
}
/* --- Découpage automatique --- */
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const note = document.createElement("div"); note.className = "detour-note"; note.hidden = true; note.setAttribute("role", "status"); document.body.appendChild(note);
let minuteur = 0;
const dire = (t, fin) => { clearTimeout(minuteur); note.textContent = t; note.hidden = !t; if (fin) minuteur = setTimeout(() => (note.hidden = true), 6000); };
let modele = null;
const charger = () => modele || (modele = (async () => {
  const T = await import(LIB);
  T.env.allowLocalModels = false; T.env.backends.onnx.wasm.numThreads = 1;
  const avance = (p) => { if (p.status === "progress" && /onnx$/.test(p.file)) dire(`Téléchargement du modèle : ${Math.round(p.progress)} %`); };
  const id = "Xenova/slimsam-77-uniform";
  return { T, sam: await T.SamModel.from_pretrained(id, { dtype: "fp32", device: "wasm", progress_callback: avance }), proc: await T.AutoProcessor.from_pretrained(id) };
})().catch((e) => { modele = null; throw e; }));
const charge = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
/* Rectangle [haut, gauche, bas, droite] sur 1000 autour du véhicule principal. */
async function reperer(src) {
  const key = GEM_KEY(); if (!key) throw new Error("ajoute ta clé Gemini dans les réglages");
  const [tete, data] = src.split(",");
  const parts = [{ inline_data: { mime_type: tete.slice(5).split(";")[0], data } }, { text: 'Find the single main vehicle of this photo (the closest, most central one). Ignore every other vehicle. Reply with JSON only: {"box_2d":[ymin,xmin,ymax,xmax]} with values from 0 to 1000, tight around that vehicle including wheels and mirrors.' }];
  for (const m of GEM_PHOTO) {
    try {
      const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models/" + m.id + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, responseMimeType: "application/json" } }) }, 20000);
      let r = JSON.parse(j.candidates[0].content.parts.map((p) => p.text || "").join("")); if (Array.isArray(r)) r = r[0];
      const b = r.box_2d.map(Number);
      if (b.length === 4 && b.every((v) => v >= 0 && v <= 1000) && b[2] - b[0] > 50 && b[3] - b[1] > 50) return b;
    } catch (e) {}
  }
  throw new Error("véhicule non repéré (Gemini)");
}
window.repererVoiture = reperer;
/* Ne garde que la plus grande zone d'un seul tenant. */
function plusGrande(m, w, h) {
  const vu = new Int32Array(w * h), pile = new Int32Array(w * h); let meilleur = 0, taille = 0, n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || vu[i]) continue;
    let haut = 0, t = 0; pile[haut++] = i; vu[i] = ++n;
    while (haut) {
      const p = pile[--haut]; t++;
      for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && m[q] && !vu[q]) { vu[q] = n; pile[haut++] = q; }
    }
    if (t > taille) { taille = t; meilleur = n; }
  }
  return { masque: vu.map((v) => (v && v === meilleur ? 1 : 0)), taille };
}
async function decouper(src) {
  const boite = await reperer(src);
  dire("Détourage en cours…");
  const [{ T, sam, proc }, im] = await Promise.all([charger(), charge(src)]);
  /* Recadrage sur la voiture, avec 4 % de marge : les voisines sortent de l'image. */
  const W = im.naturalWidth, H = im.naturalHeight, mx = (boite[3] - boite[1]) * .04, my = (boite[2] - boite[0]) * .04;
  const x0 = Math.max(0, (boite[1] - mx) / 1000 * W), y0 = Math.max(0, (boite[0] - my) / 1000 * H);
  const lw = Math.min(W, (boite[3] + mx) / 1000 * W) - x0, lh = Math.min(H, (boite[2] + my) / 1000 * H) - y0, k = Math.min(1, 1280 / Math.max(lw, lh));
  const c = document.createElement("canvas"); c.width = Math.round(lw * k); c.height = Math.round(lh * k);
  const x = c.getContext("2d"); x.drawImage(im, x0, y0, lw, lh, 0, 0, c.width, c.height);
  const { width: w, height: h } = c;
  const image = await T.RawImage.read(c.toDataURL("image/jpeg", .95));
  /* Points sur la carrosserie (1) et dans les angles hauts du fond (0). */
  const pts = [[.5, .55], [.3, .62], [.7, .62], [.015, .02], [.985, .02]].map(([a, b]) => [a * w, b * h]);
  const entrees = await proc(image, { input_points: [[pts]], input_labels: [[[1, 1, 1, 0, 0]]] });
  const sortie = await sam(entrees);
  const masques = await proc.post_process_masks(sortie.pred_masks, entrees.original_sizes, entrees.reshaped_input_sizes);
  const d = masques[0].data, scores = sortie.iou_scores.data;
  let choix = null;
  for (let n = 0; n < scores.length; n++) {
    const brut = d.subarray(n * w * h, (n + 1) * w * h), r = plusGrande(brut, w, h), part = r.taille / (w * h);
    if (part > .25 && part < .95 && (!choix || scores[n] > choix.score)) choix = { ...r, score: scores[n] };
  }
  if (!choix) throw new Error("découpage jugé mauvais, photo d'origine conservée");
  const m = document.createElement("canvas"); m.width = w; m.height = h;
  const mc = m.getContext("2d"), px = mc.createImageData(w, h);
  choix.masque.forEach((v, i) => (px.data[i * 4 + 3] = v * 255)); mc.putImageData(px, 0, 0);
  x.globalCompositeOperation = "destination-in"; x.filter = "blur(.8px)"; x.drawImage(m, 0, 0);
  return c.toDataURL("image/webp", .92);
}
/* Un spot à la fois. */
let file = Promise.resolve(); const rates = new Set();
const lancer = (id, force) => (file = file.then(async () => {
  const item = store.items.find((i) => i.id === id);
  if (!item || !item.photo || (!force && (!actif() || rates.has(id) || (await acces("readonly", (s) => s.get(id)))))) return;
  try {
    dire("Repérage de la voiture…");
    const res = await decouper(item.photo);
    await acces("readwrite", (s) => s.put(res, id)); rates.delete(id); renderGrid(); dire("Voiture détourée.", true);
  } catch (e) { rates.add(id); dire("Détourage impossible : " + (/fetch|import|network/i.test(e.message) ? "modèle non téléchargé, vérifie la connexion" : e.message), true); }
}));
const tous = () => { if (actif()) store.items.filter((i) => i.photo).forEach((i) => lancer(i.id)); };
new MutationObserver(tous).observe($("grid"), { childList: true });
const fichier = document.createElement("input"); fichier.type = "file"; fichier.accept = "image/png,image/webp"; fichier.hidden = true; document.body.appendChild(fichier);
let cible = null;
fichier.onchange = async () => {
  const f = fichier.files[0]; fichier.value = ""; if (!f || !cible) return;
  const res = await preparer(f).catch(() => null);
  if (!res) return alert("Cette image n'a pas de fond transparent. Choisis une version détourée (PNG ou WebP).");
  await acces("readwrite", (s) => s.put(res, cible)); regler(true); renderGrid(); alert("Image détourée ajoutée à ce spot.");
};
$("grid").addEventListener("click", async (e) => {
  const c = e.target.closest(".spot-card"), actions = $("detail-body").querySelector(".actions"); if (!c || !actions) return;
  const id = Number(c.dataset.id), b = document.createElement("button"); b.type = "button"; b.className = "puce";
  const main = $("detail-body").querySelector("img.main"); if (main) montrer(main, id);
  const a = await acces("readonly", (s) => s.get(id)), ok = !!a && a.startsWith("data:");
  const ajouter = (texte, agir) => { const p = b.cloneNode(); p.textContent = texte; p.onclick = () => agir(p); actions.appendChild(p); };
  if (store.items.find((i) => i.id === id)?.photo) ajouter(ok ? "Refaire le détourage" : "Détourer la voiture", () => { $("detail-close").click(); regler(true); rates.delete(id); lancer(id, true); });
  ajouter("Importer une image détourée", () => { cible = id; fichier.click(); });
  /* "non" : ce spot reste avec sa photo d'origine. */
  if (ok) ajouter("Garder la photo d'origine", async (p) => { await acces("readwrite", (s) => s.put("non", id)); p.remove(); renderGrid(); });
});
$("opt-detour").checked = actif();
$("opt-detour").onchange = (e) => { regler(e.target.checked); rates.clear(); renderGrid(); };
appliquer(); tous();
document.addEventListener("couverture", async (e) => { await acces("readwrite", (s) => s.delete(e.detail)); rates.delete(e.detail); });
/* Supprime les anciens découpages automatiques. */
try { indexedDB.deleteDatabase("spotgarage-detour"); } catch (e) {}
})();
