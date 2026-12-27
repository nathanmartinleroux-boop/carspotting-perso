/* Paddock - tableau de bord tactile : chaque chiffre et chaque barre ouvre les spots qu'il compte. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const RARETES = ["Commune", "Peu courante", "Rare", "Très rare", "Légendaire"], TEINTES = ["#aab2c0", "#4c8dff", "#a488ff", "#ffb545", "#ff5a63"];
const rang = (i) => Math.max(0, RARETES.indexOf(rName(i)));
const nb = (n) => Math.round(n).toLocaleString("fr-FR");
const court = (n) => n >= 1e6 ? (n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " M" : n >= 1e4 ? Math.round(n / 1e3) + " k" : nb(n);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const jour = (k) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - k); return d; };
const PERIODES = [["7j", "7 jours"], ["30j", "30 jours"], ["12m", "12 mois"], ["tout", "Tout"]], MESURES = [["spots", "Spots"], ["xp", "XP"], ["valeur", "Valeur"]];
let periode = "30j", mesure = "spots", choix = null, gains = new Map();

const poids = (i) => mesure === "spots" ? 1 : mesure === "xp" ? gains.get(i.id) || 0 : priceOf(i) || 0;
const total = (l) => l.reduce((a, i) => a + poids(i), 0);
const unite = (v) => mesure === "spots" ? (v > 1 ? "spots" : "spot") : mesure === "xp" ? "XP" : "€";

/* Découpe la période en barres, chacune avec ses dates de début et de fin. */
function barres() {
  if (periode === "7j" || periode === "30j") {
    const n = periode === "7j" ? 7 : 30;
    return Array.from({ length: n }, (_, k) => { const d = jour(n - 1 - k); return { a: iso(d), b: iso(d), court: n === 7 ? d.toLocaleDateString("fr-FR", { weekday: "narrow" }) : d.getDate() % 5 === 0 ? String(d.getDate()) : "", long: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) }; });
  }
  const mois = (k) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - k, 1, 12); };
  const premier = store.items.map((i) => i.date).filter(Boolean).sort()[0], ecart = premier ? (new Date().getFullYear() - +premier.slice(0, 4)) * 12 + new Date().getMonth() - (+premier.slice(5, 7) - 1) + 1 : 1;
  if (periode === "tout" && ecart > 24) {
    const fin = new Date().getFullYear();
    return Array.from({ length: fin - +premier.slice(0, 4) + 1 }, (_, k) => { const y = +premier.slice(0, 4) + k; return { a: y + "-01-01", b: y + "-12-31", court: String(y).slice(2), long: String(y) }; });
  }
  const n = periode === "12m" ? 12 : Math.max(6, ecart);
  return Array.from({ length: n }, (_, k) => { const d = mois(n - 1 - k), p = iso(d).slice(0, 7); return { a: p + "-01", b: p + "-31", court: d.toLocaleDateString("fr-FR", { month: "narrow" }), long: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) }; });
}
const entre = (a, b) => store.items.filter((i) => i.date >= a && i.date <= b);

function liste(titre, spots) {
  const boite = el("section", "tdb-liste"), tete = el("div", "tdb-titre");
  tete.append(el("h3", "", titre), bouton("fermer", "✕", () => { choix = null; rendre(); }));
  boite.append(tete);
  if (!spots.length) boite.append(el("p", "help", "Aucun spot ici."));
  [...spots].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)).slice(0, 30).forEach((i) => {
    const b = bouton("carte-spot", "", () => openDetail(i.id));
    if (i.photo) { const im = el("img"); im.src = i.photo; im.alt = ""; im.loading = "lazy"; b.append(im); }
    const t = el("span"); t.append(el("b", "", `${i.marque} ${i.modele}`), el("small", "", [dateFr(i.date), i.lieu].filter(Boolean).join(", ")));
    const p = el("i"); p.style.background = TEINTES[rang(i)]; b.append(t, p); boite.append(b);
  });
  return boite;
}
/* Un bloc touchable qui ouvre sa liste juste en dessous. */
const ouvrir = (cle) => { choix = choix === cle ? null : cle; rendre(); };

function rendre() {
  const racine = $("tdb");
  if (!store.items.length) { const v = el("div", "tdb-vide"); v.append(el("h2", "", "Tes statistiques commencent au premier spot"), bouton("puce", "Prendre une photo", () => $("btn-spot").click())); return racine.replaceChildren(v); }
  const puces = (options, actif, agir) => { const r = el("div", "puces"); options.forEach(([v, nom]) => r.append(bouton(v === actif ? "on" : "", nom, () => agir(v)))); return r; };
  const b = barres(), series = b.map((x) => entre(x.a, x.b)), courant = periode === "tout" ? store.items : series.flat(), somme = total(courant);

  const tete = el("div", "tdb-tete"), gros = el("p", "tdb-gros"), comp = el("p", "tdb-comp");
  gros.append(el("strong", "", court(somme)), el("span", "", unite(somme)));
  if (periode !== "tout") {
    const debut = new Date(b[0].a + "T12:00"), duree = Math.round((jour(0) - debut) / 864e5) + 1, a = new Date(debut); a.setDate(a.getDate() - duree); const z = new Date(debut); z.setDate(z.getDate() - 1);
    const avant = total(entre(iso(a), iso(z))), d = somme - avant;
    comp.textContent = !avant && !somme ? "Rien sur la période" : !d ? "Autant que la période précédente" : `${d > 0 ? "+" : "−"}${court(Math.abs(d))} par rapport à la période précédente`;
    comp.classList.toggle("monte", d > 0);
  } else comp.textContent = "Depuis ton premier spot";
  tete.append(gros, comp);

  const max = Math.max(1, ...series.map(total)), graphe = el("div", "tdb-barres" + (b.length > 14 ? " fines" : ""));
  b.forEach((x, k) => {
    const v = total(series[k]), c = bouton(choix === "barre:" + x.a ? "on" : "", "", () => ouvrir("barre:" + x.a)), h = el("i"), et = el("small", "", x.court);
    c.setAttribute("aria-label", `${x.long} : ${nb(v)} ${unite(v)}`); h.style.height = v ? Math.max(6, 100 * v / max) + "%" : "3px"; if (!v) h.className = "nul";
    c.append(h, et); graphe.append(c);
  });
  const chiffres = el("div", "tdb-chiffres"), notes = courant.map((i) => noteOf(i)).filter(Boolean), jours = new Set(courant.map((i) => i.date).filter(Boolean));
  const chevaux = courant.map(powOf).filter(Boolean), moyenne = (l) => l.reduce((a, x) => a + x, 0) / l.length;
  [[new Set(courant.map((i) => i.marque + "|" + i.modele)).size, "modèles différents"], [new Set(courant.map((i) => i.marque)).size, "marques"],
   [notes.length ? moyenne(notes).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "/10" : "0", "rareté moyenne"], [chevaux.length ? nb(moyenne(chevaux)) + " ch" : "0", "puissance moyenne"],
   [jours.size, "jours de spot"], [court(courant.reduce((a, i) => a + (priceOf(i) || 0), 0)) + " €", "valeur cumulée"]]
    .forEach(([v, t]) => { const c = el("div"); c.append(el("strong", "", String(v)), el("span", "", t)); chiffres.append(c); });
  const blocs = [puces(PERIODES, periode, (v) => { periode = v; choix = null; rendre(); }), tete, puces(MESURES, mesure, (v) => { mesure = v; rendre(); }), graphe];
  const detail = (cle, titre, spots) => { if (choix === cle) blocs.push(liste(titre, spots)); };
  b.forEach((x, k) => detail("barre:" + x.a, x.long, series[k]));
  blocs.push(chiffres);

  const bloc = (titre) => { const s = el("section", "tdb-bloc"); s.append(el("h3", "", titre)); blocs.push(s); return s; };
  const rarete = bloc("Rareté sur la période"), n = RARETES.map((_, k) => courant.filter((i) => rang(i) === k).length), mx = Math.max(1, ...n);
  RARETES.map((_, k) => 4 - k).forEach((k) => {
    const l = bouton("tdb-ligne" + (n[k] ? "" : " zero"), "", () => ouvrir("rarete:" + k)), j = el("i"); j.style.width = 100 * n[k] / mx + "%"; j.style.background = TEINTES[k];
    l.append(el("span", "", RARETES[k]), el("b", "", String(n[k])), j); rarete.append(l);
    if (choix === "rarete:" + k) rarete.append(liste(RARETES[k], courant.filter((i) => rang(i) === k)));
  });

  const marques = bloc("Marques les plus vues"), compte = new Map(); courant.forEach((i) => compte.set(i.marque, (compte.get(i.marque) || 0) + 1));
  const top = [...compte].sort((a, c) => c[1] - a[1]).slice(0, 6), tuiles = el("div", "tdb-tuiles");
  top.forEach(([m, v]) => { const t = bouton(choix === "marque:" + m ? "on" : "", "", () => ouvrir("marque:" + m)); t.append(el("strong", "", String(v)), el("span", "", m)); tuiles.append(t); });
  marques.append(top.length ? tuiles : el("p", "help", "Rien sur la période."));
  top.forEach(([m]) => { if (choix === "marque:" + m) marques.append(liste(m, courant.filter((i) => i.marque === m))); });

  /* 12 semaines, une case par jour. */
  const cal = bloc("Régularité, 12 semaines"), grille = el("div", "tdb-cal"), decalage = (new Date().getDay() + 6) % 7, parJour = new Map();
  store.items.forEach((i) => parJour.set(i.date, (parJour.get(i.date) || 0) + 1));
  for (let k = 77 + decalage; k >= 0; k--) {
    const d = jour(k), c = iso(d), v = parJour.get(c) || 0, t = bouton("n" + Math.min(3, v) + (choix === "jour:" + c ? " on" : ""), "", () => ouvrir("jour:" + c));
    t.setAttribute("aria-label", `${d.toLocaleDateString("fr-FR")} : ${v} spot(s)`); grille.append(t);
  }
  cal.append(grille);
  if (choix?.startsWith("jour:")) cal.append(liste(dateFr(choix.slice(5)), entre(choix.slice(5), choix.slice(5))));

  /* Répartitions : chaque ligne ouvre les voitures qu'elle compte. */
  const repartir = (titre, cle, nom, ordre, max = 6) => {
    const groupes = new Map(); courant.forEach((i) => { const k = nom(i); if (k) (groupes.get(k) || groupes.set(k, []).get(k)).push(i); });
    if (!groupes.size) return;
    const s = bloc(titre), rangs = ordre ? ordre.filter((k) => groupes.has(k)).map((k) => [k, groupes.get(k)]) : [...groupes].sort((a, c) => c[1].length - a[1].length).slice(0, max);
    const plus = Math.max(...rangs.map(([, l]) => l.length));
    rangs.forEach(([k, l]) => {
      const c = cle + ":" + k, b = bouton("tdb-ligne", "", () => ouvrir(c)), j = el("i"); j.style.width = 100 * l.length / plus + "%";
      b.append(el("span", "", k), el("b", "", `${l.length} (${Math.round(100 * l.length / courant.length)} %)`), j); s.append(b);
      if (choix === c) s.append(liste(k, l));
    });
  };
  repartir("Décennies", "decennie", (i) => Number(yearOf(i)) ? "Années " + Math.floor(yearOf(i) / 10) * 10 : "", [...new Set(courant.map((i) => Number(yearOf(i))).filter(Boolean).sort((a, c) => a - c).map((y) => "Années " + Math.floor(y / 10) * 10))]);
  repartir("Pays d'origine", "pays", paysDe);
  repartir("Types", "type", (i) => typeDe(i.marque, i.modele, fiche(i) || i.db || {}));
  repartir("Moment de la journée", "heure", (i) => !i.heure ? "" : i.heure < "06:00" ? "Nuit" : i.heure < "12:00" ? "Matin" : i.heure < "18:00" ? "Après-midi" : "Soir", ["Matin", "Après-midi", "Soir", "Nuit"]);
  repartir("Lieux favoris", "lieu", (i) => String(i.lieu || "").split(",").pop().trim());

  const records = bloc("Tes records"), meilleur = (f) => [...store.items].sort((a, c) => f(c) - f(a))[0];
  [["La plus chère", meilleur((i) => priceOf(i) || 0), (i) => priceOf(i) ? nb(priceOf(i)) + " €" : null],
   ["La plus puissante", meilleur(powOf), (i) => powOf(i) ? powOf(i) + " ch" : null],
   ["La plus rare", meilleur((i) => rang(i) * 100 + (noteOf(i) || 0)), (i) => rName(i)],
   ["La plus ancienne", [...store.items].filter((i) => Number(yearOf(i))).sort((a, c) => yearOf(a) - yearOf(c))[0], (i) => String(yearOf(i))]]
    .forEach(([nom, i, valeur]) => {
      if (!i || !valeur(i)) return;
      const r = bouton("tdb-record", "", () => openDetail(i.id));
      if (i.photo) { const im = el("img"); im.src = i.photo; im.alt = ""; r.append(im); }
      const t = el("span"); t.append(el("small", "", nom), el("b", "", `${i.marque} ${i.modele}`), el("em", "", valeur(i))); r.append(t); records.append(r);
    });
  const y = scrollY; racine.replaceChildren(...blocs); scrollTo({ top: y, behavior: "instant" });
}
window.renderStats = async () => {
  try { gains = await window.SGGains(); } catch (e) { gains = new Map(); }
  rendre();
};
})();
