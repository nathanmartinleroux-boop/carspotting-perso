/* SpotGarage recognition fixes — loaded after app.js */
function recogBrands(set) {
  const f = [];
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const all = Object.keys(BRANDS || {});
  const t = norm(set);
  all.forEach((b) => { if (t.includes(norm(b))) f.push(b); });
  return [...new Set(f)];
}
matchIn = function (text, brandless) {
  const raw = toks(text); if (!raw.length) return [];
  const brands = recogBrands(text);
  if (!brands.length && !brandless) return [];
  const words = new Set(raw);
  const hits = [];
  CARS_DB.forEach((c) => {
    if (brands.length && !brands.some((b) => b.toLowerCase() === String(c.brand).toLowerCase())) return;
    const model = toks(c.model), brand = toks(c.brand);
    if (!model.length) return;
    let s = 0, max = 0, strong = 0, strongHit = 0;
    model.forEach((w) => { max += w.length >= 3 ? 1 : 0.55; if (words.has(w)) { s += w.length >= 3 ? 1 : 0.55; if (w.length >= 4) { strong++; strongHit++; } } else if (w.length >= 4) strong++; });
    if (brands.length) brand.forEach((w) => { if (words.has(w)) s += 0.3; });
    const ratio = max ? s / max : 0;
    if (ratio >= 0.6 && (strongHit >= 1 || model.length === 1 && model[0].length <= 3 && ratio === 1)) hits.push({ car: c, score: ratio + (brands.length ? 0.25 : 0) });
  });
  hits.sort((a, b) => b.score - a.score);
  return hits;
};
matchBrand = function (texts) {
  const modelScores = new Map();
  texts.forEach((x) => {
    const t = x.t || x, kind = x.k || "label";
    matchIn(t, kind !== "label").forEach((h) => {
      const weight = RECOG_WT[kind] || 1;
      const key = String(h.car.brand);
      modelScores.set(key, (modelScores.get(key) || 0) + h.score * weight);
    });
  });
  if (modelScores.size) return [...modelScores.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const exact = [];
  const trusted = texts.filter((x) => ["guess", "entity", "logo"].includes(x.k));
  trusted.forEach((x) => {
    const names = recogBrands(x.t || x);
    names.forEach((brand) => {
      const normalized = String(x.t || x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
      const exactName = brand.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
      if (normalized === exactName) exact.push(brand);
    });
  });
  return exact[0] || "";
};
googleVision = async function (dataUrl) {
  const key = GV_KEY(); if (!key) throw new Error("Aucune clé API Google Vision enregistrée.");
  const base64 = dataUrl.split(",")[1];
  const body = { requests: [{ image: { content: base64 }, features: [{ type: "LABEL_DETECTION", maxResults: 12 }, { type: "LOGO_DETECTION", maxResults: 8 }, { type: "TEXT_DETECTION", maxResults: 8 }, { type: "WEB_DETECTION", maxResults: 12 }] }] };
  let r;
  try { r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error("Réseau bloqué par CSP ou hors ligne : " + e.message); }
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error?.message || "Erreur Google Vision " + r.status);
  const a = j.responses?.[0] || {};
  const out = { labels: a.labelAnnotations || [], logos: a.logoAnnotations || [], text: a.textAnnotations || [], web: a.webDetection || {} };
  return out;
};
analyzePhoto = async function () {
  const src = $("preview").src; if (!src) return;
  $("ai-result").classList.remove("hidden");
  $("ai-text").innerHTML = "Analyse en cours…";
  let labels = null, texts = [], cat = "", err = "";
  const localP = loadModels();
  if (GV_KEY()) {
    try {
      const v = await googleVision(src);
      labels = v.labels || [];
      (v.logos || []).forEach((x) => texts.push({ t: x.description, k: "logo" }));
      (v.web?.webEntities || []).forEach((x) => { if (x.description) texts.push({ t: x.description, k: "entity" }); });
      (v.web?.visuallySimilarImages || []).forEach((x) => { if (x.url) texts.push({ t: x.url, k: "url" }); });
      (v.web?.pagesWithMatchingImages || []).forEach((x) => { if (x.url) texts.push({ t: x.url, k: "page" }); });
      (v.text || []).forEach((x) => { if (x.description) texts.push({ t: x.description, k: "ocr" }); });
    } catch (e) { err = e.message; }
  }
  labels = labels || await localP;
  const guesses = labels.map((x) => ({ t: x.description, k: "guess" }));
  const candidates = matchIn(texts.concat(guesses).map((x) => x.t).join(" "), true);
  const brand = matchBrand(texts.concat(guesses));
  const model = candidates[0]?.car?.model || "";
  let html;
  if (candidates.length) {
    html = `<b>${brand || candidates[0].car.brand} ${model}</b><br><small>${labels.map((x) => x.description).slice(0, 5).join(", ")}</small>`;
  } else {
    html = `<b>${brand || "Modèle non identifié"}</b><br><small>${labels.map((x) => x.description).slice(0, 5).join(", ") || "Aucun indice exploitable"}</small>`;
  }
  if (err) html += `<br><small class="error">Vision : ${esc(err)}</small>`;
  const details = texts.concat(guesses).filter((x) => x.t).slice(0, 8).map((x) => `<li><b>${({ guess: "Hypothèse", entity: "Entité", logo: "Logo", page: "Page", url: "URL", ocr: "Texte" })[x.k] || x.k} :</b> ${esc(x.t)}</li>`).join("");
  if (details) html += `<ul class="recog-details">${details}</ul>`;
  $("ai-text").innerHTML = html;
  $("apply-ai").dataset.brand = brand || candidates[0]?.car?.brand || "";
  $("apply-ai").dataset.model = model;
};
