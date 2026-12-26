/* SpotGarage - statistiques et graphiques */
function SG_STATS() {
  const count = (arr, key) => Object.entries(arr.reduce((m, i) => { const v = typeof key === "function" ? key(i) : i[key]; if (v) m[v] = (m[v] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const vide = '<p class="help">Aucune donnée.</p>';
  const rang = (arr) => arr.length ? '<ol class="rang">' + arr.map(([k, v]) => `<li><span>${esc(k)}</span><b>${v}</b><i style="--w:${100 * v / arr[0][1]}%"></i></li>`).join("") + "</ol>" : vide;
  /* Du plus rare (blanc) au plus courant (gris). */
  const ECHELLE = ["Légendaire", "Très rare", "Rare", "Peu courante", "Commune"], TON = ["#e5484d", "#e8a23a", "#8e6cef", "#3b82f6", "#64748b"];
  const rarete = (items) => {
    if (!items.length) return vide;
    const n = ECHELLE.map((nom) => items.filter((i) => rName(i) === nom).length);
    return '<div class="ruban">' + n.map((v, k) => v ? `<i style="flex:${v};background:${TON[k]}"></i>` : "").join("") + "</div><ul class='echelle'>" +
      ECHELLE.map((nom, k) => `<li class="${n[k] ? "" : "zero"}"><i style="background:${TON[k]}"></i><span>${nom}</span><b>${n[k]}</b><em>${Math.round(100 * n[k] / items.length)} %</em></li>`).join("") + "</ul>";
  };
  const activite = (months) => {
    const mx = Math.max(1, ...months.map((m) => m.n));
    return '<div class="colonnes">' + months.map((m, k) => `<div class="${k === 11 ? "actuel" : ""}" title="${m.label} : ${m.n}"><b>${m.n || ""}</b><i style="height:${m.n ? Math.max(6, 100 * m.n / mx) : 0}%"></i><span>${m.label.charAt(0).toUpperCase()}</span></div>`).join("") + "</div>";
  };
  const valeur = (months) => {
    const fin = months[11].v; if (!fin) return vide;
    const mx = Math.max(...months.map((m) => m.v)), pt = months.map((m, k) => [k * 300 / 11, 92 - 84 * m.v / mx]);
    const d = "M" + pt.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
    return `<p class="gros">${euro(fin)} €</p><svg viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="voile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2dd4bf" stop-opacity=".35"/><stop offset="1" stop-color="#2dd4bf" stop-opacity="0"/></linearGradient></defs><path d="${d} L300 96 L0 96 Z" fill="url(#voile)"/><path class="trait" d="${d}" pathLength="1" fill="none" stroke="#2dd4bf" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="axe"><span>${months[0].label}</span><span>${months[11].label}</span></div>`;
  };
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
    const tr = items.slice().sort((a, b) => (findCar(b.marque, b.modele)?.note || b.note || 0) - (findCar(a.marque, a.modele)?.note || a.note || 0))[0]; $("s-rarest").textContent = tr ? tr.marque + " " + tr.modele : "—";
    $("s-marques").innerHTML = rang(count(items, "marque").slice(0, 6)); $("s-lieux").innerHTML = rang(count(items, "lieu").slice(0, 6));
    $("chart-cats").innerHTML = rarete(items);
    const months = []; for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), label: d.toLocaleDateString("fr-FR", { month: "short" }), n: 0, v: 0 }); }
    store.items.forEach((i) => { const m = months.find((x) => x.key === String(i.date || "").slice(0, 7)); if (m) m.n++; });
    months.forEach((m, idx) => { m.v = store.items.filter((i) => String(i.date || "").slice(0, 7) <= m.key).reduce((a, i) => a + (priceOf(i) || 0), 0); });
    $("chart-activite").innerHTML = activite(months); $("chart-valeur").innerHTML = valeur(months);
  };
  ["st-periode", "st-marque", "st-cat"].forEach((id) => $(id).addEventListener("change", renderStats));
}
SG_STATS();
