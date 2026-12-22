/* SpotGarage - noyau */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-");
const euro = (n) => Number(n).toLocaleString("fr-FR");
const RANK = { "Légendaire": 0, "Très rare": 1, "Rare": 2, "Peu courante": 3, "Commune": 4 };

function loadItems() { try { const a = JSON.parse(localStorage.getItem("spotgarage_items") || "[]"); return Array.isArray(a) ? a.filter((i) => i && typeof i.marque === "string" && typeof i.modele === "string") : []; } catch (e) { return []; } }
const store = { items: loadItems() };
const save = () => { try { localStorage.setItem("spotgarage_items", JSON.stringify(store.items)); } catch (e) { alert("Stockage plein : supprime des spots avec photo."); } };

/* ---------- Rareté automatique (production + valeur) ---------- */
const lastPrice = (ph) => { const k = Object.keys(ph || {}); return k.length ? Number(ph[k[k.length - 1]]) || 0 : 0; };
CARS_DB.forEach((c) => {
  c.prixCourant = Number(c.prixCourant) || lastPrice(c.priceHistory) || null;
  const n = parseInt(String(c.prod || "").replace(/[^0-9]/g, ""), 10) || null;
  let r = "Commune", why = "Modèle de grande série";
  if (n && n <= 100) { r = "Légendaire"; why = n + " exemplaires ou moins"; }
  else if (n && n <= 1000) { r = "Très rare"; why = "environ " + n + " exemplaires"; }
  else if (n && n <= 5000) { r = "Rare"; why = "environ " + n + " exemplaires"; }
  else if (/limit/i.test(c.prod || "")) { r = "Rare"; why = "série limitée"; }
  else if (c.prixCourant >= 1000000) { r = "Très rare"; why = "valeur de collection supérieure au million d'euros"; }
  else if (c.prixCourant >= 200000) { r = "Peu courante"; why = "valeur supérieure à 200 000 €"; }
  else if (c.catBase === "Classique") { r = "Peu courante"; why = "classique : de moins en moins sur les routes"; }
  c.rarete = r; c.rareteWhy = why;
});
const findCar = (mq, mod) => CARS_DB.find((c) => norm(c.marque) === norm(mq) && norm(c.modele) === norm(mod));
const CAR_BRANDS = [...new Set(CARS_DB.map((c) => c.marque))];

/* ---------- Réglages ---------- */
const GV_KEY = () => localStorage.getItem("spotgarage_gv_key") || "";
const gvState = () => { $("gv-state").textContent = GV_KEY() ? "Clé enregistrée sur cet appareil (fin : …" + GV_KEY().slice(-4) + ")." : "Aucune clé : sans elle, seule la forme du véhicule est reconnue. Une clé Google Vision gratuite (1 000 analyses/mois) identifie marque et modèle."; };
const showSettings = (o) => { $("settings").classList.toggle("hidden", !o); if (o) gvState(); };
$("btn-settings").addEventListener("click", () => showSettings(true));
$("settings-close").addEventListener("click", () => showSettings(false));
$("gv-save").addEventListener("click", () => { const k = $("gv-key").value.trim(); if (k && !/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) { alert("Clé invalide : elle doit commencer par AIza."); return; } localStorage.setItem("spotgarage_gv_key", k); $("gv-key").value = ""; gvState(); });
$("gv-clear").addEventListener("click", () => { localStorage.removeItem("spotgarage_gv_key"); gvState(); });

/* ---------- Export en un seul fichier ---------- */
const APP_FILES = ["style.css", "enc.css", "cars-data.js", "data/brands.js", "data/logos.js", "data/models-2.js", "data/models-3.js", "data/models-4.js", "data/models-5.js", "data/models-6.js", "app.js", "stats.js"];
$("btn-download").addEventListener("click", async () => {
  const btn = $("btn-download"), old = btn.textContent; btn.disabled = true; btn.textContent = "Préparation du fichier…";
  try {
    const t = await Promise.all(APP_FILES.map(async (f) => (await fetch(f)).text()));
    if (t.some((x) => !x)) throw 0;
    const sh = (c) => "<script>" + c.replace(/<\/script/gi, "<\\/script") + "<\/script>";
    const cdn = ["chart.js@4.4.3/dist/chart.umd.min.js", "@tensorflow/tfjs@4.22.0/dist/tf.min.js", "@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js"].map((u) => `<script src="https://cdn.jsdelivr.net/npm/${u}"><\/script>`).join("");
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#080b10"><title>SpotGarage</title><style>${t[0]}\n${t[1]}</style></head><body>${document.querySelector("header").outerHTML}<main>${document.querySelector("main").innerHTML}</main>${["detail", "lightbox", "settings"].map((id) => $(id).outerHTML).join("")}${cdn}${t.slice(2).map(sh).join("")}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a"); a.href = url; a.download = "SpotGarage.html"; a.click();
  } catch (e) { alert("Export impossible : connecte-toi à Internet puis réessaie."); }
  btn.disabled = false; btn.textContent = old;
});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- EXIF : date, heure, position depuis la photo ---------- */
function readExif(buf) {
  const v = new DataView(buf), out = {};
  if (v.byteLength < 8 || v.getUint16(0) !== 0xffd8) return out;
  let o = 2;
  while (o + 4 <= v.byteLength) {
    if (v.getUint8(o) !== 0xff) { o++; continue; }
    const m = v.getUint16(o), len = v.getUint16(o + 2);
    if (m === 0xffe1 && len > 10 && v.getUint32(o + 4) === 0x45786966) { parseTiff(v, o + 10, out); break; }
    if (m === 0xffda) break;
    o += 2 + len;
  }
  return out;
}
function parseTiff(v, b, out) {
  const le = v.getUint16(b) === 0x4949; if (!le && v.getUint16(b) !== 0x4d4d) return;
  const r16 = (p) => v.getUint16(p, le), r32 = (p) => v.getUint32(p, le), end = v.byteLength;
  const ifd0 = b + r32(b + 4), n = r16(ifd0); let gps = 0, ex = 0;
  for (let i = 0; i < n && ifd0 + 14 + i * 12 <= end; i++) { const e = ifd0 + 2 + i * 12, t = r16(e); if (t === 0x8825) gps = b + r32(e + 8); if (t === 0x8769) ex = b + r32(e + 8); }
  if (ex) for (let i = 0; i < r16(ex) && ex + 14 + i * 12 <= end; i++) {
    const e = ex + 2 + i * 12, t = r16(e);
    if ((t === 0x9003 || t === 0x9004) && !out.dt && r32(e + 4) > 4) { const p = b + r32(e + 8); let s = ""; for (let k = 0; k < 19 && p + k < end; k++) s += String.fromCharCode(v.getUint8(p + k)); if (/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}/.test(s)) out.dt = s; }
  }
  if (gps) {
    const rat = (p) => r32(p) / (r32(p + 4) || 1); let lat = 0, lon = 0, lr = "N", lo = "E";
    for (let i = 0; i < r16(gps) && gps + 14 + i * 12 <= end; i++) {
      const e = gps + 2 + i * 12, t = r16(e), p = b + r32(e + 8);
      if (t === 1) lr = String.fromCharCode(v.getUint8(p));
      if (t === 2 && p + 24 <= end) lat = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600;
      if (t === 3) lo = String.fromCharCode(v.getUint8(p));
      if (t === 4 && p + 24 <= end) lon = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600;
    }
    if (lat || lon) out.gps = [lr === "S" ? -lat : lat, lo === "W" ? -lon : lon];
  }
}
async function applyExif(file) {
  $("lieu-src").textContent = "";
  let x = {}; try { x = readExif(await file.slice(0, 400000).arrayBuffer()); } catch (e) {}
  if (x.dt) { $("date").value = x.dt.slice(0, 10).replace(/:/g, "-"); $("heure").value = x.dt.slice(11, 16); $("photo-meta").textContent = "Date et heure extraites de la photo."; }
  else $("photo-meta").textContent = "Pas de date dans cette photo (fréquent après un envoi par message) : vérifie le formulaire.";
  if (x.gps) {
    $("lieu-src").textContent = "Localisation de la photo en cours…";
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=json&lat=" + x.gps[0].toFixed(6) + "&lon=" + x.gps[1].toFixed(6) + "&accept-language=fr");
      const a = (await r.json()).address || {};
      const lieu = [a.road || a.pedestrian || a.footway, a.suburb || a.city_district || a.village || a.town || a.city].filter(Boolean).slice(0, 2).join(", ");
      if (lieu) { $("lieu").value = lieu.slice(0, 80); $("lieu-src").textContent = "Lieu extrait de la photo."; } else $("lieu-src").textContent = "";
    } catch (e) { $("lieu-src").textContent = "Position présente mais lieu non résolu (connexion ?)."; }
  }
}

/* ---------- Reconnaissance : Google Vision (marque + modèle) et IA locale (type) ---------- */
let aiModel = null, aiSuggestion = null, candidates = [];
let modelPromise = null;
async function ensureModel() {
  if (aiModel) return aiModel;
  if (modelPromise) return modelPromise;
  modelPromise = (async () => {
    try {
      const loadScript = (src) => new Promise((resolve, reject) => {
        const script = document.createElement("script"); script.src = src; script.onload = resolve;
        script.onerror = () => reject(new Error("Bibliothèque IA inaccessible")); document.head.appendChild(script);
      });
      if (typeof window.tf === "undefined") await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
      if (typeof window.mobilenet === "undefined") await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js");
      if (typeof window.mobilenet === "undefined") throw new Error("MobileNet indisponible");
      aiModel = await window.mobilenet.load({ version: 2, alpha: 1.0 });
      return aiModel;
    } catch (e) { modelPromise = null; throw e; }
  })();
  return modelPromise;
}
const AI_TYPES = [["sports car", "convertible", "coupe", "cabriolet", "racer"], ["limousine", "sedan", "cab"], ["antique", "classic", "vintage", "model t"], ["minivan", "suv", "jeep", "pickup", "wagon", "hatchback", "taxi", "minibus"]];
const CATS = ["Sportive", "Luxe", "Classique", "Quotidienne"];
const toks = (s) => norm(s).replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter((w) => w.length > 1);
const BRAND_TOK = CAR_BRANDS.map((b) => ({ b, w: toks(b) }));
const BRAND_ALIASES = { "mercedes": ["Mercedes-Benz", "Mercedes-AMG"], "amg": ["Mercedes-AMG"], "vw": ["Volkswagen"], "chevy": ["Chevrolet"], "vette": ["Chevrolet"], "lambo": ["Lamborghini"], "aston": ["Aston Martin"], "alfa": ["Alfa Romeo"], "jag": ["Jaguar"], "vettel": [] };
const modelToks = (c) => toks(String(c.modele).replace(/\([^)]*\)/g, " "));
/* Reconnaît marque + modèle dans un texte, même partiel (ex. « Ferrari 296 », « Aventador svj », « Mercedes C63 »). */
function matchIn(text) {
  const raw = toks(text), set = new Set(raw), hits = [];
  const found = BRAND_TOK.filter((o) => o.w.every((x) => set.has(x))).map((o) => o.b);
  Object.keys(BRAND_ALIASES).forEach((a) => { if (set.has(a)) BRAND_ALIASES[a].forEach((b) => { if (CAR_BRANDS.includes(b)) found.push(b); }); });
  [...new Set(found)].forEach((b) => CARS_DB.forEach((c) => {
    if (c.marque !== b) return;
    const w = modelToks(c); if (!w.length) return;
    let s = 0;
    w.forEach((x) => { const hit = set.has(x) || (/^\d+$/.test(x) && raw.some((t) => /[a-z]/.test(t[0]) && t.slice(-x.length) === x)); if (hit) s += (/\d/.test(x) || x.length > 3) ? 2 : 1; });
    const need = w.some((x) => /\d/.test(x) || x.length > 3) ? 3 : 2;
    if (s >= need) hits.push({ c, s });
  }));
  return hits;
}
function matchBrand(texts) {
  const set = new Set(toks(texts.join(" "))), found = BRAND_TOK.filter((o) => o.w.every((x) => set.has(x))).map((o) => o.b);
  Object.keys(BRAND_ALIASES).forEach((a) => { if (set.has(a)) BRAND_ALIASES[a].forEach((b) => found.push(b)); });
  return found.sort((a, b) => b.length - a.length)[0] || null;
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
const shrink = (src, max) => new Promise((res) => { const im = new Image(); im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.82).split(",")[1]); }; im.onerror = () => res(null); im.src = src; });
async function googleVision(dataUrl) {
  const b64 = await shrink(dataUrl, 1200); if (!b64) return [];
  const body = { requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 30 }, { type: "LOGO_DETECTION", maxResults: 5 }, { type: "LABEL_DETECTION", maxResults: 10 }, { type: "OBJECT_LOCALIZATION", maxResults: 5 }] }] };
  const r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(GV_KEY()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status);
  const j = (await r.json()).responses[0] || {}, w = j.webDetection || {};
  const list = [...(w.bestGuessLabels || []).map((x) => x.label), ...(j.logoAnnotations || []).map((x) => x.description), ...(w.webEntities || []).map((x) => x.description), ...(w.pagesWithMatchingImages || []).map((x) => (x.pageTitle || "").replace(/\|.*$/, "")), ...(j.localizedObjectAnnotations || []).map((x) => x.name), ...(j.labelAnnotations || []).map((x) => x.description)].filter(Boolean);
  return [...new Set(list)];
}
async function analyzePhoto() {
  aiSuggestion = null; candidates = []; $("ai-result").classList.add("hidden");
  const src = $("preview").src; if (!src) return;
  const status = $("ai-status"); status.classList.remove("hidden");
  let labels = null, texts = [], cat = "", err = "";
  const localP = withTimeout(ensureModel().then((m) => m.classify($("preview"), 5)).then((r) => r.map((p) => p.className)), 20000).catch(() => null);
  if (GV_KEY()) {
    status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Analyse marque et modèle (Google Vision)…';
    try { texts = await googleVision(src); } catch (e) { err = "Google Vision indisponible (clé, quota ou connexion : " + esc(String(e.message || e)) + ")."; }
    status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Vérification du type de véhicule…';
  } else status.innerHTML = '<span class="spinner" aria-hidden="true"></span> Chargement de l\'IA locale…';
  labels = await localP;
  if (!labels) { labels = []; if (!GV_KEY()) err = "IA locale indisponible (connexion ou chargement)."; }
  AI_TYPES.forEach((k, i) => { if (!cat && labels.some((l) => k.some((s) => l.toLowerCase().includes(s)))) cat = CATS[i]; });
  const score = new Map(), add = (c, source, s) => { const o = score.get(c) || { car: c, local: 0, google: 0 }; o[source] += s; score.set(c, o); };
  labels.forEach((l) => matchIn(l).forEach((h) => add(h.c, "local", h.s)));
  texts.forEach((t) => matchIn(t).forEach((h) => add(h.c, "google", h.s)));
  candidates = [...score.values()].filter((o) => o.google + o.local > 0).sort((a, b) => ((Number(b.local > 0 && b.google > 0) - Number(a.local > 0 && a.google > 0)) || b.google - a.google || b.local - a.local));
  let html;
  if (candidates.length) {
    const t = candidates[0], both = t.local > 0 && t.google > 0;
    aiSuggestion = { car: t.car, src: [t.local > 0 && "IA locale", t.google > 0 && "Google Vision"].filter(Boolean) };
    html = `Proposition${both ? " (deux moteurs d'accord)" : " (" + (t.google ? "Google Vision" : "IA locale") + ")"} : <b>${esc(t.car.marque)} ${esc(t.car.modele)}</b><div class="src-line">Google Vision a lu : ${esc(texts.slice(0, 5).join(", ")) || "—"}</div><div class="sugg-list">` + candidates.slice(0, 6).map((c, i) => `<button type="button" class="chip${c.local && c.google ? " both" : ""}" onclick="pickCandidate(${i})">${esc(c.car.marque)} ${esc(c.car.modele)}<small>${c.local && c.google ? "2 sources" : c.google ? "Google" : "IA"}</small></button>`).join("") + `</div><div class="src-line">Pas le bon modèle ? Tape-le dans « Modèle / variante » : la liste se filtre au fur et à mesure.</div>`;
  } else {
    const brand = texts.length ? matchBrand(texts) : null;
    html = `Aucun modèle précis reconnu${labels[0] ? ` — type détecté : <b>${esc(labels[0])}</b>` : ""}.${texts.length ? `<div class="src-line">Google Vision a lu : ${esc(texts.slice(0, 5).join(", "))}</div>` : ""}${err ? `<div class="src-line">${esc(err)}</div>` : ""}${brand ? `<div class="src-line">Marque détectée : <b>${esc(brand)}</b> — choisis le modèle dans la liste ci-dessous (pré-remplie).</div>` : `<div class="src-line">${GV_KEY() ? "Ce modèle n'est peut-être pas encore dans l'encyclopédie : choisis-le dans la liste ou saisis-le." : "Sans clé Google Vision, l'IA locale donne seulement une catégorie. Tu peux corriger marque et modèle dans les listes ci-dessous."}</div>`}`;
    if (brand) { $("marque").value = brand; updateBrandLogo(); renderModelOptions(""); openPicker("model-options"); }
  }
  status.classList.add("hidden"); $("ai-text").innerHTML = html; $("ai-result").classList.remove("hidden");
  if (aiSuggestion) applyCandidate(aiSuggestion.car); else if (cat) $("categorie").value = cat;
}
function applyCandidate(c) { $("marque").value = c.marque; $("modele").value = c.modele; updateBrandLogo(); renderModelOptions(""); closePicker("brand-options"); closePicker("model-options"); showModelCard(); }
window.pickCandidate = (i) => { const c = candidates[i]; if (c) { aiSuggestion = { car: c.car, src: [c.local > 0 && "IA locale", c.google > 0 && "Google Vision"].filter(Boolean) }; applyCandidate(c.car); } };
$("ai-dismiss").addEventListener("click", () => $("ai-result").classList.add("hidden"));

/* ---------- Photos ---------- */
function readPhoto(file) {
  if (!file.type.startsWith("image/")) { alert("Ce fichier n'est pas une image."); return; }
  const r = new FileReader();
  r.onload = async () => { const img = $("preview"); img.src = r.result; $("preview-zone").classList.remove("hidden"); await applyExif(file); try { if (img.decode) await img.decode(); else await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; }); } catch (e) {} analyzePhoto(); };
  r.readAsDataURL(file);
}
$("input-cam").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));
$("input-gal").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));

/* ---------- Photos d'encyclopédie (Wikipédia, mises en cache sur l'appareil) ---------- */
const WIKI_KEY = "spotgarage_wiki_v1";
const wikiCache = () => { try { return JSON.parse(localStorage.getItem(WIKI_KEY)) || {}; } catch (e) { return {}; } };
const wikiSave = (o) => { try { localStorage.setItem(WIKI_KEY, JSON.stringify(o)); } catch (e) {} };
function wikiTitles(c) {
  const base = String(c.modele).replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim(), w = base.split(" "), t = [c.marque + " " + base];
  for (let i = w.length - 1; i > 0; i--) t.push(c.marque + " " + w.slice(0, i).join(" "));
  t.push(c.marque);
  return [...new Set(t)].slice(0, 5);
}
async function wikiPhotos(c) {
  const key = c.marque + "|" + c.modele, cache = wikiCache();
  if (cache[key]) return cache[key];
  for (const title of wikiTitles(c)) {
    try {
      const r = await fetch("https://en.wikipedia.org/api/rest_v1/page/media-list/" + encodeURIComponent(title.replace(/ /g, "_")));
      if (!r.ok) continue;
      const items = (await r.json()).items || [];
      const urls = items.filter((it) => it.type === "image" && /\.(jpe?g|png)$/i.test(it.title || "") && !/logo|icon|map|badge|emblem|flag|diagram|chart|coat/i.test(it.title || "")).map((it) => {
        const s = it.srcset && it.srcset.length ? [...it.srcset].sort((a, b) => Math.abs((parseInt((b.src.match(/\/(\d+)px-/) || [])[1], 10) || 9999) - 480) - Math.abs((parseInt((a.src.match(/\/(\d+)px-/) || [])[1], 10) || 9999) - 480))[0].src : null;
        return s ? (s.startsWith("//") ? "https:" + s : s) : null;
      }).filter(Boolean);
      if (urls.length) { cache[key] = [...new Set(urls)].slice(0, 4); wikiSave(cache); return cache[key]; }
    } catch (e) {}
  }
  cache[key] = []; wikiSave(cache); return [];
}
function hydratePhotos(root) {
  if (!root) return;
  root.querySelectorAll("[data-pk]").forEach((el) => {
    if (el.dataset.done) return; el.dataset.done = "1";
    const i = el.dataset.pk.indexOf("|"), mq = el.dataset.pk.slice(0, i), mod = el.dataset.pk.slice(i + 1), c = findCar(mq, mod); if (!c) return;
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return; io.disconnect();
      wikiPhotos(c).then((p) => {
        if (!p.length) { el.classList.add("no-photo"); return; }
        if (el.classList.contains("gal")) { el.innerHTML = p.slice(0, 4).map((u) => `<img src="${esc(u)}" alt="${esc(c.marque)} ${esc(c.modele)}" loading="lazy">`).join(""); el.querySelectorAll("img").forEach((im) => im.addEventListener("click", () => { $("lightbox-img").src = im.src; $("lightbox").classList.remove("hidden"); })); }
        else { el.style.backgroundImage = `url("${p[0]}")`; el.classList.add("has-photo"); el.innerHTML = ""; }
      });
    }), { rootMargin: "500px" });
    io.observe(el);
  });
}

/* ---------- Fiche modèle ---------- */
function priceChart(ph) {
  const ys = Object.keys(ph), vs = ys.map((y) => Number(ph[y])), mn = Math.min(...vs), mx = Math.max(...vs), last = vs[vs.length - 1], tr = mn ? Math.round(100 * (last - mn) / mn) : 0;
  return `<div class="price-box"><h3>Valeur estimée</h3><div class="now">${euro(last)} €</div><small>${tr >= 0 ? "+" + tr + " % depuis le point bas" : Math.abs(tr) + " % sous le sommet"} · estimation indicative</small><div class="chart">` + ys.map((y) => `<div style="height:${20 + 80 * (Number(ph[y]) - mn) / (mx - mn || 1)}%" title="${esc(y)} : ${euro(ph[y])} €"><span>${esc(y)}</span></div>`).join("") + `</div></div>`;
}
function modelCardHtml(c) {
  const b = window.BRANDS && BRANDS[c.marque];
  return `<div class="gal photo-ph" data-pk="${esc(c.marque)}|${esc(c.modele)}"></div><div class="mc-head"><b>${esc(c.marque)} ${esc(c.modele)}</b><span class="badge b-${slug(c.rarete)}">${esc(c.rarete)}</span></div>
    <p class="mc-sub">${esc(c.annee || "—")}${c.pays ? " · " + esc(c.pays) : ""}${c.prod ? " · " + esc(c.prod) : ""}</p>
    <p class="mc-sub">${esc(c.moteur || "—")}${c.puissance ? " · " + esc(c.puissance) + " ch" : ""}${c.vmax ? " · " + esc(c.vmax) + " km/h" : ""}${c.zero100 ? " · 0-100 en " + esc(c.zero100) + " s" : ""}</p>
    <p class="mc-sub">Rareté : ${esc(c.rarete)} (${esc(c.rareteWhy)})</p>
    ${c.history ? `<p class="mc-hist">${esc(c.history)}</p>` : ""}
    ${b ? `<details class="mc-anec"><summary>La marque ${esc(c.marque)}</summary><p>${esc(b[3])}</p><div class="anec">${esc(b[4])}</div></details>` : ""}
    ${Array.isArray(c.anecdotes) && c.anecdotes.length ? `<details class="mc-anec"><summary>Anecdotes du modèle</summary>${c.anecdotes.map((a) => `<div class="anec">${esc(a)}</div>`).join("")}</details>` : ""}
    ${c.priceHistory ? priceChart(c.priceHistory) : ""}`;
}
function showModelCard() {
  const c = findCar($("marque").value, $("modele").value);
  $("custom-block").classList.toggle("hidden", !!c); $("rarete-line").classList.toggle("hidden", !c); $("model-card").classList.toggle("hidden", !c);
  if (!c) return;
  $("model-card").innerHTML = modelCardHtml(c); hydratePhotos($("model-card"));
  $("rarete-badge").className = "badge b-" + slug(c.rarete); $("rarete-badge").textContent = c.rarete; $("rarete-why").textContent = c.rareteWhy;
  $("categorie").value = RANK[c.rarete] <= 1 ? "Rarissime" : CATS.includes(c.catBase) ? c.catBase : "Sportive";
}

/* ---------- Formulaire ---------- */
const brandLogoUrl = (brand) => "https://cdn.simpleicons.org/" + encodeURIComponent((window.BRAND_LOGOS && BRAND_LOGOS[brand]) || (window.BRANDS && BRANDS[brand] && /^[a-z0-9-]+$/i.test(BRANDS[brand][5] || "") ? BRANDS[brand][5] : slug(brand)));
function updateBrandLogo() {
  const img = $("brand-logo"), brand = $("marque").value.trim();
  if (!brand) { img.classList.add("hidden"); img.removeAttribute("src"); return; }
  img.onerror = () => { img.classList.add("hidden"); }; img.src = brandLogoUrl(brand); img.classList.remove("hidden");
}
function renderBrandOptions(query = "") {
  const q = norm(query), list = CAR_BRANDS.filter((b) => !q || norm(b).includes(q)).sort((a, b) => (q ? norm(b).indexOf(q) - norm(a).indexOf(q) : a.localeCompare(b))).slice(0, 60);
  $("brand-options").innerHTML = list.map((b) => `<button type="button" class="picker-option" role="option" data-brand="${esc(b)}"><img src="${esc(brandLogoUrl(b))}" alt="" loading="lazy"><span>${esc(b)}</span></button>`).join("") || '<div class="picker-empty">Aucune marque trouvée</div>';
  $("brand-options").querySelectorAll("img").forEach((img) => img.addEventListener("error", () => { const badge = document.createElement("span"); badge.className = "logo-fallback"; badge.textContent = (img.closest(".picker-option").dataset.brand || "?").slice(0, 2); img.replaceWith(badge); }, { once: true }));
}
function renderModelOptions(query = "") {
  const brand = $("marque").value.trim(), q = norm(query);
  const list = CARS_DB.filter((c) => norm(c.marque) === norm(brand) && (!q || norm(c.modele).includes(q))).slice(0, 80);
  $("model-options").innerHTML = list.map((c) => `<button type="button" class="picker-option" role="option" data-model="${esc(c.modele)}"><span>${esc(c.modele)}</span><small>${esc(c.annee || "")}${c.moteur ? " · " + esc(c.moteur) : ""}</small></button>`).join("") || `<div class="picker-empty">${brand ? "Aucun modèle correspondant — tu peux saisir le nom." : "Choisis d'abord une marque."}</div>`;
}
function openPicker(id) { $(id).classList.remove("hidden"); const input = id === "brand-options" ? $("marque") : $("modele"); input.setAttribute("aria-expanded", "true"); }
function closePicker(id) { $(id).classList.add("hidden"); const input = id === "brand-options" ? $("marque") : $("modele"); input.setAttribute("aria-expanded", "false"); }
function pickFirstOption(id) { const b = $(id).querySelector("[data-brand],[data-model]"); if (!b) return false; b.click(); return true; }
/* Tape une marque au début du champ modèle (« ferrari 296 ») : la marque est sélectionnée toute seule. */
function brandFromModelText(v) {
  const n = norm(v).trim(); if (!n) return null;
  return CAR_BRANDS.find((b) => n === norm(b) || n.startsWith(norm(b) + " ")) || null;
}
$("marque").addEventListener("input", () => { updateBrandLogo(); renderBrandOptions($("marque").value); renderModelOptions(""); openPicker("brand-options"); showModelCard(); });
$("marque").addEventListener("focus", () => { renderBrandOptions($("marque").value); openPicker("brand-options"); });
$("marque").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (!pickFirstOption("brand-options")) closePicker("brand-options"); } });
$("modele").addEventListener("input", () => {
  const b = brandFromModelText($("modele").value);
  if (b && norm(b) !== norm($("marque").value)) { $("marque").value = b; updateBrandLogo(); renderModelOptions(""); }
