/* SpotGarage - fiche enrichie à la demande (histoire, anecdotes, cote depuis la sortie), gardée sur l'appareil. */
const FICHE_KEY = "spotgarage_fiche_v1";
const ficheCache = () => { try { return JSON.parse(localStorage.getItem(FICHE_KEY)) || {}; } catch (e) { return {}; } };
const lienImages = (c, mots) => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(c.marque + " " + c.modele + " " + mots);
function ficheHtml(f) {
  const prix = (f.prix || []).filter((p) => +p.annee && +p.eur).sort((a, b) => a.annee - b.annee), mx = Math.max(...prix.map((p) => +p.eur), 1);
  return `${f.presentation ? `<p class="mc-hist"><b>Présentation :</b> ${esc(f.presentation)}</p>` : ""}${f.histoire ? `<p class="mc-hist">${esc(f.histoire)}</p>` : ""}
  ${(f.anecdotes || []).length ? `<h3>Anecdotes</h3><ul>${f.anecdotes.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
  ${prix.length ? `<div class="price-box"><h3>Prix depuis la sortie</h3>${prix.map((p) => `<div class="pr-row"><span>${esc(p.annee)}</span><i><em style="width:${Math.max(3, 100 * p.eur / mx)}%"></em></i><b>${euro(p.eur)} €</b></div>`).join("")}<small>La première ligne est le prix neuf, les suivantes la cote en occasion.</small></div>` : ""}
  <p class="help">Texte et prix générés par Gemini : ordres de grandeur, à vérifier avant tout achat.</p>`;
}
async function ficheEnrichie(box, c) {
  if (!box || !c) return;
  const div = document.createElement("div");
  div.innerHTML = `<div class="sugg-list"><a class="chip" target="_blank" rel="noopener noreferrer" href="${esc(lienImages(c, "brochure d'époque"))}">Brochures d'époque ↗</a><a class="chip" target="_blank" rel="noopener noreferrer" href="${esc(lienImages(c, "présentation salon de lancement"))}">Photos de lancement ↗</a></div><div class="fiche"></div>`;
  box.insertBefore(div, box.querySelector("#btn-spot-this, .price-box"));
  const zone = div.querySelector(".fiche"), key = c.marque + "|" + c.modele;
  const show = (f) => { zone.innerHTML = ficheHtml(f); if ((f.prix || []).length) box.querySelectorAll(".price-box").forEach((p) => { if (!zone.contains(p)) p.remove(); }); };
  if (ficheCache()[key]) return show(ficheCache()[key]);
  if (!GEM_KEY()) { zone.innerHTML = '<p class="help">Ajoute une clé Gemini dans ⚙ pour les anecdotes et le prix depuis la sortie.</p>'; return; }
  zone.innerHTML = '<p class="help">Chargement des anecdotes et des prix…</p>';
  try {
    const f = await askGemini([{ text: `Fiche en français sur la ${c.marque} ${c.modele}${c.annee ? " (sortie vers " + c.annee + ")" : ""}. JSON uniquement : {"presentation":"salon ou lieu et date de la première présentation","histoire":"3 phrases","anecdotes":["5 anecdotes surprenantes et vérifiables : course, cinéma, célébrités, secrets de conception, records, échecs"],"prix":[{"annee":0,"eur":0}]}. prix : 5 à 7 points, le premier = prix neuf en France l'année de sortie converti en euros, puis la cote moyenne d'occasion tous les 5 à 10 ans jusqu'à 2026. N'invente rien : omets ce dont tu n'es pas sûr.` }], GEM_KEY(), GEM_TEXT);
    const all = ficheCache(); all[key] = f; try { localStorage.setItem(FICHE_KEY, JSON.stringify(all)); } catch (e) {}
    show(f);
  } catch (e) { zone.innerHTML = `<p class="help">Fiche indisponible : ${esc(e.message)}</p>`; }
}
