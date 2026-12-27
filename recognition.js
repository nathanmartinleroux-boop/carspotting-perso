/* SpotGarage - reconnaissance : Gemini (principal), Google Vision (secours). */
const GEM_KEY = () => (localStorage.getItem("spotgarage_gemini_key") || "").replace(/["'`\s]/g, "");
/* Flash-Lite d'abord (le plus rapide) ; Flash, réflexion réduite, en renfort. */
const LITE = { id: "gemini-3.5-flash-lite" }, LAST = { id: "gemini-flash-lite-latest" }, FLASH = { id: "gemini-flash-latest", think: { thinkingLevel: "low" } };
const GEM_PHOTO = [LITE, LAST, FLASH], GEM_TEXT = [LITE, FLASH, LAST];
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
      const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models/" + m.id + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", ...(m.think ? { thinkingConfig: m.think } : {}) } }) }, m.ms || (models === GEM_TEXT ? (liste ? 90000 : 30000) : 12000));
      const text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
      const o = JSON.parse(text.replace(/```(json)?/g, "").trim());
      return Array.isArray(o) && !liste ? o[0] : o;
    } catch (e) { last = e; if (e.status === 401 || e.status === 403 || /API key/i.test(e.message)) break; }
  }
  throw last;
}
const PROMPT = `Identifie précisément la voiture principale visible. Procède par indices : badges et inscriptions, plaque ou numéro de série, livrée, phares, feux arrière, boucliers, jantes, proportions.
Détermine toujours la génération, sans te fier à la seule silhouette :
- Porsche 911 : G (1974-1989, pare-chocs à soufflets) ; 964 (1989-1994, boucliers lisses, phares dressés) ; 993 (1994-1998, phares ovales très inclinés, ailes arrière larges) ; 996 (1998-2005, phares « œuf au plat ») ; 997 (2004-2012, phares ovales, clignotants séparés) ; 991 (2012-2019, plus longue, feux arrière fins et séparés) ; 992 (2019 et après, bandeau lumineux arrière, poignées affleurantes).
- Bentley Continental GT : I (2003-2011, flancs ronds et lisses) ; II (2011-2018, arête de hanche arrière très marquée) ; III (2018-2024, phares taillés comme du cristal, feux arrière ovales) ; IV (2024 et après, un seul phare par côté).
Cherche les séries très limitées, exemplaires uniques, collaborations et préparations : Singer (base 964, « Reimagined by Singer »), Porsche Sonderwunsch, McLaren MSO, Bugatti sur mesure (Solitaire, Sur Mesure), Ferrari Special Projects, Lamborghini Ad Personam, Rolls-Royce Coachbuild, Bentley Mulliner, Brabus, Mansory, Manthey, RUF, livrées de marques de luxe. N'annonce une série, un préparateur ou une collaboration que si un indice visible le prouve ; sinon laisse "edition" vide.
Réponds uniquement en JSON valide, sans Markdown : {"brand":"marque","model":"nom commercial sans la marque","generation":"code ou chiffre de génération","variant":"version ou finition","edition":"série spéciale, exemplaire unique, collaboration ou préparation prouvée, sinon vide","year":0,"power":0,"production":0,"price_eur":0,"category":"","confidence":0.0,"alternatives":[{"brand":"","model":"","variant":""}]}. year, power (ch), production (exemplaires) et price_eur : 0 si tu n'es pas sûr. confidence entre 0 et 1, basse en cas de doute.`;
/* Réponse rapide, puis second avis d'un modèle plus précis pour les cas douteux ou les familles faciles à confondre. */
async function identifier(parts, key) {
  const r = await askGemini(parts, key), difficile = (x) => !x || !x.brand || (Number(x.confidence) || 0) < 0.85 || x.edition || /porsche|bentley|bugatti|mclaren|ferrari|singer|lamborghini/i.test(x.brand);
  if (!difficile(r)) return r;
  try { const s = await askGemini(parts, key, [{ ...FLASH, ms: 30000 }]); if (s && s.brand && s.model) return s; } catch (e) {}
  return r;
}
/* Une série spéciale absente de la fiche trouvée garde son nom complet. */
const couvre = (car, r) => !r.edition || mots(r.edition).filter((w) => !mots(car.marque).includes(w)).every((w) => mots(car.modele).includes(w));
const nomComplet = (r) => [...new Set([r.model, r.generation, r.variant, r.edition].filter(Boolean).join(" ").split(/\s+/))].join(" ");
const flat = (s) => norm(s).replace(/[^a-z0-9]+/g, "");
const BRAND_ALIAS = { vw: "volkswagen", chevy: "chevrolet", mercedes: "mercedesbenz", mercedesamg: "mercedesbenz", alfa: "alfaromeo", delorean: "dmc", bmwm: "bmw" };
const brandKey = (b) => BRAND_ALIAS[flat(b)] || flat(b);
/* Correspondance stricte : tous les mots du nom de la fiche doivent figurer dans la réponse ; la fiche la plus précise gagne. */
const TUNERS = ["brabus", "mansory", "manhart", "manthey", "alpina", "singer", "hennessey", "novitec", "prior", "techart", "ruf"];
const mots = (v) => norm(String(v || "")).match(/[a-z0-9]+/g) || [];
function rankCars(r) {
  const bk = brandKey(r.brand); if (!bk) return [];
  const vus = new Set(mots([r.model, r.generation, r.variant].filter(Boolean).join(" ")));
  const colle = flat([r.model, r.variant].filter(Boolean).join(""));
  if (!vus.size) return [];
  return CARS_DB.filter((c) => brandKey(c.marque) === bk && (!TUNERS.some((t) => flat(c.marque).includes(t)) || TUNERS.some((t) => flat(r.brand).includes(t)))).map((c) => {
    const nom = String(c.modele).replace(/\([^)]*\)/g, " "), need = [...new Set(mots(nom))].filter((w) => !mots(c.marque).includes(w));
    const gen = (String(c.modele).match(/\(([^)]*)\)/) || [])[1];
    const code = (v) => (String(v || "").toLowerCase().match(/\b(\d{3}|[a-z]\d{2,3})\b/g) || []), ici = code(gen), lu = code(r.generation);
    const contraire = ici.length && lu.length && !ici.some((x) => lu.includes(x));
    const ok = !contraire && need.length && (need.every((w) => vus.has(w)) || flat(nom) === colle);
    let score = need.length * 10;
    if (gen && vus.has(flat(gen))) score += 5;
    if (r.year && c.annee) score -= Math.min(6, Math.abs(r.year - c.annee) / 3);
    return ok ? { car: c, score, full: true, any: true } : null;
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 6);
}
function applyUnknown(r) {
  $("marque").value = String(r.brand).slice(0, 40); $("modele").value = nomComplet(r).slice(0, 60);
  updateBrandLogo(); showModelCard();
  aiSpec = { annee: +r.year || null, puissance: +r.power || null, prod: +r.production ? r.production + " ex." : "", prixCourant: +r.price_eur || null };
  if (aiSpec.prixCourant) $("prix-perso").value = aiSpec.prixCourant;
  if (CATS.includes(r.category)) $("categorie").value = r.category;
  showRarity(noteRarete(aiSpec));
}
function showResult(r, source) {
  const ranked = rankCars(r), best = ranked[0]?.car && couvre(ranked[0].car, r) ? ranked[0].car : null;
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
/* Cinq identifications par IA et par jour ; la saisie à la main reste illimitée.
   Compté sur l'appareil : le serveur communautaire devra l'imposer de son côté. */
const SGScans = window.SGScans = (() => {
  const MAX = 5, CLE = "paddock_scans", jour = () => new Date().toLocaleDateString("fr-CA");
  const lire = () => { try { const v = JSON.parse(localStorage.getItem(CLE)); if (v?.d === jour()) return v; } catch (e) {} return { d: jour(), n: 0 }; };
  const ecrire = (n) => { try { localStorage.setItem(CLE, JSON.stringify({ d: jour(), n })); } catch (e) {} };
  return {
    MAX, reste: () => Math.max(0, MAX - lire().n),
    prendre: () => { const n = lire().n; if (n >= MAX) return false; ecrire(n + 1); return true; },
    rendre: () => ecrire(Math.max(0, lire().n - 1))
  };
})();
const QUOTA = "Tes 5 scans IA du jour sont utilisés. Saisis la marque et le modèle : c'est illimité.";

async function analyzePhoto() {
  const id = ++scanId, src = $("preview").src; aiSuggestion = null; aiSpec = null;
  $("ai-result").classList.add("hidden"); if (!src) return;
  const status = $("ai-status"), say = (t) => { status.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + t; status.classList.remove("hidden"); };
  const errors = []; let done = false;
  let pris = false;
  try {
    let gem = GEM_KEY(), gv = GV_KEY();
    if (!gem && !gv) errors.push("Aucune clé enregistrée : ouvre les Réglages (⚙) et ajoute une clé Gemini.");
    if (gem || gv) { pris = SGScans.prendre(); if (!pris) { errors.push(QUOTA); gem = gv = ""; } }
    if (gem) try {
      say("Identification avec Gemini…");
      const parts = [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(src, 1024) } }];
      let r = await identifier(parts, gem);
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
  if (pris && !done) SGScans.rendre();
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
