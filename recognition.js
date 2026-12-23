/* SpotGarage - reconnaissance : Gemini (principal), Google Vision (secours). */
const GEM_KEY = () => (localStorage.getItem("spotgarage_gemini_key") || "").replace(/["'`\s]/g, "");
/* Flash-Lite d'abord (le plus rapide) ; Flash, réflexion réduite, en renfort. */
const LITE = { id: "gemini-flash-lite-latest" }, FLASH = { id: "gemini-flash-latest", think: { thinkingLevel: "low" } }, OLD = { id: "gemini-2.5-flash", think: { thinkingBudget: 0 } };
const GEM_PHOTO = [LITE, FLASH, OLD], GEM_TEXT = [FLASH, LITE, OLD];
let aiSuggestion = null, aiSpec = null, scanId = 0;

async function fetchJson(url, opts, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal }), j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error("HTTP " + r.status + " " + String((j.error && j.error.message) || "").slice(0, 160)); e.status = r.status; throw e; }
    return j;
  } catch (e) { if (e.name === "AbortError") throw new Error("délai dépassé"); throw e; }
  finally { clearTimeout(t); }
}
const photoB64 = (src, max) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85).split(",")[1]); };
  im.onerror = () => rej(new Error("photo illisible"));
  im.src = src;
});
async function askGemini(parts, key, models = GEM_PHOTO, liste = false) {
  let last;
  for (const m of models) {
    try {
      const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models/" + m.id + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", ...(m.think ? { thinkingConfig: m.think } : {}) } }) }, models === GEM_TEXT ? (liste ? 90000 : 30000) : 12000);
      const text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
      const o = JSON.parse(text.replace(/```(json)?/g, "").trim());
      return Array.isArray(o) && !liste ? o[0] : o;
    } catch (e) { last = e; if (e.status === 401 || e.status === 403 || /API key/i.test(e.message)) break; }
  }
  throw last;
}
const PROMPT = 'Identifie la voiture principale de la photo, même partiellement visible (badges, calandre, feux, silhouette). Réponds uniquement en JSON : {"brand":"","model":"nom commercial sans la marque","generation":"code ou chiffre de génération","year":0,"power":0,"category":"Sportive|Luxe|Classique|Quotidienne","price_eur":0,"production":0,"confidence":0.0,"alternatives":[{"brand":"","model":""}]}. year = année de début de la génération. price_eur = cote moyenne actuelle. production = total connu, sinon 0. Si le modèle est incertain, donne le plus probable avec une confiance basse. brand vide seulement si aucune voiture n\'est visible.';

const flat = (s) => norm(s).replace(/[^a-z0-9]+/g, "");
const BRAND_ALIAS = { vw: "volkswagen", chevy: "chevrolet", mercedes: "mercedesbenz", mercedesamg: "mercedesbenz", alfa: "alfaromeo", delorean: "dmc", bmwm: "bmw" };
const brandKey = (b) => BRAND_ALIAS[flat(b)] || flat(b);
/* Classe les fiches de la base : tous les mots du nom doivent figurer dans la réponse de l'IA. */
function rankCars(r) {
  const bk = brandKey(r.brand); if (!bk) return [];
  const words = toks([r.model, r.generation].join(" ")), one = String(r.model || "").match(/[a-z0-9]+/gi) || [];
  const all = new Set([...words, ...norm([r.model, r.generation].join(" ")).match(/[a-z0-9]+/g) || []]);
  const joined = flat([r.model, r.generation].join(" "));
  return CARS_DB.filter((c) => brandKey(c.marque) === bk).map((c) => {
    const core = norm(String(c.modele).replace(/\([^)]*\)/g, " ")).match(/[a-z0-9]+/g) || [];
    const gen = (String(c.modele).match(/\(([^)]*)\)/) || [])[1];
    const hit = core.filter((w) => all.has(w) || (w.length > 2 && joined.includes(w)));
    let score = core.length ? hit.length / core.length : 0;
    const full = score === 1 || flat(c.modele) === flat(r.model);
    score = score * 10 + hit.length * 2;
    if (gen && all.has(flat(gen))) score += 5;
    if (r.year && c.annee) score -= Math.min(6, Math.abs(r.year - c.annee) / 3);
    return { car: c, score, full, any: hit.length > 0 && one.length > 0 };
  }).filter((x) => x.any).sort((a, b) => Number(b.full) - Number(a.full) || b.score - a.score).slice(0, 6);
}
function applyUnknown(r) {
  $("marque").value = String(r.brand).slice(0, 40); $("modele").value = [r.model, r.generation ? "(" + r.generation + ")" : ""].join(" ").trim().slice(0, 60);
  updateBrandLogo(); showModelCard();
  aiSpec = { annee: +r.year || null, puissance: +r.power || null, prod: +r.production ? r.production + " ex." : "", prixCourant: +r.price_eur || null };
  if (aiSpec.prixCourant) $("prix-perso").value = aiSpec.prixCourant;
  if (CATS.includes(r.category)) $("categorie").value = r.category;
  showRarity(noteRarete(aiSpec));
}
function showResult(r, source) {
  const ranked = rankCars(r), best = ranked[0] && ranked[0].full && (!r.year || !ranked[0].car.annee || Math.abs(r.year - ranked[0].car.annee) <= 12) ? ranked[0].car : null;
  const conf = Number(r.confidence) || 0, name = best ? best.marque + " " + best.modele : r.brand + " " + r.model;
  aiSuggestion = { car: best || { marque: r.brand, modele: r.model }, src: [source] };
  if (best) { applyCandidate(best); aiSpec = null; } else applyUnknown(r);
  $("ai-text").innerHTML = `Véhicule identifié : <b>${esc(name)}</b>${conf ? `<div class="src-line">Confiance : ${Math.round(Math.min(1, conf) * 100)} %</div>` : ""}${best ? "" : `<div class="src-line">Pas encore de fiche pour ce modèle : le formulaire est rempli avec une estimation, à vérifier.</div>`}<div class="sugg-list"></div>`;
  const list = $("ai-text").querySelector(".sugg-list");
  const chip = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = label; b.onclick = fn; list.appendChild(b); };
  ranked.filter((x) => x.car !== best).slice(0, 4).forEach((x) => chip(x.car.marque + " " + x.car.modele, () => { aiSpec = null; aiSuggestion = { car: x.car, src: [source] }; applyCandidate(x.car); }));
  (r.alternatives || []).filter((a) => a && a.brand && a.model).slice(0, 3).forEach((a) => chip(a.brand + " " + a.model, () => { const m = rankCars(a)[0]; if (m && m.full) { aiSpec = null; applyCandidate(m.car); } else applyUnknown(a); }));
}
/* Secours Google Vision : on lit les libellés web et on cherche la fiche dont le nom y figure. */
async function askVision(b64) {
  const j = await fetchJson("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(GV_KEY()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 20 }, { type: "LOGO_DETECTION", maxResults: 3 }] }] }) }, 15000);
  const x = (j.responses || [])[0] || {}, w = x.webDetection || {};
  if (x.error) throw new Error(x.error.message);
  const texts = [...(w.bestGuessLabels || []).map((l) => l.label), ...(w.webEntities || []).map((e) => e.description), ...(x.logoAnnotations || []).map((l) => l.description)].filter(Boolean);
  const all = " " + norm(texts.join(" ")).replace(/[^a-z0-9]+/g, " ") + " ";
  const has = (s) => all.includes(" " + norm(s).replace(/[^a-z0-9]+/g, " ").trim() + " ");
  const brand = CAR_BRANDS.filter(has).sort((a, b) => b.length - a.length)[0];
  if (!brand) throw new Error("aucune marque lue (" + (texts.slice(0, 4).join(", ") || "rien") + ")");
  const car = CARS_DB.filter((c) => c.marque === brand && has(c.modele.replace(/\([^)]*\)/g, ""))).sort((a, b) => b.modele.length - a.modele.length)[0];
  const guess = (texts.find((t) => norm(t).startsWith(norm(brand) + " ")) || "").slice(brand.length).trim();
  return { brand, model: car ? car.modele : guess, year: car ? car.annee : 0 };
}
async function analyzePhoto() {
  const id = ++scanId, src = $("preview").src; aiSuggestion = null; aiSpec = null;
  $("ai-result").classList.add("hidden"); if (!src) return;
  const status = $("ai-status"), say = (t) => { status.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + t; status.classList.remove("hidden"); };
  const errors = []; let done = false;
  try {
    const gem = GEM_KEY(), gv = GV_KEY();
    if (!gem && !gv) errors.push("Aucune clé enregistrée : ouvre les Réglages (⚙) et ajoute une clé Gemini.");
    if (gem) try {
      say("Identification avec Gemini…");
      const parts = [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(src, 640) } }];
      let r = await askGemini(parts, gem);
      /* Doute : un second avis du modèle plus précis. */
      if (!r || !r.model || Number(r.confidence) < 0.4) { say("Vérification approfondie…"); try { r = await askGemini(parts, gem, [FLASH]); } catch (e) {} }
      if (id !== scanId) return;
      if (r && r.brand && r.model) { showResult(r, "Gemini"); done = true; } else errors.push("Gemini ne voit pas de voiture identifiable.");
    } catch (e) { errors.push("Gemini : " + e.message); }
    if (!done && gv) try {
      say("Recherche avec Google Vision…");
      const r = await askVision(await photoB64(src, 1280));
      if (id !== scanId) return;
      if (r.model) showResult(r, "Google Vision");
      else { $("marque").value = r.brand; $("modele").value = ""; updateBrandLogo(); showModelCard(); $("ai-text").innerHTML = `Marque détectée : <b>${esc(r.brand)}</b>. Choisis le modèle.`; }
      done = true;
    } catch (e) { errors.push("Google Vision : " + e.message); }
  } catch (e) { errors.push(e.message); }
  if (id !== scanId) return;
  status.classList.add("hidden");
  if (!done) $("ai-text").innerHTML = "Véhicule non identifié. Saisis la marque et le modèle." + errors.map((e) => `<div class="src-line">${esc(e)}</div>`).join("");
  else if (errors.length) $("ai-text").insertAdjacentHTML("beforeend", errors.map((e) => `<div class="src-line">${esc(e)}</div>`).join(""));
  $("ai-result").classList.remove("hidden");
}
/* Réglages Gemini */
const gemState = () => { $("gemini-state").textContent = GEM_KEY() ? "Clé Gemini enregistrée (fin : …" + GEM_KEY().slice(-4) + ")." : "Aucune clé Gemini enregistrée."; };
$("gemini-save").onclick = () => { const k = $("gemini-key").value.trim(); if (k) localStorage.setItem("spotgarage_gemini_key", k); $("gemini-key").value = ""; gemState(); };
$("gemini-clear").onclick = () => { localStorage.removeItem("spotgarage_gemini_key"); gemState(); };
$("gemini-test").onclick = async () => { $("gemini-state").textContent = "Test en cours…"; try { await askGemini([{ text: 'Réponds {"ok":true}' }], $("gemini-key").value.trim() || GEM_KEY()); $("gemini-state").textContent = "Clé Gemini valide."; } catch (e) { $("gemini-state").textContent = "Erreur : " + e.message; } };
$("btn-settings").addEventListener("click", gemState);
