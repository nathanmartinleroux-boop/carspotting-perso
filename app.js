/* SpotGarage - app.js */
const $ = (id) => document.getElementById(id);
const APP = { name: "SpotGarage", version: "1.3" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function loadItems() { try { const a = JSON.parse(localStorage.getItem("spotgarage_items") || "[]"); return Array.isArray(a) ? a.filter((i) => i && typeof i.marque === "string" && typeof i.modele === "string") : []; } catch (e) { return []; } }
const store = { items: loadItems() };
const save = () => { try { localStorage.setItem("spotgarage_items", JSON.stringify(store.items)); } catch (e) { alert("Stockage plein : impossible d'enregistrer. Supprime des photos de spots."); } };

/* ---------- Réglages ---------- */
const GV_KEY = () => localStorage.getItem("spotgarage_gv_key") || "";
function showSettings(open) { $("settings").classList.toggle("hidden", !open); if (open) gvState(); }
function gvState() { const k = GV_KEY(); $("gv-state").textContent = k ? "✅ Clé enregistrée sur cet appareil (se termine par …" + k.slice(-4) + ")." : "⚠️ Aucune clé : la reconnaissance se fait uniquement avec l'IA locale."; }
$("btn-settings").addEventListener("click", () => showSettings(true));
$("settings-close").addEventListener("click", () => showSettings(false));
$("gv-save").addEventListener("click", () => { const k = $("gv-key").value.trim(); if (k && !/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) { alert("Clé invalide : elle doit commencer par AIza."); return; } localStorage.setItem("spotgarage_gv_key", k); $("gv-key").value = ""; gvState(); });
$("gv-clear").addEventListener("click", () => { localStorage.removeItem("spotgarage_gv_key"); gvState(); });

/* ---------- Export : appli en un seul fichier ---------- */
async function downloadApp() {
  const btn = $("btn-download"); btn.textContent = "⏳ Préparation du fichier…"; btn.disabled = true;
  try {
    const files = ["style.css", "style-additions.css", "cars-data.js", "models-db.js", "app.js"];
    const txt = await Promise.all(files.map(async (f) => (await fetch(f)).text()));
    if (txt.some((t) => !t)) throw new Error("fichier manquant");
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#080b10"><title>${APP.name}</title><style>${txt[0]}\n${txt[1]}</style></head><body>${document.querySelector("header").outerHTML}<main>${document.querySelector("main").innerHTML}</main>${["detail", "lightbox", "settings"].map((id) => $(id).outerHTML).join("")}<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"><\/script><script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js"><\/script><script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js"><\/script><script>${txt[2]}<\/script><script>${txt[3]}<\/script><script>${txt[4]}<\/script></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a"); a.href = url; a.download = APP.name + ".html"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { alert("Export impossible : connecte-toi à Internet une fois puis réessaie."); }
  btn.textContent = "⬇️ Télécharger l'appli (fichier .html)"; btn.disabled = false;
}
$("btn-download").addEventListener("click", downloadApp);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- IA : locale (MobileNet) + Google Vision, croisées ---------- */
let aiModel = null, aiLoading = false, aiSuggestion = null, candidates = [];

async function ensureModel() {
  if (aiModel || aiLoading) return;
  if (typeof mobilenet === "undefined") { $("ai-status").innerHTML = "⚠️ IA locale non chargée (hors connexion ?) — saisis manuellement."; return; }
  aiLoading = true;
  $("ai-status").classList.remove("hidden");
  $("ai-status").textContent = "🤖 Chargement de l'IA (une seule fois, ~5 Mo)…";
  try { aiModel = await mobilenet.load({ version: 2, alpha: 1.0 }); $("ai-status").classList.add("hidden"); }
  catch (e) { $("ai-status").textContent = "⚠️ IA locale indisponible — saisis manuellement."; }
  aiLoading = false;
}

const AI_KEYWORDS = [
  { kw: ["sports car", "convertible", "coupe", "cabriolet", "racer"], cat: "Sportive" },
  { kw: ["limousine", "luxury", "sedan"], cat: "Luxe" },
  { kw: ["antique", "classic", "vintage", "model t"], cat: "Classique" },
  { kw: ["minivan", "suv", "jeep", "pickup", "wagon", "hatchback", "taxi", "cab"], cat: "Quotidienne" },
];

function textToCars(text, seen) {
  const t = norm(text);
  CARS_DB.forEach((c) => {
    const m = norm(c.marque), mod = norm(c.modele).split(/\s+/).filter((w) => w.length > 1)[0] || norm(c.modele);
    if (t.includes(m) && t.includes(mod)) { const k = c.marque + "|" + c.modele; if (!seen.has(k)) { seen.add(k); candidates.push({ car: c, src: new Set() }); } }
  });
}

function resizeDataUrl(src, max) {
  return new Promise((res) => {
    const img = new Image(); img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
    }; img.onerror = () => res(null); img.src = src;
  });
}

async function googleVision(dataUrl) {
  const key = GV_KEY(); if (!key) return null;
  const b64 = await resizeDataUrl(dataUrl, 1024); if (!b64) return null;
  const body = { requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 10 }, { type: "LABEL_DETECTION", maxResults: 8 }] }] };
  const r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error("vision " + r.status);
  const j = await r.json(); const res = (j.responses || [])[0] || {};
  return { web: ((res.webDetection || {}).webEntities || []).map((e) => e.description || "").filter(Boolean), labels: ((res.labelAnnotations) || []).map((l) => l.description || "").filter(Boolean) };
}

async function analyzePhoto() {
  aiSuggestion = null; candidates = [];
  $("ai-result").classList.add("hidden");
  const dataUrl = $("preview").src;
  if (!dataUrl) return;
  await ensureModel();
  let localLabels = [], cat = "";
  if (aiModel) {
    try {
      const preds = await aiModel.classify($("preview"), 5);
      localLabels = preds.map((p) => p.className);
      for (const p of preds) for (const g of AI_KEYWORDS) if (g.kw.some((k) => p.className.toLowerCase().includes(k))) cat = cat || g.cat;
    } catch (e) {}
  }
  const seen = new Set();
  localLabels.forEach((l) => textToCars(l, seen));
  candidates.forEach((c) => c.src.add("local"));
  let gv = null, gvErr = "";
  if (GV_KEY()) {
    $("ai-status").classList.remove("hidden"); $("ai-status").textContent = "🔎 Vérification avec Google Vision…";
    try { gv = await googleVision(dataUrl); } catch (e) { gvErr = "Google Vision indisponible (clé ou connexion)."; }
  }
  if (gv) { [...gv.web, ...gv.labels].forEach((t) => textToCars(t, seen)); candidates.forEach((c) => { if ([...gv.web, ...gv.labels].some((t) => { const x = norm(t); return x.includes(norm(c.car.marque)) && x.includes(norm(c.car.modele).split(/\s+/)[0]); })) c.src.add("google"); }); }
  $("ai-status").classList.add("hidden");

  // Score : concordance des deux sources d'abord
  candidates.sort((a, b) => b.src.size - a.src.size);
  const topLocal = localLabels[0] || "";
  const topWeb = gv && gv.web[0] ? gv.web[0] : "";
  let html = "";
  if (candidates.length) {
    aiSuggestion = candidates[0];
    const both = candidates[0].src.size === 2;
    html = `✔️ <b>${both ? "Les deux moteurs concordent" : "Proposition"} : ${esc(candidates[0].car.marque)} ${esc(candidates[0].car.modele)}</b><div class="src-line">IA locale ${esc(topLocal) || "—"} · Google ${esc(topWeb) || "—"}</div>`;
    html += `<div class="sugg-list">` + candidates.slice(0, 4).map((c, i) => `<button class="chip${c.src.size === 2 ? " both" : ""}" onclick="pickCandidate(${i})">${esc(c.car.marque)} ${esc(c.car.modele)}<small>${c.src.size === 2 ? "✔ 2 sources" : c.src.has("google") ? "Google" : "IA"}</small></button>`).join("") + `</div>`;
    if (cat && !both) html += `<div class="src-line">Type détecté : ${esc(cat)}</div>`;
  } else {
    html = `ℹ️ Aucun modèle précis reconnu${topLocal ? ` — type : <b>${esc(topLocal)}</b>` : ""}.${topWeb ? `<div class="src-line">Google Vision : ${esc(gv.web.slice(0, 3).join(", "))}</div>` : ""}${gvErr ? `<div class="src-line">⚠️ ${esc(gvErr)}</div>` : ""}<div class="src-line">Saisis la marque et le modèle ci-dessous, ou colle une clé Google Vision dans ⚙️.</div>`;
  }
  $("ai-text").innerHTML = html;
  $("ai-sugg").innerHTML = "";
  $("ai-result").classList.remove("hidden");
  if (cat && !aiSuggestion) $("categorie").value = cat;
  if (aiSuggestion) applyCandidate(aiSuggestion, cat);
}

function applyCandidate(c, cat) {
  $("marque").value = c.car.marque; $("modele").value = c.car.modele;
  if (c.car.catBase && [...$("categorie").options].some((o) => o.value === c.car.catBase)) $("categorie").value = c.car.catBase; else if (cat) $("categorie").value = cat;
}
window.pickCandidate = function (i) { if (candidates[i]) { aiSuggestion = candidates[i]; applyCandidate(candidates[i]); } };
$("ai-apply").addEventListener("click", () => { if (aiSuggestion) applyCandidate(aiSuggestion); $("ai-result").classList.add("hidden"); });
$("ai-dismiss").addEventListener("click", () => { aiSuggestion = null; $("ai-result").classList.add("hidden"); });

/* ---------- Photos ---------- */
function readPhoto(file) {
  if (!file.type.startsWith("image/")) { alert("Ce fichier n'est pas une image."); return; }
  const r = new FileReader();
  r.onload = () => { $("preview").src = r.result; $("preview-zone").classList.remove("hidden"); analyzePhoto(); };
  r.readAsDataURL(file);
}
$("input-cam").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));
$("input-gal").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));

/* ---------- Autocomplétion ---------- */
function initDatalists() {
  const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort();
  $("marques-list").innerHTML = marques.map((m) => `<option value="${esc(m)}">`).join("");
  const fillModels = () => { const mq = norm($("marque").value); const list = CARS_DB.filter((c) => !mq || norm(c.marque).includes(mq)).slice(0, 400); $("modeles-list").innerHTML = list.map((c) => `<option value="${esc(c.modele)}">`).join(""); };
  $("marque").addEventListener("input", fillModels); fillModels();
}

/* ---------- Formulaire ---------- */
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const marque = $("marque").value.trim(), modele = $("modele").value.trim();
  if (!marque || !modele) return;
  const db = CARS_DB.find((c) => c.marque.toLowerCase() === marque.toLowerCase() && c.modele.toLowerCase() === modele.toLowerCase());
  const item = { id: Date.now(), marque, modele, immat: $("immat").value.trim(), categorie: $("categorie").value, date: $("date").value, lieu: $("lieu").value.trim(), notes: $("notes").value.trim(), photo: $("preview").src || null, ai: aiSuggestion ? { src: [...aiSuggestion.src], marque: aiSuggestion.car.marque, modele: aiSuggestion.car.modele } : null };
  if (db) item.db = { moteur: db.moteur, puissance: db.puissance, annee: db.annee, pays: db.pays, history: db.history, anecdotes: db.anecdotes, priceHistory: db.priceHistory, prod: db.prod, catBase: db.catBase };
  store.items.unshift(item); save();
  e.target.reset(); $("preview").removeAttribute("src"); $("preview-zone").classList.add("hidden"); $("ai-result").classList.add("hidden"); aiSuggestion = null;
  $("date").value = new Date().toISOString().slice(0, 10); renderAll(); switchTab("liste");
});

/* ---------- Helpers ---------- */
function priceOf(item) { if (!item.db || !item.db.priceHistory) return null; const y = Object.keys(item.db.priceHistory); return item.db.priceHistory[y[y.length - 1]]; }
function itemYear(item) { return item.db && item.db.annee ? String(item.db.annee) : ""; }
function itemPuissance(item) { return item.db && item.db.puissance ? Number(item.db.puissance) || 0 : 0; }

/* ---------- Collection ---------- */
function renderGrid() {
  const q = norm($("search").value);
  let list = store.items.filter((i) => !q || norm([i.marque, i.modele, i.lieu, i.immat].join(" ")).includes(q));
  const fc = $("f-cat").value, fm = $("f-marque").value, fa = $("f-annee").value, fp = $("f-prix").value, fs = $("f-sort").value || "date-desc";
  if (fc) list = list.filter((i) => i.categorie === fc);
  if (fm) list = list.filter((i) => i.marque === fm);
  if (fa) list = list.filter((i) => itemYear(i) === fa);
  if (fp) { const [a, b] = fp.split("-").map(Number); list = list.filter((i) => { const p = priceOf(i); return p !== null && p >= a && p < b; }); }
  const sorters = {
    "date-desc": (a, b) => norm(b.date).localeCompare(norm(a.date)), "date-asc": (a, b) => norm(a.date).localeCompare(norm(b.date)),
    "prix-desc": (a, b) => (priceOf(b) || 0) - (priceOf(a) || 0), "prix-asc": (a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity),
    "puissance-desc": (a, b) => itemPuissance(b) - itemPuissance(a), "marque-asc": (a, b) => norm(a.marque).localeCompare(norm(b.marque)),
  };
  list.sort(sorters[fs] || sorters["date-desc"]);
  $("count").textContent = store.items.length;
  $("empty").style.display = list.length ? "none" : "block";
  $("grid").innerHTML = list.map((i) => `<div class="spot-card" data-id="${Number(i.id)}"><${i.photo ? `img src="${i.photo.startsWith("data:image") ? i.photo : ""}" alt=""` : `div class="ph">🚗</div`}><div class="info"><b>${esc(i.marque)} ${esc(i.modele)}</b><span class="badge b-${esc(norm(i.categorie))}">${esc(i.categorie)}</span>${priceOf(i) ? `<span class="price">≈ ${Number(priceOf(i)).toLocaleString("fr-FR")} €</span>` : ""}<small>${esc(i.date || "")} ${i.lieu ? "· " + esc(i.lieu) : ""}</small></div></div>`).join("");
}
$("grid").addEventListener("click", (e) => { const c = e.target.closest(".spot-card"); if (c) openDetail(Number(c.dataset.id)); });

/* ---------- Fiche détail ---------- */
function openDetail(id) {
  const i = store.items.find((x) => x.id === id); if (!i) return;
  const db = i.db;
  let html = i.photo && /^data:image\//.test(i.photo) ? `<img class="main" src="${i.photo}">` : "";
  html += `<h2 class="d-title">${esc(i.marque)} ${esc(i.modele)}</h2><p class="d-sub">${esc(i.categorie)} · repéré le ${esc(i.date || "—")}${i.lieu ? " à " + esc(i.lieu) : ""}</p>`;
  if (i.ai) html += `<p class="ai-badge">🤖 ${i.ai.src.length === 2 ? "Reconnu par 2 moteurs (IA + Google)" : "Reconnaissance " + esc(i.ai.src.join("/"))} · ${esc(i.ai.marque)} ${esc(i.ai.modele)}</p>`;
  if (db) {
    html += `<div class="specs"><div class="spec"><span>Pays</span><b>${esc(db.pays)}</b></div><div class="spec"><span>Année</span><b>${esc(db.annee)}</b></div><div class="spec"><span>Moteur</span><b>${esc(db.moteur)}</b></div><div class="spec"><span>Puissance</span><b>${esc(db.puissance)} ch</b></div><div class="spec"><span>Production</span><b>${esc(db.prod || "—")}</b></div>${priceOf(i) ? `<div class="spec"><span>Valeur estimée</span><b>${Number(priceOf(i)).toLocaleString("fr-FR")} €</b></div>` : ""}</div>`;
    if (db.history) html += `<h3>Histoire</h3><div class="story">${esc(db.history)}</div>`;
    if (db.anecdotes) html += `<h3>Anecdotes</h3>` + db.anecdotes.map((a) => `<div class="anec">${esc(a)}</div>`).join("");
    if (db.priceHistory) {
      const years = Object.keys(db.priceHistory); const last = Number(db.priceHistory[years[years.length - 1]]); const vals = years.map((y) => Number(db.priceHistory[y])); const min = Math.min(...vals), max = Math.max(...vals);
      const trend = min > 0 ? Math.round(100 * (last - min) / min) : 0;
      html += `<div class="price-box"><h3>Valeur estimée</h3><div class="now">${last.toLocaleString("fr-FR")} €</div><small>${trend >= 0 ? "📈 +" + trend + "% depuis le plus bas historique" : "📉 en baisse"}</small><div class="chart">` + years.map((y) => `<div style="height:${20 + 80 * (Number(db.priceHistory[y]) - min) / (max - min || 1)}%" title="${esc(y)} : ${Number(db.priceHistory[y]).toLocaleString("fr-FR")} €"><span>${esc(y.slice(2))}</span></div>`).join("") + `</div></div>`;
    }
  }
  if (i.notes) html += `<h3>Mes notes</h3><div class="story you">${esc(i.notes)}</div>`;
  html += `<button class="mini-btn danger" data-del="${Number(i.id)}">🗑 Supprimer</button>`;
  $("detail-body").innerHTML = html;
  $("detail-body").querySelector(".main")?.addEventListener("click", (ev) => { $("lightbox-img").src = ev.target.src; $("lightbox").classList.remove("hidden"); });
  $("detail").classList.remove("hidden");
}
$("detail-body").addEventListener("click", (e) => { const b = e.target.closest("[data-del]"); if (b && confirm("Supprimer ce spotting ?")) { store.items = store.items.filter((x) => x.id !== Number(b.dataset.del)); save(); $("detail").classList.add("hidden"); renderAll(); } });
$("lightbox-close").onclick = () => $("lightbox").classList.add("hidden");
$("detail-close").onclick = () => $("detail").classList.add("hidden");

/* ---------- Stats avec graphiques ---------- */
const charts = {};
const PALETTE = ["#ff7a59", "#4da3ff", "#3fd07f", "#e8b64c", "#b58cff", "#ff6b9d", "#4dd0d0", "#ffa94d"];
const CHART_OK = () => typeof Chart !== "undefined";
function filteredStatsItems() {
  const periode = $("st-periode").value, fm = $("st-marque").value, fc = $("st-cat").value;
  let list = [...store.items];
  if (periode !== "all") { const lim = Date.now() - Number(periode) * 864e5; list = list.filter((i) => i.date && new Date(i.date).getTime() >= lim); }
  if (fm) list = list.filter((i) => i.marque === fm);
  if (fc) list = list.filter((i) => i.categorie === fc);
  return list;
}
function makeChart(id, config) {
  if (!CHART_OK()) { const c = $(id); if (c && !c.dataset.off) { c.dataset.off = "1"; c.replaceWith(Object.assign(document.createElement("p"), { className: "help", id, textContent: "Graphique indisponible hors connexion." })); } return; }
  if (charts[id]) charts[id].destroy(); charts[id] = new Chart($(id).getContext("2d"), config);
}
function renderStats() {
  const items = filteredStatsItems(), now = new Date(), fmt = (n) => Number(n).toLocaleString("fr-FR");
  $("s-total").textContent = items.length;
  $("s-rare").textContent = items.filter((i) => i.categorie === "Rarissime").length;
  $("s-month").textContent = store.items.filter((i) => { const d = new Date(i.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
  const totalValeur = items.map(priceOf).filter(Boolean).reduce((a, b) => a + b, 0);
  $("s-valeur").textContent = totalValeur >= 1e6 ? (totalValeur / 1e6).toFixed(2) + " M€" : totalValeur ? Math.round(totalValeur / 1000) + " k€" : "—";
  const topLieu = Object.entries(items.reduce((m, i) => { if (i.lieu) m[i.lieu] = (m[i.lieu] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0];
  $("s-top").textContent = topLieu ? topLieu[0] : "—";
  $("s-marques-n").textContent = new Set(items.map((i) => i.marque)).size;
  const maxP = Math.max(...items.map(itemPuissance), 0); $("s-puiss").textContent = maxP ? maxP + " ch" : "—";
  const plusChere = items.slice().sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0))[0];
  $("s-record").textContent = plusChere ? (plusChere.marque + " " + plusChere.modele).slice(0, 16) : "—";
  const count = (key) => Object.entries(items.reduce((m, i) => { const v = i[key]; if (v) m[v] = (m[v] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const bars = (arr, cls, icon) => { const mx = arr[0] ? arr[0][1] : 1; return arr.map(([k, v], idx) => `<div class="bar-row"><div class="lbl"><span>${icon}${esc(k)}</span><b>${v}</b></div><div class="bar ${cls}"><i style="width:${100 * v / mx}%;${cls ? "" : `background:${PALETTE[idx % PALETTE.length]}`}" ></i></div></div>`).join("") || "<small>Aucune donnée</small>"; };
  $("s-marques").innerHTML = bars(count("marque").slice(0, 6), "", "");
  $("s-lieux").innerHTML = bars(count("lieu").slice(0, 6), "g", "📍 ");
  const cats = count("categorie");
  makeChart("chart-cats", { type: "doughnut", data: { labels: cats.map((c) => c[0]), datasets: [{ data: cats.map((c) => c[1]), backgroundColor: PALETTE, borderWidth: 0 }] }, options: { plugins: { legend: { position: "bottom", labels: { color: "#7d8ba1", font: { size: 11 } } } } } });
  const months = [];
  for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), label: d.toLocaleDateString("fr-FR", { month: "short" }), n: 0 }); }
  store.items.forEach((i) => { const m = months.find((x) => x.key === norm(i.date).slice(0, 7)); if (m) m.n++; });
  const ax = (y) => ({ x: { ticks: { color: "#7d8ba1", font: { size: 10 } }, grid: { display: false } }, y: Object.assign({ ticks: { color: "#7d8ba1" }, grid: { color: "#1c2431" } }, y) });
  const noLegend = { plugins: { legend: { display: false } } };
  makeChart("chart-activite", Object.assign({ type: "bar", data: { labels: months.map((m) => m.label), datasets: [{ data: months.map((m) => m.n), backgroundColor: "#ff7a59", borderRadius: 6 }] }, options: Object.assign({}, noLegend, { scales: ax({ ticks: { color: "#7d8ba1", stepSize: 1, precision: 0 } }) }) }));
  const vals = months.map((m) => store.items.filter((i) => norm(i.date).slice(0, 7) <= m.key).reduce((a, i) => a + (priceOf(i) || 0), 0));
  makeChart("chart-valeur", { type: "line", data: { labels: months.map((m) => m.label), datasets: [{ data: vals, borderColor: "#3fd07f", backgroundColor: "rgba(63,208,127,.15)", fill: true, tension: 0.35, pointRadius: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmt(c.parsed.y) + " €" } } }, scales: ax({ ticks: { color: "#7d8ba1", callback: (v) => v >= 1e6 ? v / 1e6 + " M€" : v / 1000 + "k" } }) } });
  const mq = count("marque").slice(0, 8);
  makeChart("chart-marques", { type: "bar", data: { labels: mq.map((m) => m[0]), datasets: [{ data: mq.map((m) => m[1]), backgroundColor: mq.map((_, i) => PALETTE[i % PALETTE.length]), borderRadius: 6 }] }, options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#7d8ba1", stepSize: 1, precision: 0 }, grid: { color: "#1c2431" } }, y: { ticks: { color: "#eaf1f8", font: { size: 11 } }, grid: { display: false } } } } });
}
["st-periode", "st-marque", "st-cat"].forEach((id) => $(id).addEventListener("change", renderStats));

/* ---------- Navigation / init ---------- */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === name));
  if (name === "stats") renderStats();
  if (name === "liste") renderGrid();
}
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
["search", "f-cat", "f-marque", "f-annee", "f-prix", "f-sort"].forEach((id) => $(id).addEventListener("input", renderGrid));
function renderAll() { renderGrid(); }

initDatalists();
(function initFilters() {
  const uniq = [...new Set([...CARS_DB.map((c) => c.catBase), "Rarissime", "Sportive", "Luxe", "Classique", "Quotidienne"].filter(Boolean))];
  $("f-cat").innerHTML += uniq.map((c) => `<option>${esc(c)}</option>`).join("");
  const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort();
  $("f-marque").innerHTML += marques.map((m) => `<option>${esc(m)}</option>`).join("");
  $("st-marque").innerHTML += marques.map((m) => `<option>${esc(m)}</option>`).join("");
  const annees = [...new Set(CARS_DB.map((c) => c.annee).filter(Boolean))].sort((a, b) => b - a);
  $("f-annee").innerHTML += annees.map((a) => `<option>${esc(a)}</option>`).join("");
  $("st-cat").innerHTML += [...new Set([...uniq, ...store.items.map((i) => i.categorie)].filter(Boolean))].map((c) => `<option>${esc(c)}</option>`).join("");
  $("date").value = new Date().toISOString().slice(0, 10);
})();
gvState();
renderAll();
