/* SpotGarage - onglet Apprendre : fiches et quiz. */
(() => {
const L = [
["Débuter le spotting", ["Photographie de 3/4 avant : la calandre, les phares et la ligne sont visibles.", "Cherche les indices : logo, badge arrière, forme des feux, jantes, échappements.", "Respecte les personnes et la propriété : masque les plaques avant de partager, ne touche jamais la voiture, reste sur la voie publique."]],
["Le vocabulaire", ["Youngtimer : voiture d'environ 20 à 30 ans qui commence à être recherchée.", "Collection : en France, la carte grise « véhicule de collection » est possible à partir de 30 ans, sous conditions.", "GT : grand tourisme, rapide et confortable. Restomod : ancienne restaurée avec une mécanique moderne.", "Matching numbers : moteur et châssis d'origine, ce qui augmente la cote."]],
["Les grandes époques", ["Années 60 : sportives légères, muscle cars américaines, premières 911 et E-Type.", "Années 70 : chocs pétroliers, turbo naissant, lignes en coin (Countach, Stratos).", "Années 80 : GTI, Groupe B, transmission intégrale.", "Années 90 : âge d'or japonais (NSX, Supra, Skyline) et électronique.", "Depuis 2000 : puissance record, boîtes à double embrayage, hybrides et électriques."]],
["Entretenir", ["Chaque mois : niveau d'huile (moteur froid, sol plat), pression des pneus, liquide de refroidissement, feux.", "Suis le carnet du constructeur pour la vidange ; sur une ancienne, une fois par an même avec peu de kilomètres.", "Courroie de distribution : respecte l'intervalle en km et en années, sa casse peut détruire le moteur.", "Liquide de frein : environ tous les 2 ans.", "Pneus : remplace-les quand ils sont usés ou craquelés, même peu roulés.", "Hivernage : réservoir bien rempli, mainteneur de batterie, pneus surgonflés, endroit sec et aéré."]],
["Acheter et collectionner", ["Commence abordable : 2CV, 4L, MX-5, 205, Golf, MG B.", "Vérifie la corrosion (bas de caisse, passages de roues, planchers), les factures et l'identité du véhicule.", "Fais essayer à froid et regarde la fumée à l'échappement.", "Prévois le budget annuel : assurance collection, pièces, stockage, contrôle technique.", "Les clubs de marque aident à trouver pièces et conseils."]]
];
const Q = [
["Que signifie « youngtimer » ?", ["Une voiture neuve", "Une voiture d'environ 20 à 30 ans recherchée", "Une voiture de course"], 1],
["Quand contrôler le niveau d'huile ?", ["Moteur froid sur sol plat", "Juste après l'autoroute", "Pendant que le moteur tourne"], 0],
["Que risque-t-on si la courroie de distribution casse ?", ["Une panne de radio", "La destruction du moteur", "Des pneus usés"], 1],
["La première Porsche 911 devait s'appeler…", ["901", "356", "944"], 0],
["Quelle voiture a des portes papillon ?", ["Mercedes 300 SL Gullwing", "Citroën 2CV", "Renault 4L"], 0]
];
const box = $("learn-body");
box.innerHTML = L.map(([t, l]) => `<details class="model-card"><summary><b>${t}</b></summary><ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul></details>`).join("") + `<div class="model-card"><b>Quiz</b><p id="quiz-q"></p><div id="quiz-a" class="sugg-list"></div><small id="quiz-s"></small></div>`;
let ok = 0, total = 0;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
function next() {
  let q = rnd(Q);
  if (Math.random() < 0.6) {
    const c = rnd(CARS_DB.filter((x) => x.annee)), d = Math.floor(c.annee / 10) * 10, opts = [d, d >= 1980 ? d - 20 : d + 20, d >= 2000 ? d - 10 : d + 10].sort();
    q = [`De quelle décennie date la ${c.marque} ${c.modele} ?`, opts.map((o) => "Années " + o), opts.indexOf(d)];
  }
  $("quiz-q").textContent = q[0]; $("quiz-a").innerHTML = ""; let answered = false;
  q[1].forEach((t, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = t; b.onclick = () => {
    if (answered) return; answered = true; total++; if (i === q[2]) ok++;
    $("quiz-s").textContent = (i === q[2] ? "Bravo ! " : "Raté : " + q[1][q[2]] + ". ") + "Score " + ok + "/" + total;
    setTimeout(next, 1400);
  }; $("quiz-a").appendChild(b); });
}
next();
})();
