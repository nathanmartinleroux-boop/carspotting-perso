/* SpotGarage - correctif de reconnaissance (chargé après app.js) */
/* Poids de chaque source Google : l'hypothèse principale et le logo pèsent plus qu'une étiquette générique. */
const RECOG_WT = { guess: 4, logo: 3, entity: 2, title: 1.5, ocr: 1.2, url: 1, label: 0.5 };
/* Chaque mot du modèle vaut 2 points s'il contient un chiffre ou fait plus de 3 lettres, sinon 1. */
const RECOG_TOK = new Map(CARS_DB.map((c) => [c, modelToks(c).map((x) => [x, /\d/.test(x) || x.length > 3 ? 2 : 1])]));
function recogBrands(set) {
  const f = BRAND_TOK.filter((o) => o.w.every((x) => set.has(x))).map((o) => o.b);
  Object.keys(BRAND_ALIASES).forEach((a) => { if (set.has(a)) BRAND_ALIASES[a].forEach((b) => f.push(b)); });
  return [...new Set(f)];
}
/* Reconnaît marque + modèle dans un texte, même partiel (« ferrari 296 », « aventador svj », « bmw c63 », « huracan »). */
matchIn = function (text, brandless) {
  const raw = toks(text); if (!raw.length) return [];
  const set = new Set(raw), joined = " " + raw.join(" ") + " ", brands = recogBrands(set), hits = [];
  if (!brands.length && !brandless) return [];
  const hit = (x) => set.has(x) || (x.length >= 3 && joined.includes(x)) || (/^\d+$/.test(x) && raw.some((t) => /[a-z]/.test(t[0]) && t.slice(-x.length) === x));
  CARS_DB.forEach((c) => {
    if (brands.length && !brands.includes(c.marque)) return;
    const tp = RECOG_TOK.get(c); if (!tp || !tp.length) return;
    let s = 0, max = 0, strong = 0, strongHit = 0;
    tp.forEach(([x, p]) => { max += p; if (p === 2) strong++; if (hit(x)) { s += p; if (p === 2) strongHit++; } });
    const ok = brands.length ? (strongHit === strong && (s >= 3 || max < 3)) : (s === max || (strong >= 2 && strongHit === strong));
    if (ok && s >= 2) hits.push({ c, s: s + (brands.length ? 2 : 0) });
  });
  return hits;
};
matchBrand = function (texts) {
  const modelScores = new Map();
  texts.forEach((x) => {
    const t = x.t || x, kind = x.k || "label";
    matchIn(t, kind !== "label").forEach((h) => {
      const weight = RECOG_WT[kind] || 1;
      modelScores.set(h.c.marque, (modelScores.get(h.c.marque) || 0) + h.s * weight);
    });
  });
  if (modelScores.size) return [...modelScores].sort((a, b) => b[1] - a[1])[0][0];
  const trusted = texts.filter((x) => ["guess", "entity", "logo"].includes(x.k));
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
googleVision = async function (dataUrl) {
  const b64 = await shrink(dataUrl, 1200); if (!b64) return [];
  const body = { requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 30 }, { type: "WEB_IMAGE_ANNOTATION", maxResults: 20 }, { type: "LOGO_DETECTION", maxResults: 5 }, { type: "TEXT_DETECTION", maxResults: 15 }, { type: "LABEL_DETECTION", maxResults: 10 }, { type: "OBJECT_LOCALIZATION", maxResults: 5 }] }] };
  let r;
  try { r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(GV_KEY()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error("pas de connexion Internet"); }
  if (!r.ok) throw new Error(r.status === 403 ? "API Vision refusée (403) : active l'API Cloud Vision et la facturation sur ton projet Google Cloud" : r.status === 429 ? "quota mensuel atteint (429)" : r.status === 400 ? "clé refusée (400) : clé invalide ou restreinte" : "erreur " + r.status);
  const j = (await r.json()).responses[0] || {}, w = j.webDetection || {}, out = [], seen = new Set();
  const push = (arr, k) => (arr || []).forEach((x) => { const t = typeof x === "string" ? x : ""; if (!t.trim() || seen.has(t)) return; seen.add(t); out.push({ t, k }); });
  push((w.bestGuessLabels || []).map((x) => x.label), "guess");
  push((j.logoAnnotations || []).map((x) => x.description), "logo");
  push((w.webEntities || []).map((x) => x.description), "entity");
  push((w.pagesWithMatchingImages || []).map((x) => (x.pageTitle || "").replace(/\s*[|].*$/, "")), "title");
  push((w.pagesWithMatchingImages || []).map((x) => x.url), "url");
  push((j.textAnnotations || []).map((x) => x.description), "ocr");
  push([...(w.visuallySimilarImages || []), ...(w.partialMatchingImages || [])].map((x) => x.url), "url");
  push((j.localizedObjectAnnotations || []).map((x) => x.name), "label");
  push((j.labelAnnotations || []).map((x) => x.description), "label");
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
  labels.forEach((l) => matchIn(l, false).forEach((h) => add(h.c, "local", h.s)));
  texts.forEach((x) => matchIn(x.t, x.k !== "label").forEach((h) => add(h.c, "google", h.s * (RECOG_WT[x.k] || 1))));
  candidates = [...score.values()].sort((a, b) => ((Number(b.local > 0 && b.google > 0) - Number(a.local > 0 && a.google > 0)) || b.google - a.google || b.local - a.local));
  const read = texts.filter((x) => ["guess", "entity", "logo", "title", "url", "ocr"].includes(x.k)).slice(0, 8)
    .map((x) => `${({ guess: "Hypothèse", entity: "Entité", logo: "Logo", title: "Page", url: "URL", ocr: "Texte" })[x.k]}: ${x.t}`);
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
