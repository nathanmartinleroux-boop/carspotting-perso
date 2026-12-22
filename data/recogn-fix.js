/* SpotGarage - correctif de reconnaissance (chargé après app.js) */
/* Seuls les noms commerciaux et leurs parenthèses explicites servent d'indices.
   La description, l'historique et les anecdotes ne sont jamais consultés. */
const RECOG_GENERIC = new Set(("car motor vehicle automobile vehicle supercar sports sport sedan sports sedan subcompact grand tourer touring performance luxury hot hatch hatchback suv coupe convertible cabriolet roadster van minivan pickup wagon taxi limousine vehicle class automobile racer classic antique vintage edition series version model car brand").split(/\s+/));
const RECOG_WT = { guess: 4, logo: 3, entity: 2, page: 1.5, title: 1.5, ocr: 1.2, url: 1, label: 0.5 };
const RECOG_BRAND_WORDS = new Set(BRAND_TOK.flatMap((o) => o.w));
const RECOG_MODELS = CARS_DB.map((c, index) => {
  const forms = [String(c.modele || "").split("(")[0].trim(), ...(String(c.modele || "").match(/\(([^()]*)\)/g) || []).map((x) => x.slice(1, -1).trim())];
  const variants = forms.map((form) => {
    const words = toks(form);
    const specific = [...new Set(words.filter((x) => !RECOG_GENERIC.has(x) && !RECOG_BRAND_WORDS.has(x)))];
    return { words, specific, exact: words.join(" ") };
  }).filter((x) => x.specific.length);
  return { c, index, variants };
});
function recogBrands(set) {
  const f = BRAND_TOK.filter((o) => o.w.every((x) => set.has(x))).map((o) => o.b);
  Object.keys(BRAND_ALIASES).forEach((a) => { if (set.has(a)) BRAND_ALIASES[a].forEach((b) => f.push(b)); });
  return [...new Set(f)];
}
/* Un libellé de classe ou une marque seule ne suffit jamais. La correspondance
   porte sur un identifiant spécifique du nom/alias et sur des mots entiers. */
matchIn = function (text, brandless) {
  const words = toks(text); if (!words.length) return [];
  const set = new Set(words), brands = recogBrands(set), candidates = [];
  RECOG_MODELS.forEach(({ c, index, variants }) => {
    if (brands.length && !brands.includes(c.marque)) return;
    let best = null;
    variants.forEach((v) => {
      const hits = v.specific.filter((x) => set.has(x));
      if (!hits.length) return;
      const full = v.words.length > 0 && v.words.every((x) => set.has(x));
      const score = hits.length * 2 + (full ? 4 : 0) - v.specific.length * 0.01;
      if (!best || score > best.score) best = { score, hits: hits.length, full };
    });
    if (best) candidates.push({ c, index, ...best });
  });
  if (!candidates.length) return [];
  candidates.sort((a, b) => Number(b.full) - Number(a.full) || b.score - a.score || a.index - b.index);
  const h = candidates[0];
  return [{ c: h.c, s: h.score + (brands.includes(h.c.marque) ? 2 : 0) }];
};
matchBrand = function (texts) {
  const modelScores = new Map();
  texts.filter((x) => (x.k || "label") !== "label").forEach((x) => {
    const t = x.t || x, kind = x.k || "label";
    matchIn(t, kind !== "label").forEach((h) => {
      const weight = RECOG_WT[kind] || 1;
      modelScores.set(h.c.marque, (modelScores.get(h.c.marque) || 0) + h.s * weight);
    });
  });
  if (modelScores.size) return [...modelScores].sort((a, b) => b[1] - a[1])[0][0];
  const trusted = texts.filter((x) => ["logo", "ocr"].includes(x.k));
  const exact = [];
  trusted.forEach((x) => {
    const phrase = norm(x.t || x).replace(/[^a-z0-9]+/g, " ").trim();
    BRAND_TOK.forEach((o) => { if (toks(o.b).join(" ") === phrase) exact.push(o.b); });
    Object.entries(BRAND_ALIASES).forEach(([alias, brands]) => {
      if (toks(alias).join(" ") === phrase) exact.push(...brands);
    });
  });
  return [...new Set(exact)].sort((a, b) => b.length - a.length)[0] || null;
};
/* Re-encode locally before upload: keep the longest edge at 1600 px and the
   base64 payload below 4 MiB (well below Vision's 10 MiB inline-image limit). */
async function visionImageBase64(dataUrl) {
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("photo illisible"));
    img.src = dataUrl;
  });
  let scale = Math.min(1, 1600 / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
  let quality = 0.84;
  for (let i = 0; i < 10; i++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("préparation de la photo impossible");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL("image/jpeg", quality).split(",")[1] || "";
    if (encoded.length <= 4 * 1024 * 1024) return encoded;
    if (quality > 0.68) quality -= 0.08;
    else scale *= 0.8;
  }
  throw new Error("photo trop volumineuse après réduction");
}
googleVision = async function (dataUrl) {
  const b64 = await visionImageBase64(dataUrl);
  const body = { requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 30 }, { type: "LOGO_DETECTION", maxResults: 5 }, { type: "TEXT_DETECTION", maxResults: 15 }, { type: "LABEL_DETECTION", maxResults: 10 }, { type: "OBJECT_LOCALIZATION", maxResults: 5 }] }] };
  let r;
  try { r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(GV_KEY()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error("connexion à Google Vision impossible"); }
  let payload = {};
  try { payload = await r.json(); } catch (_) {}
  if (!r.ok) {
    const message = payload.error?.message || r.statusText || "erreur sans détail";
    throw new Error(`erreur Google Vision (${r.status}) : ${String(message).slice(0, 220)}`);
  }
  const j = payload.responses?.[0] || {}, w = j.webDetection || {}, out = [], seen = new Set();
  const push = (arr, k, value = (x) => x) => (arr || []).forEach((x) => {
    const t = typeof value(x) === "string" ? value(x).trim() : "";
    if (!t || seen.has(k + "\0" + t)) return;
    seen.add(k + "\0" + t);
    out.push({ t, k, ...(Number.isFinite(Number(x?.score)) ? { score: Number(x.score) } : {}) });
  });
  push(w.bestGuessLabels, "guess", (x) => x.label);
  push((j.logoAnnotations || []).filter((x) => Number(x.score) >= 0.6), "logo", (x) => x.description);
  push(w.webEntities, "entity", (x) => x.description);
  push(w.pagesWithMatchingImages, "page", (x) => (x.pageTitle || "").replace(/\s*[|].*$/, ""));
  push(w.pagesWithMatchingImages, "url", (x) => x.url);
  push(w.fullMatchingImages, "url", (x) => x.url);
  push(j.textAnnotations, "ocr", (x) => x.description);
  push([...(w.visuallySimilarImages || []), ...(w.partialMatchingImages || [])], "url", (x) => x.url);
  push(j.localizedObjectAnnotations, "label", (x) => x.name);
  push(j.labelAnnotations, "label", (x) => x.description);
  return out;
};
analyzePhoto = async function () {
  aiSuggestion = null; candidates = []; $("ai-result").classList.add("hidden");
  const src = $("preview").src; if (!src) return;
  const status = $("ai-status"); status.classList.remove("hidden");
  let labels = null, texts = [], cat = "", err = "";
  const localP = withTimeout(ensureModel().then((m) => m.classify($("preview"), 5)).then((r) => r.map((p) => p.className)), 20000).catch(() => null);
  if (GV_KEY()) {
    status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Analyse marque et modèle (Google Vision)…';
    try { texts = await googleVision(src); } catch (e) { err = "Google Vision indisponible : " + esc(String(e.message || e)) + "."; }
    status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Vérification du type de véhicule…';
  } else status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Chargement de l\'IA locale…';
  labels = await localP;
  if (!labels) { labels = []; if (!GV_KEY()) err = "IA locale indisponible (connexion ou chargement)."; }
  AI_TYPES.forEach((k, i) => { if (!cat && labels.some((l) => k.some((s) => l.toLowerCase().includes(s)))) cat = CATS[i]; });
  const score = new Map(), add = (c, source, s) => { const o = score.get(c) || { car: c, local: 0, google: 0 }; o[source] += s; score.set(c, o); };
  texts.filter((x) => x.k !== "label").forEach((x) => matchIn(x.t, true).forEach((h) => add(h.c, "google", h.s * (RECOG_WT[x.k] || 1))));
  candidates = [...score.values()].sort((a, b) => ((Number(b.local > 0 && b.google > 0) - Number(a.local > 0 && a.google > 0)) || b.google - a.google || b.local - a.local));
  const read = texts.filter((x) => ["guess", "entity", "logo", "page", "title", "url", "ocr"].includes(x.k)).slice(0, 8)
    .map((x) => `${({ guess: "Hypothèse", entity: "Entité", logo: "Logo", page: "Page", title: "Page", url: "URL", ocr: "Texte" })[x.k]}: ${x.t}`);
  const readHtml = read.length ? `<div class="src-line">Google Vision a lu : ${esc(read.join(" · "))}</div>` : (GV_KEY() ? `<div class="src-line">Google Vision n'a rien lu de précis sur cette photo.</div>` : "");
  let html;
  if (candidates.length) {
    const t = candidates[0], both = t.local > 0 && t.google > 0;
    aiSuggestion = { car: t.car, src: [t.local > 0 && "IA locale", t.google > 0 && "Google Vision"].filter(Boolean) };
    html = `Proposition${both ? " (deux moteurs d'accord)" : " (" + (t.google ? "Google Vision" : "IA locale") + ")"} : <b>${esc(t.car.marque)} ${esc(t.car.modele)}</b>${readHtml}<div class="sugg-list">` + candidates.slice(0, 6).map((c, i) => `<button type="button" class="chip${c.local && c.google ? " both" : ""}" onclick="pickCandidate(${i})">${esc(c.car.marque)} ${esc(c.car.modele)}<small>${c.local && c.google ? "2 sources" : c.google ? "Google" : "IA"}</small></button>`).join("") + `</div><div class="src-line">Pas le bon modèle ? Touche la bonne proposition, ou tape-le dans « Modèle / variante ».</div>`;
  } else {
    const brand = texts.length ? matchBrand(texts) : null;
    html = `Aucun modèle précis reconnu${labels[0] ? ` — type détecté : <b>${esc(labels[0])}</b>` : ""}.${readHtml}${err ? `<div class="src-line">${err}</div>` : ""}${brand ? `<div class="src-line">Marque détectée : <b>${esc(brand)}</b> — choisis le modèle dans la liste ci-dessous (pré-remplie).</div>` : `<div class="src-line">${GV_KEY() ? "Ce modèle n'est peut-être pas encore dans l'encyclopédie : choisis-le dans la liste ou saisis-le." : "Sans clé Google Vision, l'IA locale donne seulement une catégorie. Tu peux corriger marque et modèle dans les listes ci-dessous."}</div>`}`;
    if (brand) { $("marque").value = brand; updateBrandLogo(); renderModelOptions(""); openPicker("model-options"); }
  }
  status.classList.add("hidden"); $("ai-text").innerHTML = html; $("ai-result").classList.remove("hidden");
  if (aiSuggestion) applyCandidate(aiSuggestion.car); else if (cat) $("categorie").value = cat;
};