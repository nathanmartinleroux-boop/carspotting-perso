/* SpotGarage - reconnaissance : Gemini (principal), Google Vision (secours). */
const GEM_KEY = () => (localStorage.getItem("spotgarage_gemini_key") || "").replace(/["'`\s]/g, "");
/* Flash-Lite d'abord (le plus rapide) ; Flash, réflexion réduite, en renfort. */
const LITE = { id: "gemini-flash-lite-latest" }, FLASH = { id: "gemini-flash-latest", think: { thinkingLevel: "low" } }, OLD = { id: "gemini-2.5-flash", think: { thinkingBudget: 0 } };
const GEM_PHOTO = [OLD], GEM_TEXT = [OLD];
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
      const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", ...(m.think ? { thinkingConfig: m.think } : {}) } }) }, models === GEM_TEXT ? (liste ? 90000 : 30000) : 12000);
      const text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
      const o = JSON.parse(text.replace(/```(json)?/g, "").trim());
      return Array.isArray(o) && !liste ? o[0] : o;
    } catch (e) { last = e; if (e.status === 401 || e.status === 403 || /API key/i.test(e.message)) break; }
  }
  throw last;
}
const PROMPT = 'Identifie précisément la voiture principale visible (badges, calandre, feux, silhouette). Distingue les variantes proches : Ferrari 296 GTB ou GTS, Lamborghini Urus ou Urus Performante. Ne confonds pas le modèle d’origine avec un kit de préparateur/tuner (Brabus, Mansory, Manhart, Manthey, Alpina, Singer ou similaire) sans indice visuel explicite. Réponds uniquement en JSON valide, sans Markdown, selon ce schéma exact : {"brand":"marque constructeur","model":"nom commercial sans la marque","generation":"génération si identifiable","variant":"version/finition si identifiable","confidence":0.0,"alternatives":[{"brand":"","model":"","variant":""}]}. Confidence entre 0 et 1. Si incertain, indique la meilleure hypothèse et une confiance basse.';

const flat = (s) => norm(s).replace(/[^a-z0-9]+/g, "");
const BRAND_ALIAS = { vw: "volkswagen", chevy: "chevrolet", mercedes: "mercedesbenz", mercedesamg: "mercedesbenz", alfa: "alfaromeo", delorean: "dmc", bmwm: "bmw" };
const brandKey = (b) => BRAND_ALIAS[flat(b)] || flat(b);
/* Correspondance stricte : les termes génériques ne constituent jamais une preuve. */
const GENERIC_MODEL_TOKENS = new Set(("car cars automobile automobiles vehicle vehicles auto sports sport supercar hypercar sedan saloon coupe coupé hatch hatchback suv crossover wagon estate gt s rs roadster spyder spider convertible cabrio cabriolet performance series edition version model the and de la le l coupe sportif sportive berline luxe luxury touring quattro amg m sportline line").split(" "));
function distinctiveTokens(value) {
  return (String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((t) => (t.length >= 2 || /\d/.test(t)) && !GENERIC_MODEL_TOKENS.has(t));
}
function rankCars(r) {
  const bk = brandKey(r.brand); if (!bk) return [];
  const responseText = [r.model, r.generation, r.variant].filter(Boolean).join(" ");
  const responseTokens = new Set(distinctiveTokens(responseText));
  if (!responseTokens.size) return [];
  const tunerNames = new Set(["brabus", "mansory", "manhart", "manthey", "alpina", "singer", "hennessey", "novitec", "prior", "techart", "ruf"]);
  const brandTokens = new Set(distinctiveTokens(r.brand));
  return CARS_DB.filter((c) => brandKey(c.marque) === bk).map((c) => {
    const modelText = String(c.modele).replace(/\([^)]*\)/g, " ");
    const required = [...new Set(distinctiveTokens(modelText))];
    const modelBrandTokens = distinctiveTokens(c.marque);
    const isTuner = modelBrandTokens.some((t) => tunerNames.has(t)) || [...tunerNames].some((t) => brandKey(c.marque).includes(t));
    if (!required.length || (isTuner && ![...brandTokens].some((t) => tunerNames.has(t)))) return null;
    const hits = required.filter((t) => responseTokens.has(t));
    const full = hits.length === required.length;
    // All distinctive tokens (including numeric tokens) must match exactly; threshold 10 is a full match.
    const score = full ? 10 + required.length : hits.length / required.length * 10;
    return { car: c, score, full, any: full && score >= 10 };
  }).filter((x) => x && x.any).sort((a, b) => b.score - a.score || a.car.modele.length - b.car.modele.length).slice(0, 6);
}
function applyUnknown(r) {
  $("marque").value = String(r.brand).slice(0, 40); $("modele").value = [r.model, r.generation || "", r.variant || ""].filter(Boolean).join(" ").trim().slice(0, 60);
  updateBrandLogo(); showModelCard();
  aiSpec = { annee: +r.year || null, puissance: +r.power || null, prod: +r.production ? r.production + " ex." : "", prixCourant: +r.price_eur || null };
  if (aiSpec.prixCourant) $("prix-perso").value = aiSpec.prixCourant;
  if (CATS.includes(r.category)) $("categorie").value = r.category;
  showRarity(noteRarete(aiSpec));
}
function showResult(r, source) {
  const ranked = rankCars(r), best = ranked[0]?.car || null;
  const conf = Number(r.confidence) || 0, name = best ? best.marque + " " + best.modele : r.brand + " " + r.model;
  aiSuggestion = { car: best || { marque: r.brand, modele: r.model }, src: [source] };
  if (best) { applyCandidate(best); aiSpec = null; }
  else if (source === "Gemini") applyUnknown(r);
  else { $("marque").value = String(r.brand || "").slice(0, 40); $("modele").value = ""; updateBrandLogo(); showModelCard(); }
  const unresolved = !best && source !== "Gemini";
  $("ai-text").innerHTML = `${unresolved ? "Aucun modèle précis reconnu" : `Véhicule identifié : <b>${esc(name)}</b>`}${conf ? `<div class="src-line">Confiance : ${Math.round(Math.min(1, conf) * 100)} %</div>` : ""}${!best && !unresolved ? `<div class="src-line">Pas encore de fiche pour ce modèle : le formulaire est rempli avec une estimation, à vérifier.</div>` : ""}<div class="sugg-list"></div>`;
  const list = $("ai-text").querySelector(".sugg-list");
  const suggestions = ranked.map((x) => ({ car: x.car, label: x.car.marque + " " + x.car.modele }));
  (r.alternatives || []).filter((a) => a && a.brand && a.model).forEach((a) => {
    const match = rankCars(a)[0];
    if (match && !suggestions.some((x) => x.car === match.car)) suggestions.push({ car: match.car, label: match.car.marque + " " + match.car.modele });
  });
  if (suggestions.length) list.insertAdjacentHTML("beforebegin", `<div class="src-line">Propositions ${esc(source)}</div>`);
  const chip = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = label; b.onclick = fn; list.appendChild(b); };
  suggestions.slice(0, 3).forEach((x) => chip((source === "Gemini" ? "Gemini · " : "") + x.label, () => { aiSpec = null; aiSuggestion = { car: x.car, src: [source] }; applyCandidate(x.car); }));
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
      const parts = [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(src, 1024) } }];
      let r = await askGemini(parts, gem);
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
