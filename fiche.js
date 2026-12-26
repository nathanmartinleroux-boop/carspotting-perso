/* SpotGarage - fiche enrichie à la demande (histoire, anecdotes, cote depuis la sortie), gardée sur l'appareil. */
const FICHE_KEY = "spotgarage_fiche_v2";
const ficheCache = () => { try { return JSON.parse(localStorage.getItem(FICHE_KEY)) || {}; } catch (e) { return {}; } };
const SPECS = [["moteur", "Moteur"], ["puissance", "Puissance"], ["couple", "Couple"], ["zero100", "0-100 km/h"], ["vmax", "Vitesse maxi"], ["poids", "Poids"], ["transmission", "Transmission"], ["boite", "Boîte"], ["conso", "Consommation"], ["carrosserie", "Carrosserie"], ["annees", "Production (années)"], ["production", "Exemplaires"]];
const FORMAT = '{"nom":"recopié à l\'identique","specs":{"moteur":"","puissance":"ch","couple":"Nm","zero100":"s","vmax":"km/h","poids":"kg","transmission":"","boite":"","conso":"","carrosserie":"","annees":"début-fin"},"production":0,"presentation":"lieu et date de la première présentation","histoire":"3 phrases","rarete":"2 phrases : survivantes, versions recherchées","entretien":"points faibles connus et conseils, 2 phrases","anecdotes":["4 anecdotes précises et surprenantes : course, cinéma, célébrités, conception, records, échecs"],"prix":[{"annee":0,"eur":0}]}';
const CONSIGNE = "En français. prix : 5 à 7 points, le premier = prix neuf en France l'année de sortie converti en euros, puis la cote moyenne d'occasion tous les 5 à 10 ans jusqu'à 2026. production = total d'exemplaires, 0 si inconnu. N'invente rien : laisse vide ce dont tu n'es pas sûr.";
const nomFiche = (c) => c.marque + " " + c.modele + (c.annee ? " (" + c.annee + ")" : "");
function majPrixCarte(c) {
  document.querySelectorAll(".enc-card").forEach((e) => { if (e.dataset.mq === c.marque && e.dataset.mod === c.modele) { const p = e.querySelector(".price"); if (p) p.textContent = "≈ " + euro(c.prixCourant) + " €"; } });
}
/* La production connue affine la note de rareté. */
function appliquerFiche(c, f) {
  if (!c || !f || !CARS_DB.includes(c)) return;
  const dernier = (f.prix || []).filter((p) => +p.annee && +p.eur).sort((a, b) => a.annee - b.annee).pop();
  if (dernier) { c.prixCourant = +dernier.eur; if (c.approx) delete c.approx.prixCourant; majPrixCarte(c); }
  if (c.prod && c.prod !== "Série" || !(+f.production > 0)) return;
  c.prod = +f.production + " ex.";
  const r = noteRarete(c); c.note = r.note; c.rarete = r.titre; c.rareteWhy = r.why;
}
function garderFiches(paires) {
  const all = ficheCache(); paires.forEach(([c, f]) => { all[c.marque + "|" + c.modele] = f; appliquerFiche(c, f); });
  localStorage.setItem(FICHE_KEY, JSON.stringify(all));
}
function ficheHtml(f) {
  const prix = (f.prix || []).filter((p) => +p.annee && +p.eur).sort((a, b) => a.annee - b.annee), mx = Math.max(...prix.map((p) => +p.eur), 1);
  const sp = { ...f.specs, production: +f.production ? (+f.production).toLocaleString("fr-FR") : "" };
  const bloc = (t, v) => v ? `<h3>${t}</h3><p class="mc-hist">${esc(v)}</p>` : "";
  const lignes = SPECS.filter(([k]) => sp[k]).map(([k, l]) => `<div class="pr-spec"><span>${l}</span><b>${esc(sp[k])}</b></div>`).join("");
  return `${lignes ? `<h3>Caractéristiques</h3>${lignes}` : ""}${bloc("Présentation", f.presentation)}${bloc("Histoire", f.histoire)}
  ${(f.anecdotes || []).length ? `<h3>Anecdotes</h3><ul>${f.anecdotes.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}${bloc("Rareté", f.rarete)}${bloc("Entretien", f.entretien)}
  ${prix.length ? `<div class="price-box"><h3>Prix depuis la sortie</h3>${prix.map((p) => `<div class="pr-row"><span>${esc(p.annee)}</span><i><em style="width:${Math.max(3, 100 * p.eur / mx)}%"></em></i><b>${euro(p.eur)} €</b></div>`).join("")}<small>La première ligne est le prix neuf, les suivantes la cote en occasion.</small></div>` : ""}
  <p class="help">Valeurs indicatives, à vérifier avant un achat ou une réparation.</p>`;
}
/* Description libre (Wikipédia en français), disponible sans clé. */
const DESC_KEY = "spotgarage_desc_v1";
async function descriptionWiki(c) {
  let all = {}; try { all = JSON.parse(localStorage.getItem(DESC_KEY)) || {}; } catch (e) {}
  const key = c.marque + "|" + c.modele; if (all[key]) return all[key];
  const plat = (s) => norm(s).replace(/[^a-z0-9]+/g, "");
  const nom = String(c.modele).replace(/\([^)]*\)/g, " ").trim(), mots = toks(nom);
  const r = await fetch("https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=8&prop=extracts&exintro=1&explaintext=1&exlimit=8&gsrsearch=" + encodeURIComponent(c.marque.replace("-AMG", "") + " " + nom));
  const pages = Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
  /* Le titre doit nommer le modèle, sinon on n'affiche rien plutôt qu'une autre voiture. */
  const p = pages.find((x) => x.extract && mots.some((m) => plat(x.title).includes(m)) && (plat(x.title).includes(plat(c.marque.split(/[ -]/)[0])) || plat(x.extract.slice(0, 300)).includes(plat(c.marque.split(/[ -]/)[0]))) && mots.filter((m) => /\d/.test(m)).every((m) => plat(x.title + x.extract.slice(0, 600)).includes(m)));
  if (!p) return null;
  const d = { titre: p.title, texte: p.extract.length > 900 ? p.extract.slice(0, 900).replace(/[^.]*$/, "") : p.extract };
  all[key] = d; try { localStorage.setItem(DESC_KEY, JSON.stringify(all)); } catch (e) {}
  return d;
}
function resumeLocal(c) {
  const marque = (typeof BRANDS !== "undefined" && BRANDS[c.marque]) || null;
  return [`La ${c.marque} ${c.modele} est une voiture de type ${String(c.catBase || "sportive").toLowerCase()}${c.pays ? " (" + c.pays + ")" : ""}${c.annee ? ", apparue en " + c.annee : ""}.`, c.puissance ? `Elle développe ${c.puissance} ch.` : "", c.rarete ? `Sa rareté est évaluée à ${c.note}/10 (${c.rarete.toLowerCase()}).` : "", marque ? marque[3] : ""].filter(Boolean).join(" ");
}
async function ficheEnrichie(box, c) {
  if (!box || !c) return;
  const div = document.createElement("div");
  div.className = "fiche";
  box.insertBefore(div, box.querySelector("#btn-spot-this, #btn-del, .price-box"));
  const zone = div, key = c.marque + "|" + c.modele, desc = box.querySelector(".desc") || box.insertBefore(document.createElement("div"), div);
  /* Toujours un texte : résumé local d'abord, remplacé par l'article quand il existe. */
  const ecrire = (t) => { desc.innerHTML = `<h3>Description</h3><p class="mc-hist">${esc(t)}</p>`; };
  ecrire(resumeLocal(c));
  descriptionWiki(c).then((d) => { if (d) ecrire(d.texte); }).catch(() => {});
  const show = (f) => { zone.innerHTML = ficheHtml(f);
    /* Pas de doublon : la fiche complète remplace l'ancien résumé, et le tableau garde une seule ligne par donnée. */
    const deja = new Set([...box.querySelectorAll(".specs .spec span")].map((x) => x.textContent));
    zone.querySelectorAll(".pr-spec").forEach((x) => { if (deja.has(x.firstChild.textContent)) x.remove(); });
    const titre = zone.querySelector("h3"); if (titre?.textContent === "Caractéristiques" && !zone.querySelector(".pr-spec")) titre.remove();
    if ((f.anecdotes || []).length) box.querySelectorAll(".mc-anec, .anec, h3").forEach((x) => { if (!zone.contains(x) && /Anecdotes/.test(x.textContent) || x.classList.contains("anec") && !zone.contains(x) && !x.closest("details")) x.remove(); });
    if (f.histoire) box.querySelectorAll(".story:not(.you), h3").forEach((x) => { if (!zone.contains(x) && (x.classList.contains("story") || x.textContent === "Histoire")) x.remove(); }); if ((f.prix || []).length) box.querySelectorAll(".price-box").forEach((p) => { if (!zone.contains(p)) p.remove(); }); };
  if (ficheCache()[key]) return show(ficheCache()[key]);
  if (!GEM_KEY()) { zone.innerHTML = '<p class="help">Ajoute une clé Gemini dans les réglages pour les anecdotes et le prix depuis la sortie.</p>'; return; }
  zone.innerHTML = '<p class="help">Chargement des anecdotes et des prix…</p>';
  try {
    const f = await askGemini([{ text: `Fiche détaillée de la ${nomFiche(c)}. ${CONSIGNE} JSON uniquement : ${FORMAT}` }], GEM_KEY(), GEM_TEXT);
    try { garderFiches([[c, f]]); } catch (e) {}
    show(f);
  } catch (e) { zone.innerHTML = `<p class="help">Fiche indisponible : ${esc(e.message)}</p>`; }
}

/* Remplissage de tout le catalogue, par lots ; reprend là où il s'est arrêté. */
let remplit = false;
const manquantes = () => { const all = ficheCache(), spots = new Set(store.items.map((i) => i.marque + "|" + i.modele)); return CARS_DB.filter((c) => !all[c.marque + "|" + c.modele]).sort((a, b) => spots.has(b.marque + "|" + b.modele) - spots.has(a.marque + "|" + a.modele)); };
const etat = (t) => { $("fill-state").textContent = (CARS_DB.length - manquantes().length) + " / " + CARS_DB.length + " fiches prêtes. " + (t || ""); };
async function remplir() {
  if (remplit) { remplit = false; return; }
  if (!GEM_KEY()) return etat("Ajoute d'abord ta clé Gemini.");
  remplit = true; $("fill-btn").textContent = "Mettre en pause";
  let echecs = 0, msg = "";
  while (remplit) {
    const lot = manquantes().slice(0, 6); if (!lot.length) break;
    etat("Remplissage en cours, garde l'appli ouverte…");
    try {
      let r = await askGemini([{ text: `Fiches détaillées de ces voitures : ${lot.map(nomFiche).join(" ; ")}. ${CONSIGNE} JSON uniquement : un tableau, dans le même ordre, d'objets ${FORMAT}` }], GEM_KEY(), GEM_TEXT, true);
      r = Array.isArray(r) ? r : [r];
      const plat = (x) => norm(x).replace(/[^a-z0-9]/g, "");
      const paires = lot.map((c) => [c, r.find((f) => f && plat(f.nom || "") === plat(nomFiche(c))) || (r.length === lot.length ? r[lot.indexOf(c)] : null)]).filter((p) => p[1]);
      if (!paires.length) throw new Error("réponse incomplète");
      garderFiches(paires); echecs = 0;
      await new Promise((ok) => setTimeout(ok, 4000));
    } catch (e) {
      if (e.name === "QuotaExceededError") { msg = "Stockage du téléphone plein."; break; }
      if (++echecs >= 3) { msg = "Arrêt (" + e.message + "). Relance plus tard, rien n'est perdu."; break; }
      await new Promise((ok) => setTimeout(ok, 30000));
    }
  }
  remplit = false; $("fill-btn").textContent = "Remplir toutes les fiches"; etat(msg); renderGrid();
}
$("fill-btn").onclick = remplir;
$("btn-settings").addEventListener("click", () => etat());
Object.entries(ficheCache()).forEach(([k, f]) => { const i = k.indexOf("|"); appliquerFiche(findCar(k.slice(0, i), k.slice(i + 1)), f); });
renderGrid();
