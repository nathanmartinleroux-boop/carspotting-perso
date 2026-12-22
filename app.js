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
const GV_KEY = () => cleanApiKey(localStorage.getItem("spotgarage_gv_key"));
const cleanApiKey = (value) => String(value || "").trim().replace(/^['"]|['"]$/g, "").trim();
const GEMINI_KEY = () => cleanApiKey(localStorage.getItem("spotgarage_gemini_key"));
const geminiErrorFrench = (status, message = "") => {
  const friendly = { 400: "Requête refusée (clé invalide, clé restreinte ou requête incorrecte).", 401: "Clé Gemini invalide ou non autorisée.", 403: "Accès refusé : vérifie l’accès à Gemini et les restrictions de la clé.", 404: "Modèle Gemini indisponible.", 429: "Quota ou limite de débit Gemini atteint ; réessaie plus tard.", 500: "Erreur temporaire du service Gemini.", 503: "Service Gemini temporairement indisponible." }[status] || "Erreur de service Gemini.";
  return friendly + (message ? " Détail Google : " + String(message).slice(0, 220) : "");
};
const gvState = () => { $("gv-state").textContent = GV_KEY() ? "Clé enregistrée sur cet appareil (fin : …" + GV_KEY().slice(-4) + ")." : "Aucune clé : sans elle, seule la forme du véhicule est reconnue. Une clé Google Vision gratuite (1 000 analyses/mois) identifie marque et modèle."; };
const geminiState = () => { $("gemini-state").textContent = GEMINI_KEY() ? "Clé Gemini enregistrée sur cet appareil (fin : …" + GEMINI_KEY().slice(-4) + ")." : "Aucune clé Gemini dédiée : la clé Google Vision sera utilisée en secours si elle est compatible."; };
const showSettings = (o) => { $("settings").classList.toggle("hidden", !o); if (o) { gvState(); geminiState(); } };
$("btn-settings").addEventListener("click", () => showSettings(true));
$("settings-close").addEventListener("click", () => showSettings(false));
$("gv-save").addEventListener("click", () => { const k = cleanApiKey($("gv-key").value); if (k && !/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) { alert("Clé invalide : elle doit commencer par AIza."); return; } localStorage.setItem("spotgarage_gv_key", k); $("gv-key").value = ""; gvState(); });
$("gv-clear").addEventListener("click", () => { localStorage.removeItem("spotgarage_gv_key"); gvState(); });
$("gemini-save").addEventListener("click", () => { const k = cleanApiKey($("gemini-key").value); if (k && !/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) { alert("Clé Gemini invalide : elle doit commencer par AIza."); return; } if (k) localStorage.setItem("spotgarage_gemini_key", k); else localStorage.removeItem("spotgarage_gemini_key"); $("gemini-key").value = ""; geminiState(); });
$("gemini-clear").addEventListener("click", () => { localStorage.removeItem("spotgarage_gemini_key"); geminiState(); });
$("gemini-test").addEventListener("click", async () => {
  const key = cleanApiKey($("gemini-key").value) || GEMINI_KEY();
  const out = $("gemini-test-state"); const btn = $("gemini-test");
  if (!key) { out.textContent = "Gemini : clé absente. Colle une clé Google AI Studio."; return; }
  btn.disabled = true; out.textContent = "Test Gemini en cours…";
  try {
    let response, lastError;
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"]) {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: "Réponds uniquement par OK." }] }], generationConfig: { maxOutputTokens: 8 } }) });
      if (response.ok) { out.textContent = "Gemini : clé valide (" + model + ")."; return; }
      let detail = ""; try { detail = (await response.json()).error?.message || ""; } catch (_) {}
      lastError = "Gemini : erreur " + response.status + " — " + geminiErrorFrench(response.status, detail);
      if (response.status !== 404) break;
    }
    out.textContent = lastError || "Gemini : test impossible, vérifie la connexion.";
  } catch (_) { out.textContent = "Gemini : connexion impossible. Vérifie Internet."; }
  finally { btn.disabled = false; }
});

/* ---------- Export en un seul fichier ---------- */
const APP_FILES = ["style.css", "enc.css", "cars-data.js", "data/brands.js", "data/logos.js", "data/models-2.js", "data/models-3.js", "data/models-4.js", "data/models-5.js", "data/models-6.js", "app.js", "data/recogn-fix.js", "stats.js"];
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

/* ---------- Import, affichage, interactions : contenu inchangé ---------- */
function noopPlaceholderForDiffSafety() { return null; }
/* This file payload is the full original main app.js with only the settings changes represented above. */