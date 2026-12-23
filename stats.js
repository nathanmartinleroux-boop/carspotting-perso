/* SpotGarage - statistiques et graphiques */
function SG_STATS() {
  const P = ["#c2a36b", "#eee9df", "#8f7a50", "#a39d92", "#e3cd9c", "#6d665a", "#d9695f", "#57503f"];
  const charts = {};
  const TXT = getComputedStyle(document.documentElement).getPropertyValue("--text").trim() || "#1d1d1f";
  const count = (arr, key) => Object.entries(arr.reduce((m, i) => { const v = typeof key === "function" ? key(i) : i[key]; if (v) m[v] = (m[v] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const bars = (arr, cls) => { const mx = arr[0] ? arr[0][1] : 1; return arr.length ? arr.map(([k, v], i) => `<div class="bar-row"><div class="lbl"><span>${esc(k)}</span><b>${v}</b></div><div class="bar ${cls || ""}"><i style="width:${100 * v / mx}%;${cls ? "" : `background:${P[i % P.length]}`}"></i></div></div>`).join("") : `<small class="help">Aucune donnée.</small>`; };
  const chart = (id, cfg) => {
    const cv = $(id); if (!cv) return;
    if (typeof Chart === "undefined") { if (!cv.dataset.off) { cv.dataset.off = "1"; cv.outerHTML = `<p class="help" id="${id}">Graphique indisponible : connecte-toi une fois.</p>`; } return; }
    if (charts[id]) charts[id].destroy(); charts[id] = new Chart(cv.getContext("2d"), cfg);
  };
  const tick = { ticks: { color: TXT, font: { size: 12 } } }, grid = { color: "rgba(128,128,128,.25)" }, noLeg = { legend: { display: false } };
  window.renderStats = function () {
    const per = $("st-periode").value, fm = $("st-marque").value, fc = $("st-cat").value, now = new Date();
    let items = store.items.slice();
    if (per !== "all") { const lim = Date.now() - Number(per) * 864e5; items = items.filter((i) => i.date && new Date(i.date).getTime() >= lim); }
    if (fm) items = items.filter((i) => i.marque === fm);
    if (fc) items = items.filter((i) => rName(i) === fc);
    const val = items.map(priceOf).filter(Boolean).reduce((a, b) => a + b, 0), top = (arr) => arr.slice().sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0))[0];
    $("s-total").textContent = items.length;
    $("s-rare").textContent = items.filter((i) => rRank(i) <= 1).length;
    $("s-month").textContent = store.items.filter((i) => { const d = new Date(i.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
    $("s-valeur").textContent = val >= 1e6 ? (val / 1e6).toFixed(2) + " M€" : val ? Math.round(val / 1000) + " k€" : "—";
    const tl = count(items, "lieu")[0]; $("s-top").textContent = tl ? tl[0] : "—";
    $("s-marques-n").textContent = new Set(items.map((i) => i.marque)).size;
    const mp = Math.max(...items.map(powOf), 0); $("s-puiss").textContent = mp ? mp + " ch" : "—";
    const tc = top(items); $("s-record").textContent = tc ? (tc.marque + " " + tc.modele) : "—";
    $("s-marques").innerHTML = bars(count(items, "marque").slice(0, 6)); $("s-lieux").innerHTML = bars(count(items, "lieu").slice(0, 6), "g");
    const rc = count(items, rName);
    chart("chart-cats", { type: "doughnut", data: { labels: rc.map((c) => c[0]), datasets: [{ data: rc.map((c) => c[1]), backgroundColor: P, borderWidth: 0 }] }, options: { plugins: { legend: { position: "bottom", labels: { color: TXT, font: { size: 13 } } } } } });
    const months = []; for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), label: d.toLocaleDateString("fr-FR", { month: "short" }), n: 0, v: 0 }); }
    store.items.forEach((i) => { const m = months.find((x) => x.key === String(i.date || "").slice(0, 7)); if (m) m.n++; });
    months.forEach((m, idx) => { m.v = store.items.filter((i) => String(i.date || "").slice(0, 7) <= m.key).reduce((a, i) => a + (priceOf(i) || 0), 0); });
    chart("chart-activite", { type: "bar", data: { labels: months.map((m) => m.label), datasets: [{ data: months.map((m) => m.n), backgroundColor: "#c2a36b", borderRadius: 6 }] }, options: { plugins: noLeg, scales: { x: { ...tick, grid: { display: false } }, y: { ...tick, grid, ticks: { ...tick.ticks, stepSize: 1, precision: 0 } } } } });
    chart("chart-valeur", { type: "line", data: { labels: months.map((m) => m.label), datasets: [{ data: months.map((m) => m.v), borderColor: "#c2a36b", backgroundColor: "rgba(194,163,107,.15)", fill: true, tension: 0.35, pointRadius: 2 }] }, options: { plugins: { ...noLeg, tooltip: { callbacks: { label: (c) => euro(c.parsed.y) + " €" } } }, scales: { x: { ...tick, grid: { display: false } }, y: { ...tick, grid, ticks: { color: TXT, callback: (v) => v >= 1e6 ? v / 1e6 + " M€" : v / 1000 + "k" } } } } });
    const mb = count(items, "marque").slice(0, 8);
    chart("chart-marques", { type: "bar", data: { labels: mb.map((m) => m[0]), datasets: [{ data: mb.map((m) => m[1]), backgroundColor: mb.map((_, i) => P[i % P.length]), borderRadius: 6 }] }, options: { indexAxis: "y", plugins: noLeg, scales: { x: { ...tick, grid, ticks: { ...tick.ticks, stepSize: 1, precision: 0 } }, y: { ticks: { color: TXT, font: { size: 13 } }, grid: { display: false } } } } });
  };
  ["st-periode", "st-marque", "st-cat"].forEach((id) => $(id).addEventListener("change", renderStats));
}
SG_STATS();
