/* SpotGarage - dans l'Encyclopédie : jeu de reconnaissance en photos et guides. */
(() => {
const L = [
["Débuter le spotting", ["Photographie de 3/4 avant : la calandre, les phares et la ligne sont visibles.", "Cherche les indices : logo, badge arrière, forme des feux, jantes, échappements.", "Respecte les personnes et la propriété : masque les plaques avant de partager, ne touche jamais la voiture, reste sur la voie publique."]],
["Le vocabulaire", ["Youngtimer : voiture d'environ 20 à 30 ans qui commence à être recherchée.", "Collection : en France, la carte grise « véhicule de collection » est possible à partir de 30 ans, sous conditions.", "GT : grand tourisme, rapide et confortable. Restomod : ancienne restaurée avec une mécanique moderne.", "Matching numbers : moteur et châssis d'origine, ce qui augmente la cote."]],
["Les grandes époques", ["Années 60 : sportives légères, muscle cars américaines, premières 911 et E-Type.", "Années 70 : chocs pétroliers, turbo naissant, lignes en coin (Countach, Stratos).", "Années 80 : GTI, Groupe B, transmission intégrale.", "Années 90 : âge d'or japonais (NSX, Supra, Skyline) et électronique.", "Depuis 2000 : puissance record, boîtes à double embrayage, hybrides et électriques."]],
["Entretenir", ["Chaque mois : niveau d'huile (moteur froid, sol plat), pression des pneus, liquide de refroidissement, feux.", "Suis le carnet du constructeur pour la vidange ; sur une ancienne, une fois par an même avec peu de kilomètres.", "Courroie de distribution : respecte l'intervalle en km et en années, sa casse peut détruire le moteur.", "Liquide de frein : environ tous les 2 ans.", "Pneus : remplace-les quand ils sont usés ou craquelés, même peu roulés.", "Hivernage : réservoir bien rempli, mainteneur de batterie, pneus surgonflés, endroit sec et aéré."]],
["Acheter et collectionner", ["Commence abordable : 2CV, 4L, MX-5, 205, Golf, MG B.", "Vérifie la corrosion (bas de caisse, passages de roues, planchers), les factures et l'identité du véhicule.", "Fais essayer à froid et regarde la fumée à l'échappement.", "Prévois le budget annuel : assurance collection, pièces, stockage, contrôle technique.", "Les clubs de marque aident à trouver pièces et conseils."]]
];
const hasard = (a) => a[Math.floor(Math.random() * a.length)];
const melange = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const nom = (c) => c.marque + " " + c.modele;
const lire = () => { try { return +localStorage.getItem("spotgarage_record") || 0; } catch (e) { return 0; } };
const jeu = $("vue-jeu"); let serie = 0, tour = 0, lance = false;
async function manche() {
  const t = ++tour;
  jeu.innerHTML = '<div class="jeu-photo"><p>Recherche d\'une photo…</p></div>';
  let c, photos = [];
  /* Jusqu'à six essais : tous les modèles n'ont pas de photo libre. */
  for (let k = 0; k < 10 && !photos.length; k++) { c = hasard(CARS_DB.filter((x) => x.annee)); photos = await wikiPhotos(c); }
  if (t !== tour) return;
  if (!photos.length) { jeu.innerHTML = '<p class="help">Aucune photo reçue : vérifie ta connexion.</p><button type="button" class="mini-btn">Réessayer</button>'; jeu.querySelector("button").onclick = manche; return; }
  /* Pièges crédibles : même type de voiture, époque proche. */
  const autres = CARS_DB.filter((x) => nom(x) !== nom(c) && x.annee);
  const proches = autres.filter((x) => x.categorie === c.categorie && Math.abs(x.annee - c.annee) <= 8);
  const choix = melange([c, ...melange(proches.length >= 3 ? proches : autres).slice(0, 3)]);
  jeu.innerHTML = `<div class="jeu-photo"><img alt="Voiture à reconnaître"></div><div class="jeu-score"><span>Série <b>${serie}</b></span><span>Record <b>${lire()}</b></span></div><div class="jeu-choix"></div><div class="jeu-suite"></div>`;
  const im = jeu.querySelector("img");
  im.onerror = () => { if (!im.dataset.r) { im.dataset.r = "1"; im.src = relaisPhoto(photos[0]); } else manche(); };
  im.src = photos[0];
  const boite = jeu.querySelector(".jeu-choix");
  choix.forEach((x) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = nom(x); if (x === c) b.dataset.bon = "1";
    b.onclick = () => {
      boite.querySelectorAll("button").forEach((y) => { y.disabled = true; });
      boite.querySelector("[data-bon]").classList.add("bon");
      if (x === c) { serie++; if (serie > lire()) { try { localStorage.setItem("spotgarage_record", serie); } catch (e) {} } } else { serie = 0; b.classList.add("faux"); }
      const s = jeu.querySelectorAll(".jeu-score b"); s[0].textContent = serie; s[1].textContent = lire();
      const suite = jeu.querySelector(".jeu-suite");
      suite.innerHTML = '<button type="button" class="jeu-suivant">Voiture suivante</button><button type="button" class="mini-btn">Voir la fiche</button>';
      suite.firstChild.onclick = manche; suite.lastChild.onclick = () => ouvrirModele(c);
    };
    boite.appendChild(b);
  });
}
$("vue-guides").innerHTML = L.map(([t, l]) => `<details class="guide"><summary>${t}</summary><ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul></details>`).join("");
document.querySelector("#enc .segment").addEventListener("click", (e) => {
  const b = e.target.closest("[data-vue]"); if (!b) return;
  document.querySelectorAll("#enc .segment button").forEach((x) => x.classList.toggle("on", x === b));
  ["modeles", "prepa", "jeu", "guides"].forEach((v) => $("vue-" + v).classList.toggle("hidden", v !== b.dataset.vue));
  if (b.dataset.vue === "jeu" && !lance) { lance = true; manche(); }
});
})();
