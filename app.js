/* SpotGarage - noyau */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-");
const euro = (n) => Number(n).toLocaleString("fr-FR");
const RANK = { "Légendaire": 0, "Très rare": 1, "Rare": 2, "Peu courante": 3, "Commune": 4 };

function loadItems() { try { const a = JSON.parse(localStorage.getItem("spotgarage_items") || "[]"); return Array.isArray(a) ? a.filter((i) => i && typeof i.marque === "string" && typeof i.modele === "string") : []; } catch (e) { return []; } }
const store = { items: loadItems() };
/* Les photos vivent dans IndexedDB (grande capacité) ; localStorage ne garde que les fiches, avec la mention "idb". */
let basePhotos;
const photos = async (mode, agir) => {
  const d = await (basePhotos || (basePhotos = new Promise((ok, ko) => { const r = indexedDB.open("spotgarage-couvertures", 1); r.onupgradeneeded = () => r.result.createObjectStore("p"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); })));
  return new Promise((ok, ko) => { const t = d.transaction("p", mode), r = agir(t.objectStore("p")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); });
};
const ecrites = new Map(), confirmees = new Map(), enAttente = new Set();
/* La mention "idb" ne remplace la photo qu'une fois son écriture confirmée par le téléphone. */
function ecrireFiches() {
  const fiches = (leger) => JSON.stringify(store.items.map((i) => (i.photo ? (confirmees.get(i.id) === i.photo ? { ...i, photo: "idb" } : leger ? { ...i, photo: null } : i) : enAttente.has(i.id) ? { ...i, photo: "idb" } : i)));
  try { localStorage.setItem("spotgarage_items", fiches(false)); return true; }
  catch (e) {
    try { localStorage.setItem("spotgarage_items", fiches(true)); return true; }
    catch (x) { alert("Stockage plein : supprime des spots."); return false; }
  }
}
/* Seconde copie dans un autre stockage du navigateur, relue si la base de photos a été vidée. */
const coffre = {
  poser: async (id, photo) => { try { await (await caches.open("spotgarage-coffre")).put("./coffre/" + id, new Response(photo)); } catch (e) {} },
  lire: async (id) => { try { const r = await (await caches.open("spotgarage-coffre")).match("./coffre/" + id); return r ? await r.text() : null; } catch (e) { return null; } },
  oter: async (id) => { try { await (await caches.open("spotgarage-coffre")).delete("./coffre/" + id); } catch (e) {} }
};
/* Trois essais : la base est rouverte si le téléphone l'a fermée, puis la photo est allégée. */
let derniereErreur = "", alerteOuverte = false;
const alleger = async (src) => {
  const im = new Image(); im.src = src; await im.decode();
  const k = Math.min(1, 960 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .72);
};
const poser = async (id, photo) => {
  let version = photo;
  for (let essai = 0; ; essai++) {
    try { await photos("readwrite", (s) => s.put(version, id)); break; }
    catch (e) {
      derniereErreur = e?.name || "erreur inconnue"; basePhotos = null;
      if (essai === 2) throw e;
      if (essai === 1) version = await alleger(photo).catch(() => photo);
    }
  }
  confirmees.set(id, photo); coffre.oter(id);
};
const place = async () => { try { const e = await navigator.storage.estimate(), mo = (v) => Math.round(v / 1048576); return `${mo(e.usage)} Mo utilisés sur ${mo(e.quota)} Mo autorisés`; } catch (x) { return "place inconnue"; } };
async function signalerEchec() {
  if (alerteOuverte) return; alerteOuverte = true;
  alert(`La photo n'a pas pu être enregistrée (${derniereErreur}, ${await place()}). Libère de l'espace sur le téléphone et garde la photo dans ta galerie.`);
  alerteOuverte = false;
}
function save() {
  const ids = new Set();
  store.items.forEach((i) => {
    ids.add(i.id);
    if (!i.photo || ecrites.get(i.id) === i.photo) return;
    ecrites.set(i.id, i.photo);
    poser(i.id, i.photo).then(ecrireFiches).catch(() => { ecrites.delete(i.id); signalerEchec(); });
  });
  ecrites.forEach((v, id) => { if (ids.has(id)) return; ecrites.delete(id); coffre.oter(id); photos("readwrite", (s) => s.delete(id)).catch(() => {}); });
  return ecrireFiches();
}
/* Photo supplémentaire du même spot, à défaut de couverture. */
const secours = (id) => new Promise((ok) => {
  const r = indexedDB.open("spotgarage-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("p"); r.onerror = () => ok(null);
  r.onsuccess = () => { try { const q = r.result.transaction("p").objectStore("p").get(id); q.onsuccess = () => { r.result.close(); ok(q.result?.[0] || null); }; q.onerror = () => ok(null); } catch (e) { ok(null); } };
});
/* À l'ouverture : relit les photos et déplace celles de l'ancien format, sans rien effacer avant leur copie. */
async function signalerPhotos(panne) {
  document.querySelector(".photos-ko")?.remove();
  const sans = store.items.filter((i) => !i.photo && !i.sansPhoto).length; if (!sans) return;
  let enBase = "?"; try { enBase = await photos("readonly", (s) => s.count()); } catch (e) {}
  let durable = false; try { durable = await navigator.storage.persisted(); } catch (e) {}
  const espace = await place();
  document.querySelector(".photos-ko")?.remove();
  const zone = document.createElement("div"); zone.className = "photos-ko";
  const puce = (t, agir) => { const b = document.createElement("button"); b.type = "button"; b.className = "puce"; b.textContent = t; b.onclick = agir; return b; };
  const texte = document.createElement("p"); texte.textContent = `${sans} spot(s) sans ta photo`;
  const detail = document.createElement("details"), infos = document.createElement("small"); infos.textContent = `${enBase} photo(s) en base pour ${store.items.length} spot(s), ${panne || "aucune erreur"}. ${espace}. Dernier échec d'écriture : ${derniereErreur || "aucun"}. Stockage protégé : ${durable ? "oui" : "non"}.`;
  const titre = document.createElement("summary"); titre.textContent = "Détails techniques"; detail.append(titre, infos);
  zone.append(texte, puce("Remettre mes photos", () => window.remettrePhotos()), puce("Réessayer", () => { basePhotos = null; chargerPhotos(); }), puce("Masquer", () => zone.remove()), detail);
  $("grid").before(zone);
}
async function chargerPhotos() {
  /* Demande au navigateur de ne pas purger les données de lui-même. */
  try { navigator.storage.persist(); } catch (e) {}
  const anciens = [];
  store.items.forEach((i) => { if (i.photo && i.photo !== "idb") anciens.push(i); else { i.photo = null; enAttente.add(i.id); } });
  let panne = "";
  const lire = async (i) => {
    for (let essai = 0; essai < 3; essai++) {
      try {
        const p = await photos("readonly", (s) => s.get(i.id));
        if (p) { i.photo = p; ecrites.set(i.id, p); confirmees.set(i.id, p); enAttente.delete(i.id); coffre.oter(i.id); return; }
        const autre = (await coffre.lire(i.id)) || (await secours(i.id));
        if (autre) { i.photo = autre; enAttente.delete(i.id); save(); } else panne = "absente du stockage";
        return;
      } catch (e) { panne = (e && (e.name + " " + e.message)) || "erreur inconnue"; basePhotos = null; await new Promise((ok) => setTimeout(ok, 300 * (essai + 1))); }
    }
  };
  const aLire = store.items.filter((x) => enAttente.has(x.id));
  for (let k = 0; k < aLire.length; k += 4) { await Promise.all(aLire.slice(k, k + 4).map(lire)); renderGrid(); }
  try {
    for (const i of anciens) { await poser(i.id, i.photo); ecrites.set(i.id, i.photo); }
    if (anciens.length) save();
    navigator.storage?.persist?.();
  } catch (e) { panne = e?.message || panne; }
  signalerPhotos(panne);
  renderGrid();
}

/* ---------- Rareté automatique (production + valeur) ---------- */
const lastPrice = (ph) => { const k = Object.keys(ph || {}); return k.length ? Number(ph[k[k.length - 1]]) || 0 : 0; };
const PAYS = { "Autobianchi": "Italie", "Lancia": "Italie", "Austin-Healey": "R.-U.", "MG": "R.-U.", "Triumph": "R.-U.", "Rover": "R.-U.", "Datsun": "Japon", "DMC": "R.-U.", "Plymouth": "États-Unis", "Pontiac": "États-Unis", "Saab": "Suède", "Simca": "France", "Talbot": "France", "Matra": "France", "Panhard": "France", "Ligier": "France", "Venturi": "France", "Facel Vega": "France", "DS": "France", "NSU": "Allemagne", "Trabant": "Allemagne", "Wiesmann": "Allemagne", "Alpina": "Allemagne", "Lada": "Russie", "De Tomaso": "Italie", "Iso": "Italie", "TVR": "R.-U.", "Morgan": "R.-U.", "Caterham": "R.-U.", "Lincoln": "États-Unis", "Daihatsu": "Japon" };
CARS_DB.forEach((c) => {
  c.prixCourant = Number(c.prixCourant) || lastPrice(c.priceHistory) || null;
  c.pays = c.pays || (window.BRANDS || (typeof BRANDS !== "undefined" ? BRANDS : {}))[c.marque]?.[0] || PAYS[c.marque] || "";
  const r = noteRarete(c);
  c.note = r.note; c.rarete = r.titre; c.rareteWhy = r.why;
});
const showRarity = (r) => { $("rarete-line").classList.remove("hidden"); $("rarete-badge").className = "badge b-" + slug(r.titre); $("rarete-badge").textContent = r.titre + " · " + r.note + "/10"; $("rarete-why").textContent = r.why; };
const findCar = (mq, mod) => CARS_DB.find((c) => norm(c.marque) === norm(mq) && norm(c.modele) === norm(mod)) || window.ALIAS_MODELES?.[mq + "|" + mod];
const CAR_BRANDS = [...new Set(CARS_DB.map((c) => c.marque))];
const paysDe = (i) => i.db?.pays || findCar(i.marque, i.modele)?.pays || PAYS[i.marque] || CARS_DB.find((c) => c.marque === i.marque && c.pays)?.pays || "";

/* ---------- Réglages ---------- */
const GV_KEY = () => localStorage.getItem("spotgarage_gv_key") || "";
const gvState = () => { $("gv-state").textContent = GV_KEY() ? "Clé enregistrée sur cet appareil (fin : …" + GV_KEY().slice(-4) + ")." : "Aucune clé : sans elle, seule la forme du véhicule est reconnue. Une clé Google Vision gratuite (1 000 analyses/mois) identifie marque et modèle."; };
const showSettings = (o) => { $("settings").classList.toggle("hidden", !o); if (o) gvState(); };
$("btn-settings").addEventListener("click", () => showSettings(true));
$("settings-close").addEventListener("click", () => showSettings(false));
$("gv-save").addEventListener("click", () => { const k = $("gv-key").value.trim(); if (k && !/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) { alert("Clé invalide : elle doit commencer par AIza."); return; } localStorage.setItem("spotgarage_gv_key", k); $("gv-key").value = ""; gvState(); });
$("gv-clear").addEventListener("click", () => { localStorage.removeItem("spotgarage_gv_key"); gvState(); });

/* ---------- Export en un seul fichier ---------- */
const APP_FILES = ["style.css", "enc.css", "premium.css", "club.css", "nav.css", "cars-data.js", "data/brands.js", "data/logos.js", "data/specs.js", "data/complete.js", "data/models-2.js", "data/models-3.js", "data/models-4.js", "data/models-5.js", "data/models-6.js", "data/models-7.js", "populaires.js", "data/models-8.js", "data/models-9.js", "data/models-10.js", "rarity.js", "app.js", "data/preparateurs.js", "recognition.js", "fiche.js", "ui.js", "extras.js", "detourage.js", "vitrines.js", "serie.js", "recup.js", "edit.js", "verre.js", "types.js", "vitrines.js", "serie.js", "verre.js", "types.js", "apprendre.js", "data/fixes-2.js", "stats.js", "club.js", "carte.js", "nav.js"];
$("btn-download").addEventListener("click", async () => {
  const btn = $("btn-download"), old = btn.textContent; btn.disabled = true; btn.textContent = "Préparation du fichier…";
  try {
    const t = await Promise.all(APP_FILES.map(async (f) => (await fetch(f)).text()));
    if (t.some((x) => !x)) throw 0;
    const sh = (c) => "<script>" + c.replace(/<\/script/gi, "<\\/script") + "<\/script>";
    const cdn = "";
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#080b10"><title>Paddock</title><style>${t[0]}\n${t[1]}\n${t[2]}\n${t[3]}\n${t[4]}</style></head><body>${document.querySelector("header").outerHTML}<main>${document.querySelector("main").innerHTML}</main>${["detail", "lightbox", "settings"].map((id) => $(id).outerHTML).join("")}${cdn}${t.slice(5).map(sh).join("")}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a"); a.href = url; a.download = "Paddock.html"; a.click();
  } catch (e) { alert("Export impossible : connecte-toi à Internet puis réessaie."); }
  btn.disabled = false; btn.textContent = old;
});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});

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
  let x = file.exif || {}; if (!file.exif) try { x = readExif(await file.slice(0, 400000).arrayBuffer()); } catch (e) {}
  if (x.dt) { $("date").value = x.dt.slice(0, 10).replace(/:/g, "-"); $("heure").value = x.dt.slice(11, 16); $("photo-meta").textContent = "Date et heure extraites de la photo."; }
  else $("photo-meta").textContent = "Pas de date dans cette photo (fréquent après un envoi par message) : vérifie le formulaire.";
  window.spotGps = x.gps && x.gps.every(Number.isFinite) ? x.gps.map((v) => +v.toFixed(4)) : null; window.spotVerif = !!(x.dt && window.spotGps);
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

const CATS = ["Sportive", "Luxe", "Classique", "Quotidienne"];
const toks = (s) => norm(s).replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
function applyCandidate(c) { $("marque").value = c.marque; $("modele").value = c.modele; updateBrandLogo(); renderModelOptions(""); closePicker("brand-options"); closePicker("model-options"); showModelCard(); }
$("ai-dismiss").addEventListener("click", () => $("ai-result").classList.add("hidden"));

/* ---------- Photos ---------- */
/* 1600 px suffisent à l'écran et ménagent le stockage du téléphone. */
async function reduirePhoto(file) {
  const im = new Image(), url = URL.createObjectURL(file); im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .8);
}
function readPhoto(file) {
  if (!file.type.startsWith("image/")) { alert("Ce fichier n'est pas une image."); return; }
  document.dispatchEvent(new CustomEvent("sg:photo"));
  const r = new FileReader();
  r.onload = async () => { const img = $("preview"); img.src = await reduirePhoto(file).catch(() => r.result); $("preview-zone").classList.remove("hidden"); applyExif(file); try { if (img.decode) await img.decode(); else await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; }); } catch (e) {} analyzePhoto(); };
  r.readAsDataURL(file);
}
$("input-cam").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) readPhoto(f); });
$("input-gal").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) readPhoto(f); });

/* ---------- Photos de référence (Wikimedia Commons), mises en cache sur l'appareil ---------- */
const WIKI_KEY = "spotgarage_wiki_v12";
const wikiCache = () => { try { return JSON.parse(localStorage.getItem(WIKI_KEY)) || {}; } catch (e) { return {}; } };
const wikiSave = (o) => { try { localStorage.setItem(WIKI_KEY, JSON.stringify(o)); } catch (e) {} };
const BAD_PHOTO = /interior|innen|int[ée]rieur|engine|motor\b|moteur|dashboard|cockpit|logo|badge|emblem|wheel|seat\b|toy|miniature|model car|brochure|advert|wreck|crash|detail|headlight|head lamp|tail ?light|tail lamp|grill|close.?up|trunk|exhaust|\brims?\b|mirror|phare|calandre|coffre|jante/i;
/* File d'attente : deux requêtes à la fois, nouvel essai si le serveur demande de ralentir. */
let actives = 0; const attente = [];
async function poli(url) {
  if (actives >= 2) await new Promise((ok) => attente.push(ok)); else actives++;
  try {
    for (let k = 0; ; k++) {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (r.status !== 429 || k >= 4) throw new Error(r.status);
      await new Promise((ok) => setTimeout(ok, 2000 * (k + 1)));
    }
  } finally { const suivant = attente.shift(); if (suivant) suivant(); else actives--; }
}
const enCours = new Map();
const pannes = new Set();
const KO_KEY = "spotgarage_photos_ko";
const refusees = () => { try { return JSON.parse(localStorage.getItem(KO_KEY)) || []; } catch (e) { return []; } };
function wikiPhotos(c) {
  const key = c.marque + "|" + c.modele, ko = refusees();
  /* Ta propre photo de ce modèle passe avant tout : c'est forcément le bon. */
  const miennes = store.items.filter((i) => i.marque === c.marque && i.modele === c.modele && i.photo).map((i) => i.photo);
  if (miennes.length) return Promise.resolve(miennes.slice(0, 4));
  const garde = wikiCache()[key]?.filter((u) => !ko.includes(u));
  if (garde?.length) return Promise.resolve(garde);
  if (!enCours.has(key)) enCours.set(key, chercherPhotos(c, key).then((u) => u.length ? u : photosProches(c, key)).finally(() => enCours.delete(key)));
  return enCours.get(key);
}
/* Préparateurs : sans photo de la préparation, on montre la voiture d'origine en la nommant. */
const DONNEUSES = {
  "ABT Sportsline|Audi RS6-R": "Audi|RS6", "ABT Sportsline|RS6 Legacy Edition": "Audi|RS6", "ABT Sportsline|RS7-R": "Audi|RS7", "ABT Sportsline|RSQ8-R": "Audi|RS Q8", "ABT Sportsline|RS3-R": "Audi|RS3", "ABT Sportsline|RS4-R": "Audi|RS4", "ABT Sportsline|RS5-R": "Audi|RS5", "ABT Sportsline|Golf GTI Clubsport": "Volkswagen|Golf GTI", "ABT Sportsline|Golf R": "Volkswagen|Golf R", "ABT Sportsline|XGT": "Audi|R8", "ABT Sportsline|Urus Scatenato": "Lamborghini|Urus",
  "AC Schnitzer|ACL2": "BMW|M2", "AC Schnitzer|ACS5 Sport": "BMW|540i",
  "Manhart|MH5 900 (BMW M5)": "BMW|M5", "Manhart|MH5 800": "BMW|M5", "Manhart|MH4 GTR (BMW M4)": "BMW|M4", "Manhart|MH2 GTR": "BMW|M2", "Manhart|MH3 600": "BMW|M3", "Manhart|MHX6 700": "BMW|X6",
  "Mansory|Venatus (Lamborghini Urus)": "Lamborghini|Urus", "Mansory|Ven Evo (Lamborghini Huracán)": "Lamborghini|Huracan", "Mansory|Stallone": "Ferrari|812", "Mansory|Siracusa": "Ferrari|488", "Mansory|F8XX": "Ferrari|F8", "Mansory|F9XX": "Ferrari|F90", "Mansory|Carbonado": "Lamborghini|Aventador", "Mansory|Aventador Carbonado": "Lamborghini|Aventador", "Mansory|Carbonado Apertos": "Lamborghini|Aventador", "Mansory|Pugnator": "Ferrari|Purosangue",
  "Hamann|M3 E46": "BMW|M3", "Hamann|Tycoon Evo M": "BMW|X6", "G-Power|M5 Hurricane RR": "BMW|M5", "G-Power|M3 Tornado RS": "BMW|M3", "Manthey|911 GT2 RS MR": "Porsche|911 GT2 RS",
  "Mansory|Cyrus": "Aston Martin|DB11", "Mansory|Gronos": "Mercedes-Benz|G 63", "Mansory|Vivere": "Bugatti|Veyron",
  "Brabus|900 Rocket Edition": "Mercedes-Benz|G 63", "Brabus|800 (Mercedes-AMG GT 63 S)": "Mercedes-AMG|GT 63", "Brabus|190E 3.6S": "Mercedes-Benz|190E", "Brabus|G V12 900": "Mercedes-Benz|G 63", "Brabus|G 800 Widestar": "Mercedes-Benz|G 63", "Brabus|800 Adventure XLP": "Mercedes-Benz|G 63", "Brabus|Rocket": "Mercedes-Benz|CLS", "Brabus|Rocket 900": "Mercedes-Benz|S 65",
};
const ORIGINE_KEY = "spotgarage_photos_origine_v2";
const origines = () => { try { return JSON.parse(localStorage.getItem(ORIGINE_KEY)) || {}; } catch (e) { return {}; } };
const mentionPhoto = (k) => origines()[k] ? "Voiture d’origine : " + origines()[k] : proches().includes(k) ? "Version proche, pas ce modèle exact" : "";
const marquerProche = (key) => { try { localStorage.setItem(PROCHE_KEY, JSON.stringify([...new Set([...proches(), key])])); } catch (e) {} };
/* Chez eux, seule une photo dont le titre porte le nom du préparateur est acceptée. */
const PREPARATEURS = ["ABT Sportsline", "AC Schnitzer", "Brabus", "Mansory", "Manhart", "Hamann", "G-Power", "Gemballa", "Manthey", "Koenig Specials"];
/* Un mot qui désigne une variante, présent dans le titre mais pas dans le nom du modèle, écarte la photo. */
const VARIANTES = ["gti", "gtd", "rs", "st", "sti", "gt2", "gt3", "gt4", "amg", "abarth", "nismo", "typer", "cabrio", "cabriolet", "convertible", "spider", "spyder", "roadster", "targa", "break", "estate", "avant", "touring", "sw", "turbo", "competition", "performante", "trophy", "evo", "svj", "sv", "pista", "scuderia", "speciale", "clubsport", "weissach"];
const HORS_SUJET = /replica|r[ée]plique|tuning|tuned|mansory|brabus|police|polizei|rally|rallye|race ?car|racing|concept|prototype|lego|scale model/i;
const termes = (t) => { const w = norm(t).match(/[a-z0-9]+/g) || []; return new Set([...w, ...w.slice(1).map((x, i) => w[i] + x), ...w.flatMap((x) => (x.match(/^(\d{2,})([a-z]{2,})$/) || []).slice(1))]); };
async function chercherPhotos(c, key) {
  const core = String(c.modele).replace(/\([^)]*\)/g, " ").trim(), gen = (String(c.modele).match(/\(([^)]*)\)/) || [])[1] || "";
  const court = core.replace(/\b\d\.\d\b/g, " ").replace(/\s+/g, " ").trim(), marque = c.marque.replace("-AMG", "");
  const need = (norm(court).match(/[a-z0-9]+/g) || []).filter((w) => !["coupe", "berline", "classique", "serie", "classe"].includes(w) && !norm(c.marque).split(/[ -]/).includes(w));
  if (!need.length) return [];
  const bk = c.marque === "AC Schnitzer" ? "schnitzer" : norm(c.marque).match(/[a-z0-9]+/)[0], alias = [bk, ...(bk === "volkswagen" ? ["vw"] : []), ...(bk === "chevrolet" ? ["chevy"] : [])];
  const voulu = termes(c.marque + " " + c.modele), g = norm(gen).replace(/[^a-z0-9]/g, "");
  /* Fin de la génération : année d'arrêt, sinon génération suivante, sinon huit ans après la sortie. */
  const base = (m) => norm(m).replace(/\([^)]*\)/g, "").trim();
  const suite = CARS_DB.filter((x) => x.marque === c.marque && base(x.modele) === base(c.modele) && x.annee > c.annee).map((x) => x.annee);
  const borne = c.fin > 0 ? c.fin + 1 : suite.length ? Math.min(...suite) : c.fin === 0 ? 9999 : c.annee + 8;
  const okYear = (t) => { const y = +((t.match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1] || 0); return !y || !c.annee || (y >= c.annee - 1 && (c.annee < 1995 || y <= borne)); };
  /* Tous les mots du modèle, la marque, aucune variante en trop. */
  const convient = (t) => { const m = termes(t); return need.every((w) => m.has(w)) && alias.some((a) => m.has(a)) && !VARIANTES.some((v) => m.has(v) && !voulu.has(v)) && !horsSujet(t) && okYear(t); };
  const nomVoulu = norm(c.marque + " " + c.modele);
  const horsSujet = (t) => (t.match(new RegExp(HORS_SUJET.source, "gi")) || []).some((w) => !nomVoulu.includes(norm(w)));
  const ko = refusees();
  let urls = [];
  try {
    const code = g && !/^(19|20)\d\d$/.test(g) ? " " + gen : "";
    for (const q of [...new Set([marque + " " + court + code, marque + " " + court])]) {
      const j = await poli("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=" + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url|mime&iiurlwidth=500");
      const bons = Object.values(j.query?.pages || {}).filter((p) => { const t = p.title.replace(/^File:/, ""); return p.imageinfo?.[0]?.mime === "image/jpeg" && !BAD_PHOTO.test(/^seat$/i.test(c.marque) ? t.replace(/seat/gi, "") : t) && convient(t); });
      /* La génération demandée passe en premier. */
      const note = (p) => (g && termes(p.title).has(g) ? 0 : 1000) + (/\b(19|20)\d\d\b/.test(p.title) ? 0 : 500) + (/\b(rear|back|arri[eè]re|heck)\b/i.test(p.title) ? 800 : 0) - (/front|avant.gauche|avant.droit|three.quarter|3\/4/i.test(p.title) ? 200 : 0) + p.index;
      urls = bons.sort((a, b) => note(a) - note(b)).map((p) => p.imageinfo[0].thumburl).filter((u) => !ko.includes(u)).slice(0, 4);
      if (urls.length) break;
    }
    for (const langue of urls.length || PREPARATEURS.includes(c.marque) ? [] : ["fr", "en"]) {
      const j = await poli("https://" + langue + ".wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&gsrsearch=" + encodeURIComponent(marque + " " + court) + "&prop=pageimages&piprop=thumbnail&pithumbsize=500");
      const p = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).find((x) => x.thumbnail && !ko.includes(x.thumbnail.source) && convient(x.title));
      if (p) { urls = [p.thumbnail.source]; break; }
    }
  } catch (e) { pannes.add(key); return []; }
  pannes.delete(key);
  if (urls.length) { const cache = wikiCache(); cache[key] = urls; wikiSave(cache); }
  return urls;
}
/* Série spéciale sans photo : on montre le modèle dont elle dérive, en le signalant. */
const PROCHE_KEY = "spotgarage_photos_proches_v3";
const proches = () => { try { return JSON.parse(localStorage.getItem(PROCHE_KEY)) || []; } catch (e) { return []; } };
async function photosProches(c, key) {
  let marque = c.marque, mots = String(c.modele).replace(/\([^)]*\)/g, " ").trim().split(/\s+/);
  const donneuse = DONNEUSES[key];
  if (donneuse) {
    const [mq, md] = donneuse.split("|"), u = await chercherPhotos({ marque: mq, modele: md, annee: 0, fin: 0 }, key);
    if (u.length) { try { localStorage.setItem(ORIGINE_KEY, JSON.stringify({ ...origines(), [key]: mq + " " + md })); } catch (e) {} return u; }
  }
  /* Préparation sans voiture d'origine connue : la silhouette vaut mieux qu'une photo au hasard. */
  if (PREPARATEURS.includes(c.marque) && c.marque !== "Koenig Specials") return [];
  /* La photo d'un article couvre souvent toute une gamme : elle est toujours annoncée comme proche. */
  const large = await articlePhoto(c);
  if (large.length) { const cache = wikiCache(); cache[key] = large; wikiSave(cache); marquerProche(key); return large; }
  const autre = [...new Set(CARS_DB.map((x) => x.marque))].find((m) => m !== c.marque && norm(c.modele).startsWith(norm(m) + " "));
  if (autre) { marque = autre; mots = mots.slice(autre.split(" ").length); } else mots.pop();
  for (let essai = 0; mots.length && essai < 3; essai++, mots.pop()) {
    const modele = mots.join(" ");
    if (modele.length < 2) break;
    const u = await chercherPhotos({ marque, modele, annee: 0, fin: 0 }, key);
    if (u.length) { marquerProche(key); return u; }
  }
  return [];
}
/* Photo principale de l'article Wikipédia dont le titre reprend la marque et le premier mot du modèle. */
async function articlePhoto(c) {
  const plat = (t) => norm(t).replace(/[^a-z0-9]/g, ""), mot = plat(String(c.modele).split(/[\s(]/)[0]), mq = plat(c.marque.split(/[ -]/)[0]);
  if (mot.length < 2) return [];
  for (const langue of ["en", "fr", "de", "it"]) {
    try {
      const j = await poli("https://" + langue + ".wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=8&gsrsearch=" + encodeURIComponent(c.marque + " " + c.modele) + "&prop=pageimages&piprop=thumbnail|name&pithumbsize=500");
      const p = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).find((x) => x.thumbnail && /\.jpe?g$/i.test(x.pageimage || "") && !BAD_PHOTO.test((x.pageimage || "").replace(/seat/gi, "")) && plat(x.title).includes(mq) && plat(x.title).includes(mot) && !refusees().includes(x.thumbnail.source));
      if (p) return [p.thumbnail.source];
    } catch (e) {}
  }
  return [];
}
/* Aucune photo trouvée : silhouette du type de véhicule, pour ne jamais laisser de carte vide. */
function sansPhoto(el, c) {
  el.innerHTML = SILHOUETTES[typeDe(c.marque, c.modele, c)] + '<em class="note-photo">Pas encore de photo</em>';
  el.classList.add("sans-photo");
}
/* « Ce n'est pas le bon modèle » : la photo visible est écartée pour de bon. */
function boutonPhotoKo(el, c) {
  if (el.nextElementSibling?.classList.contains("photo-ko")) el.nextElementSibling.remove();
  const b = document.createElement("button"); b.type = "button"; b.className = "photo-ko"; b.textContent = "Mauvais modèle ? Retirer cette photo";
  b.onclick = () => {
    const ims = [...el.querySelectorAll("img")]; if (!ims.length) return b.remove();
    const milieu = el.getBoundingClientRect().left + el.clientWidth / 2;
    const im = ims.reduce((a, x) => Math.abs(x.getBoundingClientRect().left + x.clientWidth / 2 - milieu) < Math.abs(a.getBoundingClientRect().left + a.clientWidth / 2 - milieu) ? x : a);
    try { localStorage.setItem(KO_KEY, JSON.stringify([...refusees(), im.dataset.source].slice(-500))); } catch (e) {}
    im.remove();
    if (!el.querySelector("img")) { el.innerHTML = '<p class="gal-msg">Pas de photo fiable pour ce modèle</p>'; b.remove(); }
  };
  el.after(b);
}
const relaisPhoto = (u) => "https://wsrv.nl/?w=640&output=jpg&url=" + encodeURIComponent(u.split("?")[0]);
/* Si l'affichage direct échoue : téléchargement puis image locale. Sinon on indique le code reçu. */
async function repliPhoto(im, el) {
  let raison = "réseau";
  if (!im.dataset.relais && /(upload|thumb)\.wikimedia\.org/.test(im.src)) { im.dataset.relais = "1"; im.addEventListener("error", () => repliPhoto(im, el), { once: true }); im.src = relaisPhoto(im.src); return; }
  try {
    const r = await fetch(im.src, { referrerPolicy: "strict-origin-when-cross-origin" });
    if (r.ok) { im.src = URL.createObjectURL(await r.blob()); return; }
    raison = "code " + r.status;
  } catch (e) {}
  im.remove(); if (!el.querySelector("img")) el.innerHTML = `<p class="gal-msg">Photo indisponible (${raison})</p>`;
}
/* Charge les photos quand l'élément approche de l'écran. */
function hydratePhotos(root) {
  if (!root) return;
  root.querySelectorAll("[data-pk]:not([data-done])").forEach((el) => {
    el.dataset.done = "1";
    const i = el.dataset.pk.indexOf("|"), mq = el.dataset.pk.slice(0, i), mod = el.dataset.pk.slice(i + 1), c = findCar(mq, mod) || { marque: mq, modele: mod };
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return; io.disconnect();
      wikiPhotos(c).then((p) => {
        if (!p.length && pannes.has(el.dataset.pk) && (+el.dataset.essais || 0) < 3) { el.dataset.essais = (+el.dataset.essais || 0) + 1; setTimeout(() => { delete el.dataset.done; hydratePhotos(el.parentElement); }, 6000 * el.dataset.essais); return; }
        if (!p.length) { if (el.classList.contains("gal") || el.classList.contains("enc-thumb")) sansPhoto(el, c); return; }
        const mention = p[0].startsWith("data:") || p[0].startsWith("blob:") ? "" : mentionPhoto(el.dataset.pk);
        el.classList.add("has-photo");
        const card = el.closest(".enc-card, .spot-card"); if (card) card.classList.add("with-photo");
        if (el.classList.contains("gal")) {
          el.innerHTML = p.map((u) => `<img src="${esc(u)}" data-source="${esc(u)}" alt="${esc(c.marque)} ${esc(c.modele)}" loading="lazy">`).join("");
          boutonPhotoKo(el, c);
          if (mention) el.insertAdjacentHTML("afterbegin", `<em class="note-photo">${esc(mention)}</em>`);
          el.querySelectorAll("img").forEach((im) => im.addEventListener("error", () => repliPhoto(im, el), { once: true }));
          el.querySelectorAll("img").forEach((im) => im.addEventListener("click", () => { $("lightbox-img").src = im.src; $("lightbox").classList.remove("hidden"); }));
        } else {
          const pose = (u) => { el.style.backgroundImage = `url("${u}")`; el.innerHTML = mention ? `<em class="note-photo">${esc(mention)}</em>` : ""; };
          const t = new Image(); t.onload = () => pose(t.src); t.onerror = () => { if (!t.dataset.r) { t.dataset.r = "1"; t.src = relaisPhoto(p[0]); } }; t.src = p[0];
        }
      });
    }), { rootMargin: "600px" });
    io.observe(el);
  });
}

try { ["spotgarage_wiki_v10", "spotgarage_photos_proches"].forEach((k) => localStorage.removeItem(k)); } catch (e) {}

/* ---------- Fiche modèle ---------- */
function priceChart(ph) {
  const ys = Object.keys(ph), mx = Math.max(...ys.map((y) => Number(ph[y]))) || 1;
  return `<div class="price-box"><h3>Valeur estimée (indicative)</h3>` + ys.map((y) => `<div class="pr-row"><span>${esc(y)}</span><i><em style="width:${Math.max(4, 100 * Number(ph[y]) / mx)}%"></em></i><b>${euro(ph[y])} €</b></div>`).join("") + `</div>`;
}
const moteurSeul = (m) => String(m || "").replace(/,?\s*\d{2,4}\s*ch\b/i, "");
const prodTexte = (p) => !p ? "Non communiqué" : p === "Série" ? "Grande série" : p;
const dateFr = (d) => { const x = new Date(d + "T12:00"); return isNaN(x) ? d || "—" : x.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };
const jauge = (n) => `<div class="gauge" role="img" aria-label="Rareté ${n} sur 10">${Array.from({ length: 10 }, (_, k) => `<b class="${k < n ? "on" : ""}${k > 7 ? " red" : ""}" style="--i:${k}"></b>`).join("")}</div>`;
const env = (c, k) => c.approx?.[k] ? "≈ " : "";
const specCell = (l, v, ok = v) => `<div class="spec"><span>${l}</span><b>${v && ok ? esc(v) : "—"}</b></div>`;
function modelCardHtml(c) {
  const b = window.BRANDS && BRANDS[c.marque];
  return `<div class="gal mc-gal photo-ph" data-pk="${esc(c.marque)}|${esc(c.modele)}"></div><div class="mc-head"><b>${esc(c.marque)} ${esc(c.modele)}</b><span class="badge b-${slug(c.rarete)}">${esc(c.rarete)} · ${c.note}/10</span></div>
    <div class="specs">${specCell("Année", c.annee)}${specCell("Prix actuel", env(c, "prixCourant") + euro(c.prixCourant || 0) + " €", c.prixCourant)}${specCell("Pays", c.pays)}${specCell("Moteur", env(c, "moteur") + moteurSeul(c.moteur), c.moteur)}${specCell("Puissance", env(c, "puissance") + c.puissance + " ch", c.puissance)}${specCell("Vitesse max", env(c, "vmax") + c.vmax + " km/h", c.vmax)}${specCell("0-100 km/h", env(c, "zero100") + String(c.zero100).replace(".", ",") + " s", c.zero100)}${specCell("Type", typeDe(c.marque, c.modele, c))}${specCell("Exemplaires", prodTexte(c.prod))}${specCell("Valeur estimée", c.prixCourant ? euro(c.prixCourant) + " €" : "")}</div>
    ${Object.keys(c.approx || {}).length ? '<p class="mc-sub">≈ : valeur estimée ou reprise du modèle de base, à titre indicatif.</p>' : ""}
    ${jauge(c.note)}<p class="mc-sub">Rareté : ${c.note}/10, ${esc(c.rarete)} (${esc(c.rareteWhy)})</p>
    <div class="desc"></div>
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
  showRarity({ titre: c.rarete, note: c.note, why: c.rareteWhy });
  $("categorie").value = RANK[c.rarete] <= 1 ? "Rarissime" : CATS.includes(c.catBase) ? c.catBase : "Sportive";
}

/* ---------- Formulaire ---------- */
const LOGO_ALIAS = { "Mercedes-Maybach": "maybach", "Mercedes-Benz": "mercedes-benz", "Mercedes-AMG": "mercedes-amg", "DMC": "dmc" };
const initials = (b) => String(b || "?").split(/[^A-Za-z0-9]/).filter(Boolean).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
const brandLogoUrl = (brand) => "https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/thumb/" + (LOGO_ALIAS[brand] || slug(brand).replace(/^-|-$/g, "")) + ".png";
const MOT = { "ABT Sportsline": "ABT", "AC Schnitzer": "AC" };
const monogram = (brand) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><text x="20" y="${26}" font-family="sans-serif" font-size="${(MOT[brand] || initials(brand)).length > 2 ? 14 : 18}" font-weight="800" text-anchor="middle" fill="#000">${MOT[brand] || initials(brand)}</text></svg>`);
/* Sites officiels des marques absentes des bibliothèques de logos. */
const LOGO_SITE = { "ABT Sportsline": "abt-sportsline.com", "AC Schnitzer": "ac-schnitzer.de", "Callaway": "callawaycars.com", "DeLorean": "delorean.com", "G-Power": "g-power.com", "Gemballa": "gemballa.com", "Gordon Murray": "gordonmurrayautomotive.com", "Hamann": "hamann-motorsport.com", "Koenig Specials": "koenig-specials.com", "Manhart": "manhart-performance.de", "Manthey": "manthey-racing.de", "Red Bull": "redbull.com", "Shelby": "shelby.com" };
/* Logo officiel référencé par Wikidata (propriété P154), mis en cache. */
async function logoWikidata(brand) {
  const cle = "spotgarage_logo_" + brand;
  try { const garde = localStorage.getItem(cle); if (garde !== null) return garde; } catch (e) {}
  const api = "https://www.wikidata.org/w/api.php?format=json&origin=*&";
  try {
    const s = await poli(api + "action=wbsearchentities&language=en&limit=6&search=" + encodeURIComponent(brand));
    const e = (s.search || []).find((x) => /car|auto|vehicle|marque|brand|manufactur|tun|motor|energy drink/i.test(x.description || ""));
    const j = e && await poli(api + "action=wbgetclaims&property=P154&entity=" + e.id);
    const f = j?.claims?.P154?.[0]?.mainsnak?.datavalue?.value;
    const url = f ? "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(f) + "?width=128" : "";
    try { localStorage.setItem(cle, url); } catch (err) {}
    return url;
  } catch (e) { return ""; }
}
/* Logo venu de Wikidata ou du site de la marque : même dessin, fond retiré, passé en noir s'il est blanc.
   wsrv.nl relaie l'image avec l'autorisation de lire ses pixels. */
function detourerLogo(url) {
  return new Promise((ok) => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.onerror = () => ok(null);
    im.onload = () => {
      try {
        const w = im.naturalWidth, h = im.naturalHeight; if (w < 32) return ok(null);
        const k = Math.min(1, 256 / Math.max(w, h)), c = document.createElement("canvas");
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
        const r = detourerPixels(g.getImageData(0, 0, c.width, c.height)); if (!r) return ok(null);
        g.putImageData(r.data, 0, 0);
        const [x0, y0, x1, y1] = r.boite, l = x1 - x0 + 1, ht = y1 - y0 + 1, cote = Math.max(l, ht), s = document.createElement("canvas");
        s.width = s.height = Math.round(cote * 1.08);
        s.getContext("2d").drawImage(c, x0, y0, l, ht, (s.width - l) / 2, (s.width - ht) / 2, l, ht);
        ok(s.toDataURL("image/png"));
      } catch (e) { ok(null); }
    };
    im.src = "https://wsrv.nl/?output=png&url=" + encodeURIComponent(url.replace(/^https:\/\//, ""));
  });
}
function detourerPixels(img) {
  const d = img.data, w = img.width, h = img.height;
  let n = 0, fr = 0, fg = 0, fb = 0;
  const bord = (x, y) => { const p = (y * w + x) * 4; if (d[p + 3] > 200) { n++; fr += d[p]; fg += d[p + 1]; fb += d[p + 2]; } };
  for (let x = 0; x < w; x++) { bord(x, 0); bord(x, h - 1); }
  for (let y = 0; y < h; y++) { bord(0, y); bord(w - 1, y); }
  const opaque = n > (w + h); /* plus de la moitié du contour */
  if (opaque) { fr /= n; fg /= n; fb /= n; }
  const fond = opaque ? (fr + fg + fb) / 3 : null;
  let vus = 0, clairs = 0;
  for (let p = 0; p < d.length; p += 4) {
    const max = Math.max(d[p], d[p + 1], d[p + 2]), min = Math.min(d[p], d[p + 1], d[p + 2]), couleur = max - min > 60;
    if (opaque) {
      const ecart = Math.max(Math.abs(d[p] - fr), Math.abs(d[p + 1] - fg), Math.abs(d[p + 2] - fb));
      d[p + 3] = Math.min(d[p + 3], Math.max(0, Math.min(255, (ecart - 18) * 2.2)));
      if (fond < 70 && !couleur) d[p] = d[p + 1] = d[p + 2] = 0; /* lettres claires sur fond sombre -> noires */
    }
    if (d[p + 3] > 40) { vus++; if (min > 185) clairs++; }
  }
  if (vus < w * h * 0.01) return null;
  if (clairs / vus > 0.7) for (let p = 0; p < d.length; p += 4) if (Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]) <= 60) d[p] = d[p + 1] = d[p + 2] = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : { data: img, boite: [x0, y0, x1, y1] };
}
const logosNets = {};
function logoPreparateur(brand) {
  return logosNets[brand] || (logosNets[brand] = (async () => {
    const cle = "spotgarage_logonet_" + brand;
    try { const g = localStorage.getItem(cle); if (g) return g; } catch (e) {}
    const sources = [await logoWikidata(brand), LOGO_SITE[brand] && "https://www.google.com/s2/favicons?sz=128&domain=" + LOGO_SITE[brand]].filter(Boolean);
    for (const u of sources) { const net = await detourerLogo(u); if (net) { try { localStorage.setItem(cle, net); } catch (e) {} return net; } }
    delete logosNets[brand]; return "";
  })());
}
/* Logo principal, Simple Icons, Wikidata, icône du site officiel, puis monogramme : toute marque a un visuel. */
function setLogo(img, brand) {
  delete img.dataset.net; delete img.dataset.inverse;
  const si = typeof BRAND_LOGOS !== "undefined" && BRAND_LOGOS[brand];
  const direct = async (u) => { if (u && MOT[brand]) img.dataset.inverse = "1"; return u; };
  const etapes = [
    si ? () => "https://cdn.simpleicons.org/" + si : null,
    async () => { const u = await logoPreparateur(brand); if (u) img.dataset.net = "1"; return u; },
    async () => direct(await logoWikidata(brand)),
    LOGO_SITE[brand] ? () => direct("https://www.google.com/s2/favicons?sz=128&domain=" + LOGO_SITE[brand]) : null,
    () => { delete img.dataset.inverse; return monogram(brand); },
  ].filter(Boolean);
  const suivant = async () => { delete img.dataset.net; while (etapes.length) { const u = await etapes.shift()(); if (u) { img.src = u; return; } } };
  img.onerror = suivant;
  /* Une icône minuscule est l'image « inconnue » du service : on passe à la suite. */
  img.onload = () => { if (img.src.includes("s2/favicons") && img.naturalWidth < 32) suivant(); };
  /* ABT et AC Schnitzer ne sont pas dans la bibliothèque principale. */
  if (MOT[brand]) suivant(); else img.src = brandLogoUrl(brand);
}
function updateBrandLogo() {
  const img = $("brand-logo"), brand = $("marque").value.trim();
  if (!brand) { img.classList.add("hidden"); img.removeAttribute("src"); return; }
  setLogo(img, brand); img.classList.remove("hidden");
}
function renderBrandOptions(query = "") {
  const q = norm(query), list = CAR_BRANDS.filter((b) => !q || norm(b).includes(q)).sort((a, b) => (q ? norm(a).indexOf(q) - norm(b).indexOf(q) : a.localeCompare(b)));
  $("brand-options").innerHTML = list.map((b) => `<button type="button" class="picker-option" role="option" data-brand="${esc(b)}"><img alt="" loading="lazy"><span>${esc(b)}</span></button>`).join("") || '<div class="picker-empty">Aucune marque trouvée</div>';
  $("brand-options").querySelectorAll("img").forEach((img) => setLogo(img, img.closest(".picker-option").dataset.brand));
}
function renderModelOptions(query = "") {
  const brand = $("marque").value.trim(), q = norm(query);
  const list = CARS_DB.filter((c) => norm(c.marque) === norm(brand) && (!q || norm(c.modele).includes(q)));
  $("model-options").innerHTML = list.map((c) => `<button type="button" class="picker-option" role="option" data-model="${esc(c.modele)}"><span>${esc(c.modele)}</span><dl class="enc-specs">${[["Année", c.annee], ["Puissance", c.puissance && env(c, "puissance") + c.puissance + " ch"], ["Moteur", c.moteur && env(c, "moteur") + c.moteur], ["Exemplaires", c.prod]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v ? esc(v) : "—"}</dd></div>`).join("")}</dl></button>`).join("") || `<div class="picker-empty">${brand ? "Aucun modèle correspondant — tu peux saisir le nom." : "Choisis d’abord une marque."}</div>`;
}
function openPicker(id) { $(id).classList.remove("hidden"); const input = id === "brand-options" ? $("marque") : $("modele"); input.setAttribute("aria-expanded", "true"); }
function closePicker(id) { $(id).classList.add("hidden"); const input = id === "brand-options" ? $("marque") : $("modele"); input.setAttribute("aria-expanded", "false"); }
/* Autocomplete : « ferrari 296 » tapé dans le champ modèle sélectionne la marque toute seule. */
function stripBrand(v, b) {
  let vi = 0, bi = 0;
  while (bi < b.length && vi < v.length) {
    if (v[vi].toLowerCase() === b[bi].toLowerCase()) { vi++; bi++; }
    else if (!/[a-z0-9]/i.test(v[vi])) vi++;
    else if (!/[a-z0-9]/i.test(b[bi])) bi++;
    else return null;
  }
  return bi < b.length ? null : v.slice(vi).trim();
}
$("marque").addEventListener("input", () => { updateBrandLogo(); renderBrandOptions($("marque").value); renderModelOptions(""); openPicker("brand-options"); showModelCard(); });
$("marque").addEventListener("focus", () => { renderBrandOptions($("marque").value); openPicker("brand-options"); });
$("marque").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const o = $("brand-options").querySelector("[data-brand]"); o ? o.click() : closePicker("brand-options"); } });
$("modele").addEventListener("input", () => {
  const v = $("modele").value;
  const b = CAR_BRANDS.find((x) => norm(x) !== norm($("marque").value) && stripBrand(v, x) !== null);
  if (b) { $("marque").value = b; $("modele").value = stripBrand(v, b); updateBrandLogo(); }
  renderModelOptions($("modele").value); openPicker("model-options"); showModelCard();
});
$("modele").addEventListener("focus", () => { renderModelOptions($("modele").value); openPicker("model-options"); });
$("modele").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const o = $("model-options").querySelector("[data-model]"); o ? o.click() : closePicker("model-options"); } });
document.querySelectorAll("[data-picker]").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.picker; const panel = $(id); panel.classList.contains("hidden") ? (id === "brand-options" ? renderBrandOptions($("marque").value) : renderModelOptions($("modele").value), openPicker(id)) : closePicker(id); }));
$("brand-options").addEventListener("click", (e) => { const b = e.target.closest("[data-brand]"); if (!b) return; $("marque").value = b.dataset.brand; $("modele").value = ""; updateBrandLogo(); renderModelOptions(""); closePicker("brand-options"); openPicker("model-options"); $("modele").focus(); showModelCard(); });
$("model-options").addEventListener("click", (e) => { const b = e.target.closest("[data-model]"); if (!b) return; $("modele").value = b.dataset.model; closePicker("model-options"); showModelCard(); });
document.addEventListener("click", (e) => { if (!e.target.closest(".picker-wrap")) { closePicker("brand-options"); closePicker("model-options"); } });
function composerSpot(item, spec, prix) {
  const db = findCar(item.marque, item.modele);
  if (!db && spec) { const r = noteRarete(spec); item.rarete = r.titre; item.note = r.note; item.rareteWhy = r.why; item.db = { annee: spec.annee, puissance: spec.puissance, prod: spec.prod }; }
  if (db) { item.note = db.note; item.rarete = db.rarete; item.rareteWhy = db.rareteWhy; item.db = { moteur: db.moteur, puissance: db.puissance, annee: db.annee, pays: db.pays, vmax: db.vmax, zero100: db.zero100, history: db.history, anecdotes: db.anecdotes, priceHistory: db.priceHistory, prod: db.prod, generation: db.generation || (String(db.modele).match(/\(([^)]+)\)/) || [])[1] || "" }; }
  if (!db) item.prixPerso = Number(prix) || null;
  return item;
}
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const marque = $("marque").value.trim(), modele = $("modele").value.trim(); if (!marque || !modele) return;
  const src = $("preview").getAttribute("src") || "";
  const item = { id: Date.now(), marque, modele, heure: $("heure").value, immat: $("immat").value.trim(), date: $("date").value, lieu: $("lieu").value.trim(), notes: $("notes").value.trim(), categorie: $("categorie").value, photo: /^data:image\//.test(src) ? src : null, gps: window.spotGps || null, verif: !!window.spotVerif, ai: aiSuggestion ? { src: aiSuggestion.src, marque: aiSuggestion.car.marque, modele: aiSuggestion.car.modele } : null };
  window.spotGps = null; window.spotVerif = false;
  if (!item.photo) item.sansPhoto = true; /* saisi à la main : ce n'est pas une photo perdue */
  composerSpot(item, aiSpec, $("prix-perso").value);
  if (specsIA && item.ai) item.fiche_ia = { fiche: specsIA.fiche, signes: specsIA.signes };
  specsIA = null; $("ai-specs").innerHTML = "";
  store.items.unshift(item); save();
  e.target.reset(); updateBrandLogo(); $("marque").value = ""; $("modele").value = ""; $("preview").removeAttribute("src"); $("preview-zone").classList.add("hidden"); $("ai-result").classList.add("hidden"); aiSuggestion = null; aiSpec = null;
  $("model-card").classList.add("hidden"); $("rarete-line").classList.add("hidden"); $("date").value = new Date().toISOString().slice(0, 10);
  renderModelOptions(""); renderGrid(); switchTab("liste");
});

/* ---------- Helpers collection ---------- */
const priceOf = (i) => i.prixPerso || (i.db && i.db.priceHistory ? lastPrice(i.db.priceHistory) : 0) || i.prixEstime || fiche(i)?.prixCourant || null;
const rName = (i) => findCar(i.marque, i.modele)?.rarete || i.rarete || (i.categorie === "Rarissime" ? "Très rare" : "Commune");
const rRank = (i) => RANK[rName(i)] ?? 4;
const noteOf = (i) => findCar(i.marque, i.modele)?.note || i.note || 0;
const rLabel = (i) => rName(i) + (noteOf(i) ? " · " + noteOf(i) + "/10" : "");
const fiche = (i) => findCar(i.marque, i.modele);
const yearOf = (i) => String((i.db && i.db.annee) || fiche(i)?.annee || "");
const powOf = (i) => Number((i.db && i.db.puissance) || fiche(i)?.puissance) || 0;
/* Titre de carte sans code de génération, sauf si la parenthèse nomme une marque. */
const titreCourt = (i) => (i.marque + " " + i.modele).replace(/\s*\(([^)]*)\)/g, (t, x) => (CAR_BRANDS.some((b) => x.includes(b)) ? t : ""));

/* ---------- Collection ---------- */
function renderGrid() {
  const q = norm($("search").value);
  let list = store.items.filter((i) => !q || norm([i.marque, i.modele, i.lieu, i.immat, rName(i)].join(" ")).includes(q));
  const fc = $("f-cat").value, fm = $("f-marque").value, fa = $("f-annee").value, fp = $("f-prix").value;
  if (fc) list = list.filter((i) => rName(i) === fc);
  const ft = $("f-type").value; if (ft) list = list.filter((i) => typeDe(i.marque, i.modele, fiche(i) || i.db || {}) === ft);
  if (fm) list = list.filter((i) => i.marque === fm);
  if (fa) list = list.filter((i) => yearOf(i) === fa);
  if (fp) { const [a, b] = fp.split("-").map(Number); list = list.filter((i) => priceOf(i) !== null && priceOf(i) >= a && priceOf(i) < b); }
  const when = (i) => i.date + " " + (i.heure || ""), name = (i) => norm(i.marque + i.modele);
  const S = { "date-desc": (a, b) => when(b).localeCompare(when(a)), "date-asc": (a, b) => when(a).localeCompare(when(b)), "rarete-desc": (a, b) => noteOf(b) - noteOf(a), "prix-desc": (a, b) => (priceOf(b) || 0) - (priceOf(a) || 0), "prix-asc": (a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity), "puissance-desc": (a, b) => powOf(b) - powOf(a), "marque-asc": (a, b) => name(a).localeCompare(name(b)) };
  list.sort(S[$("f-sort").value] || S["date-desc"]);
  $("count").textContent = store.items.length; $("empty").style.display = list.length ? "none" : "block";
  const chiffre = (l, v) => `<span><em>${l}</em><strong>${esc(v || "—")}</strong></span>`;
  $("grid").innerHTML = list.map((i) => `<button type="button" class="spot-card${i.photo ? "" : i.db ? " with-photo" : ""}" data-id="${Number(i.id)}" aria-label="Voir le spot ${esc(i.marque)} ${esc(i.modele)}">${i.photo ? `<img src="${i.photo}" alt="${esc(i.marque)} ${esc(i.modele)}" loading="lazy">` : i.db && !enAttente.has(i.id) ? `<div class="ph photo-ph" data-pk="${esc(i.marque)}|${esc(i.modele)}">${silhouetteDe(i)}</div>` : `<div class="ph">${silhouetteDe(i)}</div>`}<span class="info"><b>${esc(titreCourt(i))}</b><span class="badge b-${slug(rName(i))}">${esc(rLabel(i))}</span><span class="chiffres">${chiffre("Année", yearOf(i))}${chiffre("Puissance", powOf(i) ? powOf(i) + " ch" : "")}${chiffre("Valeur", priceOf(i) ? "≈ " + euro(priceOf(i)) + " €" : "")}</span><small>${esc([i.date ? dateFr(i.date) : "Date inconnue", i.lieu || "Lieu non précisé"].join(" · "))}</small></span></button>`).join("");
  hydratePhotos($("grid"));
}
$("grid").addEventListener("click", (e) => { const c = e.target.closest(".spot-card"); if (c) openDetail(Number(c.dataset.id)); });
["search", "f-type", "f-cat", "f-marque", "f-annee", "f-prix", "f-sort"].forEach((id) => $(id).addEventListener("input", renderGrid));

/* ---------- Fiche d'un spot ---------- */
function openDetail(id) {
  const i = store.items.find((x) => x.id === id); if (!i) return;
  const d = i.db, sp = (l, v) => v ? `<div class="spec"><span>${l}</span><b>${esc(v)}</b></div>` : "";
  const cle = `data-pk="${esc(i.marque)}|${esc(i.modele)}"`;
  let html = i.photo ? `<img class="main" src="${i.photo}" alt="Ma photo">` : `<div class="gal d-gal photo-ph" ${cle}></div>`;
  html += `<h2 class="d-title">${esc(i.marque)} ${esc(i.modele)}</h2><p class="d-sub"><span class="badge b-${slug(rName(i))}">${esc(rLabel(i))}</span> repéré le ${esc(dateFr(i.date))}${i.heure ? " à " + esc(i.heure) : ""}${i.lieu ? " à " + esc(i.lieu) : ""}</p>`;
  if (i.immat) html += `<p class="d-sub">Plaque : ${esc(i.immat)}</p>`;
  if (i.ai && i.ai.src && i.ai.src.length) html += `<p class="ai-badge">Identifié à partir de la photo</p>`;
  if (d) {
    html += `<div class="specs">${sp("Type", typeDe(i.marque, i.modele, fiche(i) || d))}${sp("Année", d.annee)}${sp("Génération", d.generation)}${sp("Pays", d.pays)}${sp("Moteur", moteurSeul(d.moteur))}${sp("Puissance", d.puissance ? d.puissance + " ch" : "")}${sp("Vitesse max", d.vmax ? d.vmax + " km/h" : "")}${sp("0-100 km/h", d.zero100 ? d.zero100 + " s" : "")}${sp("Exemplaires", prodTexte(d.prod || fiche(i)?.prod))}${priceOf(i) ? sp("Valeur estimée", euro(priceOf(i)) + " €") : ""}</div>`;
    const fc = findCar(i.marque, i.modele), note = fc?.note || i.note;
    const pourquoi = fc?.rareteWhy || i.rareteWhy;
    if (note) html += jauge(note) + (pourquoi ? `<p class="d-sub">Rareté : ${esc(pourquoi)}</p>` : "");
    html += `<div class="desc"></div>`;
    if (d.history) html += `<h3>Histoire</h3><div class="story">${esc(d.history)}</div>`;
    if (Array.isArray(d.anecdotes) && d.anecdotes.length) html += `<h3>Anecdotes</h3>` + d.anecdotes.map((a) => `<div class="anec">${esc(a)}</div>`).join("");
    if (d.priceHistory) html += priceChart(d.priceHistory);
  } else if (i.prixPerso) html += `<div class="price-box"><div class="now">${euro(i.prixPerso)} €</div><small>Valeur saisie manuellement</small></div>`;
  if (i.fiche_ia?.fiche) html += `<h3>Caractéristiques</h3>` + grilleSpecs({ fiche: i.fiche_ia.fiche, signes: i.fiche_ia.signes || [] });
  if (i.photo) html += `<h3>Photos du modèle</h3><div class="gal modele-photos photo-ph" ${cle}></div>`;
  if (i.notes) html += `<h3>Mes notes</h3><div class="story you">${esc(i.notes)}</div>`;
  html += `<button class="mini-btn danger" id="btn-del">Supprimer ce spot</button>`;
  $("detail-body").innerHTML = html;
  hydratePhotos($("detail-body"));
  $("detail-body").querySelector(".main")?.addEventListener("click", (ev) => { $("lightbox-img").src = ev.target.src; $("lightbox").classList.remove("hidden"); });
  $("btn-del").addEventListener("click", () => { if (confirm("Supprimer ce spotting ?")) { window.SGDrive?.supprime(id); store.items = store.items.filter((x) => x.id !== id); save(); $("detail").classList.add("hidden"); renderGrid(); } });
  ficheEnrichie($("detail-body"), findCar(i.marque, i.modele) || { marque: i.marque, modele: i.modele, annee: i.db && i.db.annee });
  const main = $("detail-body").querySelector("img.main"); if (main) main.onclick = () => { $("lightbox-img").src = main.src; $("lightbox").classList.remove("hidden"); };
  $("detail").classList.remove("hidden"); $("detail").querySelector(".modal-content").scrollTop = 0;
}
$("lightbox-close").onclick = () => $("lightbox").classList.add("hidden");
$("detail-close").onclick = () => $("detail").classList.add("hidden");

/* ---------- Encyclopédie ---------- */
function renderEnc() {
  const q = norm($("enc-search").value), fm = $("enc-marque").value, fc = $("enc-cat").value;
  const list = CARS_DB.filter((c) => (!q || norm([c.marque, c.modele, c.moteur, c.annee, c.history, c.pays].join(" ")).includes(q)) && (!fm || c.marque === fm) && (!fc || typeDe(c.marque, c.modele, c) === fc));
  const S = { "annee-asc": (a, b) => (a.annee || 0) - (b.annee || 0), "annee-desc": (a, b) => (b.annee || 0) - (a.annee || 0), "prix-desc": (a, b) => (b.prixCourant || 0) - (a.prixCourant || 0), "prix-asc": (a, b) => (a.prixCourant ?? Infinity) - (b.prixCourant ?? Infinity), "puissance-desc": (a, b) => (b.puissance || 0) - (a.puissance || 0) }[$("enc-sort").value] || ((a, b) => norm(a.marque + a.modele).localeCompare(norm(b.marque + b.modele)));
  list.sort(S);
  $("enc-count").textContent = list.length + " / " + CARS_DB.length; $("enc-empty").style.display = list.length ? "none" : "block";
  const cache = wikiCache();
  const carte = (c) => { const k = c.marque + "|" + c.modele, p = cache[k], mention = mentionPhoto(k), has = Array.isArray(p) && p.length && !store.items.some((i) => i.marque === c.marque && i.modele === c.modele && i.photo); return `<div class="enc-card${has ? " with-photo" : ""}" data-mq="${esc(c.marque)}" data-mod="${esc(c.modele)}"><div class="enc-thumb photo-ph"${has ? ` style="background-image:url(&quot;${esc(p[0])}&quot;)"` : ` data-pk="${esc(k)}"`}>${has ? (mention ? `<em class="note-photo">${esc(mention)}</em>` : "") : `<img alt="" data-logo="${esc(c.marque)}">`}</div><b>${esc(c.marque)} ${esc(c.modele)}</b><dl class="enc-specs">${[["Année", c.annee], ["Puissance", c.puissance && env(c, "puissance") + c.puissance + " ch"], ["Moteur", c.moteur && env(c, "moteur") + moteurSeul(c.moteur)], ["Exemplaires", /\d/.test(c.prod || "") || c.prod === "Série limitée" || c.prod === "Grande série" ? c.prod : ""]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v ? esc(v) : "—"}</dd></div>`).join("")}</dl><div><span class="badge b-${slug(c.rarete)}">${esc(c.rarete)} · ${c.note}/10</span><span class="price">${c.prixCourant ? "≈ " + euro(c.prixCourant) + " €" + (c.approx?.prixCourant ? " estim." : "") : "—"}</span></div></div>`; };
  const grille = $("enc-grid"); let n = 0;
  const suite = () => {
    grille.querySelector(".more")?.remove();
    grille.insertAdjacentHTML("beforeend", list.slice(n, n + 40).map(carte).join("")); n += 40;
    grille.querySelectorAll("img[data-logo]").forEach((im) => { setLogo(im, im.dataset.logo); delete im.dataset.logo; });
    if (n < list.length) { const bt = document.createElement("button"); bt.type = "button"; bt.className = "mini-btn more"; bt.textContent = "Afficher plus de modèles"; bt.onclick = () => { suite(); hydratePhotos(grille); }; grille.appendChild(bt); }
  };
  grille.innerHTML = ""; suite();
  hydratePhotos($("enc-grid"));
}
$("enc-grid").addEventListener("click", (e) => {
  const el = e.target.closest(".enc-card"); if (!el) return;
  const c = findCar(el.dataset.mq, el.dataset.mod); if (c) ouvrirModele(c);
});
function ouvrirModele(c) {
  $("detail-body").innerHTML = modelCardHtml(c) + `<button class="mini-btn" id="btn-spot-this">Spotter ce modèle</button>`;
  hydratePhotos($("detail-body"));
  ficheEnrichie($("detail-body"), c);
  $("btn-spot-this").addEventListener("click", () => { $("detail").classList.add("hidden"); $("marque").value = c.marque; $("modele").value = c.modele; updateBrandLogo(); showModelCard(); switchTab("ajout"); window.scrollTo(0, 0); });
  $("detail").classList.remove("hidden"); $("detail").querySelector(".modal-content").scrollTop = 0;
}
["enc-search", "enc-marque", "enc-cat", "enc-sort"].forEach((id) => $(id).addEventListener("input", renderEnc));

/* ---------- Navigation et démarrage ---------- */
function switchTab(name) {
  window.scrollTo({ top: 0, behavior: "instant" });
  const garage = ["liste", "stats", "club", "enc"].includes(name);
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === (garage ? "liste" : name)));
  $("garage-seg").hidden = !garage;
  document.querySelectorAll("#garage-seg button").forEach((b) => b.classList.toggle("on", b.dataset.garage === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === name));
  if (name === "stats" && window.renderStats) renderStats();
  if (name === "liste") renderGrid();
  if (name === "enc") renderEnc();
  document.dispatchEvent(new CustomEvent("sg:onglet", { detail: name }));
}
document.querySelectorAll("#garage-seg button").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.garage)));
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
(function init() {
  const brands = [...CAR_BRANDS].sort((a, b) => a.localeCompare(b));
  const opts = (a) => a.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
  const rars = Object.keys(RANK), cats = [...new Set(CARS_DB.map((c) => c.catBase).filter(Boolean))];
  ["f-marque", "enc-marque"].forEach((id) => { $(id).innerHTML += opts(brands); });
  $("f-cat").innerHTML += opts(rars);
  $("enc-cat").innerHTML += opts(TYPES);
  $("f-type").innerHTML += opts(TYPES);
  $("f-annee").innerHTML += opts([...new Set(CARS_DB.map((c) => c.annee).filter(Boolean))].sort((a, b) => b - a).map(String));
  $("date").value = new Date().toISOString().slice(0, 10);
  renderBrandOptions(); renderModelOptions(); gvState(); renderGrid();
})();
const photosPretes = chargerPhotos();
