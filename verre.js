/* SpotGarage - menus de filtres en verre et harmonisation des informations des spots. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
/* ---------- Menus ---------- */
const TONS = { "Légendaire": "#ff453a", "Très rare": "#ff9f0a", "Rare": "#bf5af2", "Peu courante": "#0a84ff", "Commune": "#8e8e93" };
function ouvrir(sel) {
  const voile = el("div", "menu-voile"), menu = el("div", "menu verre"); menu.setAttribute("role", "listbox");
  const titre = sel.closest(".field, .choix")?.parentElement?.querySelector("label")?.textContent || sel.getAttribute("aria-label") || "Choisir";
  const liste = el("div", "menu-liste"), fermer = () => { voile.remove(); sel.focus(); };
  menu.append(el("h3", "", sel.dataset.titre || titre), liste);
  if (sel.options.length > 12) {
    const q = el("input"); q.type = "search"; q.placeholder = "Chercher"; q.setAttribute("aria-label", "Chercher");
    q.oninput = () => liste.querySelectorAll("button").forEach((b) => (b.hidden = !norm(b.textContent).includes(norm(q.value))));
    liste.before(q);
  }
  [...sel.options].forEach((o) => {
    const b = el("button"); b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", o.selected);
    if (SILHOUETTES[o.value]) b.insertAdjacentHTML("afterbegin", SILHOUETTES[o.value]);
    else if (TONS[o.textContent]) { const p = el("i", "ton"); p.style.background = TONS[o.textContent]; b.append(p); }
    else if (CAR_BRANDS.includes(o.value)) { const im = el("img"); im.alt = ""; im.loading = "lazy"; setLogo(im, o.value); b.append(im); }
    b.append(el("span", "", o.textContent));
    b.onclick = () => { sel.value = o.value; ["input", "change"].forEach((t) => sel.dispatchEvent(new Event(t, { bubbles: true }))); fermer(); };
    liste.append(b);
  });
  voile.onclick = (e) => { if (e.target === voile) fermer(); };
  voile.onkeydown = (e) => { if (e.key === "Escape") fermer(); };
  voile.append(menu); document.body.append(voile);
  liste.querySelector('[aria-selected="true"]')?.focus();
}
/* Le select reste affiché (sa valeur est toujours juste) ; le toucher ouvre notre menu. */
document.querySelectorAll("select:not(.hidden)").forEach((sel) => {
  const boite = el("span", "choix"); sel.before(boite); boite.append(sel);
  boite.onclick = () => ouvrir(sel);
  sel.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(sel); } };
});

/* ---------- Spots sans fiche : année, puissance, valeur et rareté complétées une fois ---------- */
let occupe = false;
async function completer() {
  const key = GEM_KEY(); if (occupe || !key) return;
  const manque = store.items.filter((i) => !i.complete && !findCar(i.marque, i.modele) && (!yearOf(i) || !powOf(i) || !priceOf(i))).slice(0, 20);
  if (!manque.length) return;
  occupe = true;
  try {
    const r = await askGemini([{ text: 'Pour chaque voiture, donne des estimations. Réponds uniquement par un tableau JSON, dans le même ordre : [{"year":année de lancement,"power":puissance en ch,"price_eur":valeur actuelle en euros,"production":nombre total d\'exemplaires ou 0 si grande série ou inconnu}]. Voitures : ' + JSON.stringify(manque.map((i) => i.marque + " " + i.modele)) }], key, GEM_TEXT, true);
    if (!Array.isArray(r) || r.length !== manque.length) return;
    manque.forEach((i, n) => {
      const x = r[n] || {}, annee = +x.year || Number(yearOf(i)) || null, puissance = +x.power || powOf(i) || null, prix = +x.price_eur || null, prod = +x.production ? x.production + " ex." : "";
      i.db = { ...i.db, annee, puissance, prod }; i.prixEstime = prix; i.complete = true;
      const note = noteRarete({ annee, puissance, prod, prixCourant: prix || priceOf(i) }); i.note = note.note; i.rarete = note.titre;
    });
    save(); renderGrid(); setTimeout(completer, 1000);
  } catch (e) {} finally { occupe = false; }
}
setTimeout(completer, 2500);
new MutationObserver(() => setTimeout(completer, 500)).observe($("grid"), { childList: true });
})();
