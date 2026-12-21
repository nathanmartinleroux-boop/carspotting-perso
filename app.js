/* CarSpot Perso - app.js */
const $ = (id) => document.getElementById(id);
const store = { items: JSON.parse(localStorage.getItem("carspot_items") || "[]") };
const save = () => localStorage.setItem("carspot_items", JSON.stringify(store.items));

/* ---------- IA : reconnaissance embarquée ---------- */
let aiModel = null, aiLoading = false, currentPhotoData = null, aiSuggestion = null;

async function ensureModel() {
  if (aiModel || aiLoading) return;
  aiLoading = true;
  $("ai-status").classList.remove("hidden");
  $("ai-status").innerHTML = "🤖 Chargement de l'IA de reconnaissance (une seule fois, ~5 Mo)...";
  try {
    aiModel = await mobilenet.load({ version: 2, alpha: 1.0 });
    $("ai-status").classList.add("hidden");
  } catch (e) {
    $("ai-status").innerHTML = "⚠️ IA indisponible hors ligne — remplis les champs manuellement.";
  }
  aiLoading = false;
}

const AI_KEYWORDS = [
  { kw: ["sports car", "convertible", "coupe", "cabriolet"], cat: "Sportive" },
  { kw: ["limousine", "luxury"], cat: "Luxe" },
  { kw: ["antique", "classic"], cat: "Classique" },
  { kw: ["minivan", "suv", "jeep", "pickup", "wagon", "hatchback"], cat: "Quotidienne" },
];

async function analyzePhoto() {
  currentPhotoData = $("preview").src || null;
  aiSuggestion = null;
  $("ai-result").classList.add("hidden");
  await ensureModel();
  if (!aiModel) return;
  const img = $("preview");
  try {
    const preds = await aiModel.classify(img, 5);
    if (!preds.length) return;
    const top = preds[0];
    let cat = "";
    for (const p of preds) {
      for (const g of AI_KEYWORDS) if (g.kw.some((k) => p.className.toLowerCase().includes(k))) cat = g.cat;
    }
    aiSuggestion = { label: top.className, proba: Math.round(top.probability * 100), cat };
    $("ai-text").innerHTML = `Reconnaissance : <b>${top.className}</b> (${aiSuggestion.proba}% de confiance).<br><small>L'IA identifie le type de véhicule. Vérifie/complète la marque et le modèle ci-dessous — tout est modifiable.</small>`;
    $("ai-result").classList.remove("hidden");
    if (cat) $("categorie").value = cat;
  } catch (e) {
    $("ai-text").textContent = "Analyse impossible sur cette photo. Remplis manuellement.";
    $("ai-result").classList.remove("hidden");
  }
}

$("ai-apply").addEventListener("click", () => {
  if (!aiSuggestion) return;
  const words = aiSuggestion.label.toLowerCase();
  const match = CARS_DB.find((m) => words.includes(m.marque.toLowerCase()) || words.includes(m.modele.toLowerCase().split(" ")[0]));
  if (match) {
    $("marque").value = match.marque;
    $("modele").value = match.modele;
  }
  if (aiSuggestion.cat) $("categorie").value = aiSuggestion.cat;
  $("ai-result").classList.add("hidden");
});
$("ai-dismiss").addEventListener("click", () => $("ai-result").classList.add("hidden"));

/* ---------- Photos ---------- */
function readPhoto(file) {
  const r = new FileReader();
  r.onload = () => {
    $("preview").src = r.result;
    $("preview-zone").classList.remove("hidden");
    analyzePhoto();
  };
  r.readAsDataURL(file);
}
$("input-cam").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));
$("input-gal").addEventListener("change", (e) => e.target.files[0] && readPhoto(e.target.files[0]));

/* ---------- Autocomplétion ---------- */
function initDatalists() {
  const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort();
  $("marques-list").innerHTML = marques.map((m) => `<option value="${m}">`).join("");
  const fillModels = () => {
    const mq = $("marque").value.trim().toLowerCase();
    const list = CARS_DB.filter((c) => !mq || c.marque.toLowerCase().includes(mq));
    $("modeles-list").innerHTML = list.map((c) => `<option value="${c.modele}">`).join("");
  };
  $("marque").addEventListener("input", fillModels);
  fillModels();
}

/* ---------- Formulaire ---------- */
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const marque = $("marque").value.trim();
  const modele = $("modele").value.trim();
  const db = CARS_DB.find((c) => c.marque.toLowerCase() === marque.toLowerCase() && c.modele.toLowerCase() === modele.toLowerCase());
  const item = {
    id: Date.now(), marque, modele,
    immat: $("immat").value.trim(),
    categorie: $("categorie").value,
    date: $("date").value,
    lieu: $("lieu").value.trim(),
    notes: $("notes").value.trim(),
    photo: $("preview").src || null,
    aiConfidence: aiSuggestion ? aiSuggestion.proba : null,
  };
  if (db) item.db = { moteur: db.moteur, puissance: db.puissance, annee: db.annee, pays: db.pays, history: db.history, anecdotes: db.anecdotes, priceHistory: db.priceHistory, prod: db.prod, catBase: db.catBase };
  store.items.unshift(item);
  save();
  e.target.reset();
  $("preview").removeAttribute("src");
  $("preview-zone").classList.add("hidden");
  $("ai-result").classList.add("hidden");
  aiSuggestion = null;
  $("date").value = new Date().toISOString().slice(0, 10);
  renderAll();
  switchTab("liste");
});

/* ---------- Helpers ---------- */
function priceOf(item) {
  if (!item.db || !item.db.priceHistory) return null;
  const years = Object.keys(item.db.priceHistory);
  return item.db.priceHistory[years[years.length - 1]];
}
function itemYear(item) { return item.db && item.db.annee ? item.db.annee : ""; }
function itemPuissance(item) { return item.db && item.db.puissance ? item.db.puissance : 0; }

/* ---------- Collection ---------- */
function renderGrid() {
  const q = ($( "search").value || "").toLowerCase();
  let list = store.items.filter((i) => !q || [i.marque, i.modele, i.lieu, i.immat].join(" ").toLowerCase().includes(q));
  const fc = $("f-cat").value, fm = $("f-marque").value, fa = $("f-annee").value, fp = $("f-prix").value, fs = $("f-sort").value || "date-desc";
  if (fc) list = list.filter((i) => i.categorie === fc);
  if (fm) list = list.filter((i) => i.marque === fm);
  if (fa) list = list.filter((i) => itemYear(i) === fa);
  if (fp) { const [a, b] = fp.split("-").map(Number); list = list.filter((i) => { const p = priceOf(i); return p !== null && p >= a && p < b; }); }
  const sorters = {
    "date-desc": (a, b) => (b.date || "").localeCompare(a.date || ""),
    "date-asc": (a, b) => (a.date || "").localeCompare(b.date || ""),
    "prix-desc": (a, b) => (priceOf(b) || 0) - (priceOf(a) || 0),
    "prix-asc": (a, b) => (priceOf(a) || 1e15) - (priceOf(b) || 1e15),
    "puissance-desc": (a, b) => itemPuissance(b) - itemPuissance(a),
    "marque-asc": (a, b) => a.marque.localeCompare(b.marque),
  };
  list.sort(sorters[fs]);
  $("count").textContent = store.items.length;
  $("empty").style.display = list.length ? "none" : "block";
  $("grid").innerHTML = list.map((i) => `
    <div class="spot-card" onclick="openDetail(${i.id})">
      ${i.photo ? `<img src="${i.photo}" alt="">` : `<div class="ph">🚗</div>`}
      <div class="info">
        <b>${i.marque} ${i.modele}</b>
        <span class="badge b-${i.categorie.toLowerCase()}">${i.categorie}</span>
        ${priceOf(i) ? `<span class="price">≈ ${priceOf(i).toLocaleString("fr-FR")} €</span>` : ""}
        <small>${i.date || ""} ${i.lieu ? "· " + i.lieu : ""}</small>
      </div>
    </div>`).join("");
}

/* ---------- Fiche détail ---------- */
window.openDetail = function (id) {
  const i = store.items.find((x) => x.id === id);
  if (!i) return;
  const db = i.db;
  let html = i.photo ? `<img class="main" src="${i.photo}" onclick="showLightbox(this.src)">` : "";
  html += `<h2 class="d-title">${i.marque} ${i.modele}</h2>`;
  html += `<p class="d-sub">${i.categorie} · repéré le ${i.date || "—"}${i.lieu ? " à " + i.lieu : ""}</p>`;
  if (i.aiConfidence) html += `<p class="ai-badge">🤖 Reconnaissance IA : ${i.aiConfidence}%</p>`;
  if (db) {
    html += `<div class="specs">
      <div class="spec"><span>Pays</span><b>${db.pays}</b></div>
      <div class="spec"><span>Année</span><b>${db.annee}</b></div>
      <div class="spec"><span>Moteur</span><b>${db.moteur}</b></div>
      <div class="spec"><span>Puissance</span><b>${db.puissance} ch</b></div>
      <div class="spec"><span>Production</span><b>${db.prod || "—"}</b></div>
      ${priceOf(i) ? `<div class="spec"><span>Valeur estimée</span><b>${priceOf(i).toLocaleString("fr-FR")} €</b></div>` : ""}
    </div>`;
    if (db.history) html += `<h3>Histoire</h3><div class="story">${db.history}</div>`;
    if (db.anecdotes) html += `<h3>Anecdotes</h3>` + db.anecdotes.map((a) => `<div class="anec">${a}</div>`).join("");
    if (db.priceHistory) {
      const years = Object.keys(db.priceHistory);
      const last = db.priceHistory[years[years.length - 1]];
      const min = Math.min(...years.map((y) => db.priceHistory[y]));
      const max = Math.max(...years.map((y) => db.priceHistory[y]));
      const trend = max > min ? Math.round(100 * (last - min) / min) : 0;
      html += `<div class="price-box"><h3>Valeur estimée</h3><div class="now">${last.toLocaleString("fr-FR")} €</div><small>${trend >= 0 ? "📈 +" + trend + "% depuis le plus bas historique" : "📉 en baisse"}</small>
        <div class="chart">` + years.map((y) => {
        const h = 20 + 80 * (db.priceHistory[y] - min) / (max - min || 1);
        return `<div style="height:${h}%" title="${y} : ${db.priceHistory[y].toLocaleString("fr-FR")} €"><span>${y.slice(2)}</span></div>`;
      }).join("") + `</div></div>`;
    }
  }
  if (i.notes) html += `<h3>Mes notes</h3><div class="story you">${i.notes}</div>`;
  html += `<button class="mini-btn danger" onclick="deleteItem(${i.id})">🗑 Supprimer</button>`;
  $("detail-body").innerHTML = html;
  $("detail").classList.remove("hidden");
};

window.deleteItem = function (id) {
  if (!confirm("Supprimer ce spotting ?")) return;
  store.items = store.items.filter((x) => x.id !== id);
  save(); $("detail").classList.add("hidden"); renderAll();
};

window.showLightbox = function (src) { $("lightbox-img").src = src; $("lightbox").classList.remove("hidden"); };
$("lightbox-close").onclick = () => $("lightbox").classList.add("hidden");
$("detail-close").onclick = () => $("detail").classList.add("hidden");

/* ---------- Stats avec graphiques ---------- */
const charts = {};
const PALETTE = ["#ff7a59", "#4da3ff", "#3fd07f", "#e8b64c", "#b58cff", "#ff6b9d", "#4dd0d0", "#ffa94d"];

function filteredStatsItems() {
  const periode = $("st-periode").value, fm = $("st-marque").value, fc = $("st-cat").value;
  let list = [...store.items];
  if (periode !== "all") {
    const lim = Date.now() - Number(periode) * 864e5;
    list = list.filter((i) => i.date && new Date(i.date).getTime() >= lim);
  }
  if (fm) list = list.filter((i) => i.marque === fm);
  if (fc) list = list.filter((i) => i.categorie === fc);
  return list;
}

function makeChart(id, config) {
  if (charts[id]) charts[id].destroy();
  const ctx = $(id).getContext("2d");
  charts[id] = new Chart(ctx, config);
}

function renderStats() {
  const items = filteredStatsItems();
  const now = new Date();
  const fmt = (n) => n.toLocaleString("fr-FR");
  $("s-total").textContent = items.length;
  $("s-rare").textContent = items.filter((i) => i.categorie === "Rarissime").length;
  $("s-month").textContent = store.items.filter((i) => { const d = new Date(i.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
  const valeurs = items.map(priceOf).filter(Boolean);
  const totalValeur = valeurs.reduce((a, b) => a + b, 0);
  $("s-valeur").textContent = totalValeur >= 1e6 ? (totalValeur / 1e6).toFixed(2) + " M€" : totalValeur ? Math.round(totalValeur / 1000) + " k€" : "—";
  const lieux = {}; items.forEach((i) => { if (i.lieu) lieux[i.lieu] = (lieux[i.lieu] || 0) + 1; });
  const topLieu = Object.entries(lieux).sort((a, b) => b[1] - a[1])[0];
  $("s-top").textContent = topLieu ? topLieu[0] : "—";
  $("s-marques-n").textContent = new Set(items.map((i) => i.marque)).size;
  const maxP = Math.max(...items.map(itemPuissance), 0);
  $("s-puiss").textContent = maxP ? maxP + " ch" : "—";
  const plusChere = items.slice().sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0))[0];
  $("s-record").textContent = plusChere ? `${plusChere.marque} ${plusChere.modele}`.slice(0, 16) : "—";

  const count = (key) => { const m = {}; items.forEach((i) => { const v = i[key]; if (v) m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const topMarques = count("marque").slice(0, 6);
  const maxB = topMarques[0] ? topMarques[0][1] : 1;
  $("s-marques").innerHTML = topMarques.map(([k, v], idx) => `<div class="bar-row"><div class="lbl"><span>${k}</span><b>${v}</b></div><div class="bar"><i style="width:${100 * v / maxB}%;background:${PALETTE[idx % PALETTE.length]}"></i></div></div>`).join("") || "<small>Aucune donnée</small>";
  const topLieux = count("lieu").slice(0, 6);
  const maxL = topLieux[0] ? topLieux[0][1] : 1;
  $("s-lieux").innerHTML = topLieux.map(([k, v], idx) => `<div class="bar-row"><div class="lbl"><span>📍 ${k}</span><b>${v}</b></div><div class="bar g"><i style="width:${100 * v / maxL}%"></i></div></div>`).join("") || "<small>Aucune donnée</small>";

  const cats = count("categorie");
  makeChart("chart-cats", { type: "doughnut", data: { labels: cats.map((c) => c[0]), datasets: [{ data: cats.map((c) => c[1]), backgroundColor: PALETTE, borderWidth: 0 }] }, options: { plugins: { legend: { position: "bottom", labels: { color: "#7d8ba1", font: { size: 11 } } } } } });

  const months = [];
  for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString("fr-FR", { month: "short" }), n: 0 }); }
  store.items.forEach((i) => { const m = months.find((x) => x.key === (i.date || "").slice(0, 7)); if (m) m.n++; });
  makeChart("chart-activite", { type: "bar", data: { labels: months.map((m) => m.label), datasets: [{ data: months.map((m) => m.n), backgroundColor: "#ff7a59", borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#7d8ba1", font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: "#7d8ba1", stepSize: 1, precision: 0 }, grid: { color: "#1c2431" } } } } });

  // Valeur cumulée au fil du temps (dernier prix connu de chaque modèle, cumulée mois par mois)
  const vals = months.map((m) => store.items.filter((i) => (i.date || "").slice(0, 7) <= m.key).reduce((a, i) => a + (priceOf(i) || 0), 0));
  makeChart("chart-valeur", { type: "line", data: { labels: months.map((m) => m.label), datasets: [{ data: vals, borderColor: "#3fd07f", backgroundColor: "rgba(63,208,127,.15)", fill: true, tension: 0.35, pointRadius: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmt(c.parsed.y) + " €" } } }, scales: { x: { ticks: { color: "#7d8ba1", font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: "#7d8ba1", callback: (v) => v >= 1e6 ? (v / 1e6) + " M€" : (v / 1000) + "k" }, grid: { color: "#1c2431" } } } } });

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
  const cats = [...new Set([...CARS_DB.map((c) => c.catBase), "Rarissime", "Sportive", "Luxe", "Classique", "Quotidienne"])];
  const uniq = [...new Set(cats.filter(Boolean))];
  $("f-cat").innerHTML += uniq.map((c) => `<option>${c}</option>`).join("");
  const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort();
  $("f-marque").innerHTML += marques.map((m) => `<option>${m}</option>`).join("");
  const annees = [...new Set(CARS_DB.map((c) => c.annee).filter(Boolean))].sort((a, b) => b - a);
  $("f-annee").innerHTML += annees.map((a) => `<option>${a}</option>`).join("");
  $("st-marque").innerHTML += marques.map((m) => `<option>${m}</option>`).join("");
  const stCats = [...new Set([...uniq, ...store.items.map((i) => i.categorie)].filter(Boolean))];
  $("st-cat").innerHTML += stCats.map((c) => `<option>${c}</option>`).join("");
  $("date").value = new Date().toISOString().slice(0, 10);
})();
renderAll();
