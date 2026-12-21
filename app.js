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
    if (match.annee) $("date").value = $("date").value || new Date().toISOString().slice(0, 10);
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
  if (db) item.db = { moteur: db.moteur, puissance: db.puissance, annee: db.annee, pays: db.pays, history: db.history, anecdotes: db.anecdotes, priceHistory: db.priceHistory, prod: db.prod };
  store.items.unshift(item);
  save();
  e.target.reset();
  $("preview").removeAttribute("src");
  $("preview-zone").classList.add("hidden");
  $("ai-result").classList.add("hidden");
  aiSuggestion = null;
  renderAll();
  switchTab("liste");
});

/* ---------- Collection ---------- */
function priceOf(item) {
  if (!item.db || !item.db.priceHistory) return null;
  const years = Object.keys(item.db.priceHistory);
  return item.db.priceHistory[years[years.length - 1]];
}

function renderGrid() {
  const q = ($("search").value || "").toLowerCase();
  let list = store.items.filter((i) => !q || [i.marque, i.modele, i.lieu, i.immat].join(" ").toLowerCase().includes(q));
  const fc = $("f-cat").value, fm = $("f-marque").value;
  if (fc) list = list.filter((i) => i.categorie === fc);
  if (fm) list = list.filter((i) => i.marque === fm);
  $("count").textContent = store.items.length;
  $("empty").style.display = list.length ? "none" : "block";
  $("grid").innerHTML = list.map((i) => `
    <div class="car-card" onclick="openDetail(${i.id})">
      ${i.photo ? `<img src="${i.photo}" alt="">` : `<div class="no-photo">🚗</div>`}
      <div class="card-body">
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
  let html = i.photo ? `<img class="detail-photo" src="${i.photo}" onclick="showLightbox(this.src)">` : "";
  html += `<h2>${i.marque} ${i.modele}</h2>`;
  if (i.aiConfidence) html += `<p class="ai-badge">🤖 Reconnaissance IA : ${i.aiConfidence}%</p>`;
  if (db) {
    html += `<div class="specs">
      <div><span>Pays</span><b>${db.pays}</b></div>
      <div><span>Année</span><b>${db.annee}</b></div>
      <div><span>Moteur</span><b>${db.moteur}</b></div>
      <div><span>Puissance</span><b>${db.puissance} ch</b></div>
      <div><span>Production</span><b>${db.prod || "—"}</b></div>
    </div>`;
    if (db.history) html += `<h3>Histoire</h3><p>${db.history}</p>`;
    if (db.anecdotes) html += `<h3>Anecdotes</h3><ul>${db.anecdotes.map((a) => `<li>${a}</li>`).join("")}</ul>`;
    if (db.priceHistory) {
      const years = Object.keys(db.priceHistory);
      const min = Math.min(...years.map((y) => db.priceHistory[y]));
      const max = Math.max(...years.map((y) => db.priceHistory[y]));
      html += `<h3>Évolution du prix</h3><div class="chart">` + years.map((y) => {
        const h = 20 + 80 * (db.priceHistory[y] - min) / (max - min || 1);
        return `<div class="bar" style="height:${h}%" title="${y} : ${db.priceHistory[y].toLocaleString("fr-FR")} €"><span>${y.slice(2)}</span></div>`;
      }).join("") + `</div>`;
    }
  }
  html += `<p><b>Repéré :</b> ${i.date || "—"} ${i.lieu ? "à " + i.lieu : ""}</p>`;
  if (i.notes) html += `<p><b>Mes notes :</b> ${i.notes}</p>`;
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

/* ---------- Stats ---------- */
function renderStats() {
  const items = store.items;
  const now = new Date();
  $("s-total").textContent = items.length;
  $("s-rare").textContent = items.filter((i) => i.categorie === "Rarissime").length;
  $("s-month").textContent = items.filter((i) => { const d = new Date(i.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
  const lieux = {};
  items.forEach((i) => { if (i.lieu) lieux[i.lieu] = (lieux[i.lieu] || 0) + 1; });
  const topLieu = Object.entries(lieux).sort((a, b) => b[1] - a[1])[0];
  $("s-top").textContent = topLieu ? topLieu[0] : "—";
  const count = (key) => { const m = {}; items.forEach((i) => { const v = i[key]; if (v) m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5); };
  const barList = (arr) => { const max = arr[0] ? arr[0][1] : 1; return arr.map(([k, v]) => `<div class="bar-row"><span>${k}</span><div class="bar-fill" style="width:${100 * v / max}%"></div><b>${v}</b></div>`).join("") || "<small>Aucune donnée</small>"; };
  $("s-marques").innerHTML = barList(count("marque"));
  $("s-cats").innerHTML = barList(count("categorie"));
  const months = [];
  for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString("fr-FR", { month: "short" }), n: 0 }); }
  items.forEach((i) => { const m = months.find((x) => x.key === (i.date || "").slice(0, 7)); if (m) m.n++; });
  const maxM = Math.max(...months.map((m) => m.n), 1);
  $("s-activity").innerHTML = `<div class="chart wide">` + months.map((m) => `<div class="bar" style="height:${8 + 88 * m.n / maxM}%" title="${m.label} : ${m.n}"><span>${m.label}</span></div>`).join("") + `</div>`;
}

/* ---------- Navigation / init ---------- */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === name));
  if (name === "stats") renderStats();
  if (name === "liste") renderGrid();
}
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
["search", "f-cat", "f-marque"].forEach((id) => $(id).addEventListener("input", renderGrid));

function renderAll() { renderGrid(); }

initDatalists();
(function initFilters() {
  const cats = [...new Set(CARS_DB.map((c) => c.catBase))];
  $("f-cat").innerHTML += cats.map((c) => `<option>${c}</option>`).join("");
  const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort();
  $("f-marque").innerHTML += marques.map((m) => `<option>${m}</option>`).join("");
  $("date").value = new Date().toISOString().slice(0, 10);
})();
renderAll();
