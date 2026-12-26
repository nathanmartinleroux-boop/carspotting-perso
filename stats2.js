/* SpotGarage - tableau de bord : podium, types et marques en tuiles. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const panneau = $("stats"), podium = el("div", "podium"), types = el("div", "viz"), grilleT = el("div", "tuiles");
panneau.querySelector(".section-head").after(podium);
types.append(el("h3", "", "Types de véhicules"), grilleT); panneau.querySelector(".stat-cards").after(types);
["s-valeur", "s-record", "s-rarest"].forEach((id) => $(id).closest(".card").hidden = true);
const bascule = el("button", "puce", "Filtres"), filtres = panneau.querySelector(".filters"); bascule.type = "button";
bascule.onclick = () => bascule.setAttribute("aria-expanded", !filtres.classList.toggle("repli")); filtres.classList.add("repli"); filtres.before(bascule);
const note = (i) => findCar(i.marque, i.modele)?.note || i.note || 0, prix = (i) => priceOf(i) || 0;
/* Recadre la photo autour de la voiture (repérée une fois par Gemini), sans jamais la couper. */
const CADRES = "spotgarage_cadres";
const cadres = () => { try { return JSON.parse(localStorage.getItem(CADRES)) || {}; } catch (e) { return {}; } };
async function cadrer(im, i) {
  try {
    const cle = i.id + ":" + i.photo.length;
    let b = cadres()[cle];
    if (!b) { if (!window.repererVoiture) return; b = await window.repererVoiture(i.photo); localStorage.setItem(CADRES, JSON.stringify({ ...cadres(), [cle]: b })); }
    const src = new Image(); src.src = i.photo; await src.decode();
    const W = src.naturalWidth, H = src.naturalHeight;
    const x0 = Math.max(0, (b[1] / 1000 - .03) * W), x1 = Math.min(W, (b[3] / 1000 + .03) * W), y0 = Math.max(0, (b[0] / 1000 - .03) * H), y1 = Math.min(H, (b[2] / 1000 + .03) * H);
    let l = x1 - x0, h = y1 - y0;
    if (l / h > 16 / 9) h = Math.min(H, l * 9 / 16); else l = Math.min(W, h * 16 / 9);
    const x = Math.max(0, Math.min(W - l, (x0 + x1 - l) / 2)), y = Math.max(0, Math.min(H - h, (y0 + y1 - h) / 2));
    const c = document.createElement("canvas"); c.width = Math.min(1000, Math.round(l)); c.height = Math.round(c.width * h / l);
    c.getContext("2d").drawImage(src, x, y, l, h, 0, 0, c.width, c.height);
    im.src = c.toDataURL("image/jpeg", .88);
  } catch (e) {}
}
const vedette = (titre, i, detail) => {
  const b = el("button", "vedette"); b.type = "button"; b.onclick = () => openDetail(i.id);
  if (i.photo) { const im = el("img"); im.src = i.photo; im.alt = ""; b.append(im); if (i.photo.startsWith("data:")) cadrer(im, i); } else { const s = el("span", "fond"); s.innerHTML = silhouetteDe(i); b.append(s); }
  const t = el("span"); t.append(el("em", "", titre), el("strong", "", titreCourt(i)), el("small", "", detail)); b.append(t); return b;
};
const base = window.renderStats;
window.renderStats = function () {
  base();
  const per = $("st-periode").value, fm = $("st-marque").value, fc = $("st-cat").value, lim = Date.now() - Number(per) * 864e5;
  const l = store.items.filter((i) => (per === "all" || new Date(i.date).getTime() >= lim) && (!fm || i.marque === fm) && (!fc || rName(i) === fc));
  podium.replaceChildren();
  const total = l.reduce((s, i) => s + prix(i), 0), v = el("div", "verre total");
  v.append(el("em", "", "Valeur cumulée de tes spots"), el("strong", "", total ? "≈ " + euro(total) + " €" : "—"), el("small", "", l.length ? `moyenne ≈ ${euro(Math.round(total / l.length))} € sur ${l.length} spot${l.length > 1 ? "s" : ""}` : "Aucun spot"));
  podium.append(v);
  if (l.length) {
    const rare = l.slice().sort((a, b) => note(b) - note(a) || prix(b) - prix(a))[0], cher = l.slice().sort((a, b) => prix(b) - prix(a))[0];
    const double = rare === cher && prix(cher);
    podium.append(vedette(double ? "La plus rare et la plus chère" : "La plus rare", rare, double ? rLabel(rare) + ", ≈ " + euro(prix(cher)) + " €" : rLabel(rare)));
    if (prix(cher) && !double) podium.append(vedette("La plus chère", cher, "≈ " + euro(prix(cher)) + " €"));
  }
  const n = {}; l.forEach((i) => { const t = typeDe(i.marque, i.modele, findCar(i.marque, i.modele) || i.db || {}); n[t] = (n[t] || 0) + 1; });
  grilleT.replaceChildren(...Object.entries(n).sort((a, b) => b[1] - a[1]).map(([t, k]) => { const d = el("div", "tuile"); d.innerHTML = SILHOUETTES[t]; d.append(el("b", "", k), el("span", "", t)); return d; }));
  const m = {}; l.forEach((i) => (m[i.marque] = (m[i.marque] || 0) + 1));
  const g = el("div", "tuiles");
  g.append(...Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([mq, k]) => { const d = el("div", "tuile marque"), im = el("img"); im.alt = ""; setLogo(im, mq); d.append(im, el("b", "", k), el("span", "", mq)); return d; }));
  $("s-marques").replaceChildren(g);
};
["st-periode", "st-marque", "st-cat"].forEach((id) => $(id).addEventListener("change", () => window.renderStats()));
if (panneau.classList.contains("active")) window.renderStats();
})();
/* Collection allégée : la recherche et un bouton « Options » ; le reste est replié. */
(() => {
const liste = $("liste"), rang = document.createElement("div"), options = document.createElement("div"), bouton = document.createElement("button"), plus = document.createElement("button");
rang.className = "barre-collection"; options.className = "options"; options.hidden = true;
bouton.type = plus.type = "button"; bouton.className = plus.className = "puce"; bouton.textContent = "Options"; bouton.setAttribute("aria-expanded", "false");
plus.textContent = "+ Nouvelle vitrine"; plus.onclick = () => liste.querySelector(".vitrines").lastElementChild.click();
$("search").before(rang); rang.append($("search"), bouton); $("search").placeholder = "Rechercher";
rang.after(options); options.append(liste.querySelector(".outils"), liste.querySelector(".filters"), plus);
bouton.onclick = () => { options.hidden = !options.hidden; bouton.setAttribute("aria-expanded", !options.hidden); };
})();
