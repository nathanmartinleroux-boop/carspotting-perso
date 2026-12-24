/* Séries ultra-limitées, one-offs et collaborations, puis fusion des doublons du catalogue.
   Format : marque|modèle|année|ch|exemplaires (0 = non communiqué)|valeur en k€ (0 = inconnue)|précision */
(() => {
const D = `Bugatti|La Voiture Noire|2019|1500|1|11000|Exemplaire unique
Bugatti|Centodieci|2022|1600|10|9000|Hommage à l'EB110
Bugatti|Divo|2018|1500|40|6000|Série limitée
Bugatti|Chiron Super Sport 300+|2021|1600|30|5000|Série issue du record de vitesse
Bugatti|Chiron Pur Sport|2020|1500|60|4000|Série limitée
Bugatti|Chiron Profilée|2022|1500|1|10000|Exemplaire unique
Bugatti|Bolide|2024|1600|40|5000|Réservée au circuit
Bugatti|W16 Mistral|2024|1600|99|7000|Dernier roadster à moteur W16
Bugatti|Brouillard|2025|1600|1|0|Commande unique du programme Solitaire
Bugatti|Veyron Pur Sang|2007|1001|5|3000|Carrosserie aluminium et carbone apparents
Rolls-Royce|Sweptail|2017|453|1|0|Carrosserie unique
Rolls-Royce|Boat Tail|2021|563|3|0|Carrosserie sur commande
Rolls-Royce|La Rose Noire Droptail|2023|593|1|0|Carrosserie sur commande
Rolls-Royce|Phantom Oribe|2021|571|1|0|Collaboration avec Hermès
Mercedes-Maybach|S 680 Virgil Abloh|2022|612|150|700|Collaboration avec Virgil Abloh
Ferrari|FXX|2005|800|30|4000|Programme circuit réservé aux clients
Ferrari|FXX K|2015|1050|40|5000|Programme circuit réservé aux clients
Ferrari|F60 America|2014|740|10|4000|Réservée au marché américain
Ferrari|J50|2016|690|10|3500|50 ans de Ferrari au Japon
Ferrari|Sergio|2015|605|6|3500|Barquette signée Pininfarina
Ferrari|P80/C|2019|670|1|0|One-off de circuit
Ferrari|SP38|2018|670|1|0|One-off
Ferrari|KC23|2023|660|1|0|One-off de circuit
Lamborghini|Reventón|2008|650|20|1800|Coupé en série limitée
Lamborghini|Sesto Elemento|2011|570|20|3000|Réservée au circuit
Lamborghini|Veneno|2013|750|3|8000|Coupé client
Lamborghini|Egoista|2013|600|1|0|Concept monoplace
Lamborghini|Centenario|2016|770|40|3000|Centenaire du fondateur
Lamborghini|SC18 Alston|2018|770|1|0|One-off de Squadra Corse
Lamborghini|Essenza SCV12|2021|830|40|3000|Réservée au circuit
Lamborghini|Countach LPI 800-4|2021|814|112|3000|Série anniversaire
McLaren|F1 LM|1995|680|5|20000|Célèbre la victoire au Mans
McLaren|F1 GT|1997|627|3|0|Version longue queue routière
McLaren|Speedtail|2020|1070|106|2500|Série limitée
McLaren|Elva|2020|815|149|1700|Barquette sans pare-brise
McLaren|Sabre|2021|835|15|3500|Réservée au marché américain
McLaren|Solus GT|2023|840|25|3500|Monoplace de circuit
Pagani|Zonda HP Barchetta|2017|800|3|15000|Série de clôture
Pagani|Huayra Imola|2020|827|5|5000|Série limitée
Pagani|Huayra Codalunga|2022|840|5|7000|Longue queue
Aston Martin|Vulcan|2015|831|24|2500|Réservée au circuit
Aston Martin|Victor|2020|848|1|0|One-off de Q by Aston Martin
Aston Martin|V12 Speedster|2021|700|88|900|Sans pare-brise
Aston Martin|Valour|2023|715|110|1500|110 ans de la marque
Aston Martin|Valiant|2024|745|38|2500|Commande spéciale puis série
Bentley|Mulliner Bacalar|2021|659|12|1800|Carrosserie Mulliner
Bentley|Mulliner Batur|2023|740|18|2000|Carrosserie Mulliner
Koenigsegg|CCXR Trevita|2010|1018|2|4000|Carbone à tissage diamant
Koenigsegg|One:1|2014|1360|7|6000|Un cheval par kilo
Alfa Romeo|33 Stradale (2023)|2023|620|33|2000|Série sur commande
BMW|3.0 CSL (2022)|2022|560|50|750|Hommage à la CSL
Nissan|GT-R50 by Italdesign|2020|720|50|1100|Collaboration avec Italdesign, série prévue à 50
De Tomaso|P72|2024|700|72|1300|Série limitée
Singer|DLS|2018|500|75|2500|Porsche 964 restaurée et réimaginée
Singer|DLS Turbo|2023|700|99|3000|Porsche 964 inspirée de la 934/5
Singer|Classic Turbo|2022|450|0|1000|Porsche 964 réimaginée, sur commande
Gordon Murray|T.50|2022|663|100|3500|Ventilateur aérodynamique
Gordon Murray|T.50s Niki Lauda|2023|725|25|4000|Réservée au circuit
Gordon Murray|T.33|2024|607|100|1800|Série limitée
Red Bull|RB17|2025|1200|50|6000|Hypercar de circuit signée Adrian Newey
Lamborghini|Sián FKP 37|2019|819|63|2500|Hybride à supercondensateur
Lamborghini|Sián Roadster|2020|819|19|3000|Version découverte de la Sián
Lamborghini|SC20|2020|770|1|0|Exemplaire unique de Squadra Corse
Lamborghini|Invencible|2023|780|1|0|Exemplaire unique
Lamborghini|Auténtica|2023|780|1|0|Exemplaire unique
Ferrari|SP3JC|2018|740|2|0|Programme Special Projects
Ferrari|Omologata|2020|800|1|0|Programme Special Projects
Ferrari|BR20|2021|720|1|0|Programme Special Projects
McLaren|X-1|2012|625|1|0|Carrosserie unique réalisée par MSO
McLaren|MSO HS|2016|688|25|0|Série de McLaren Special Operations
Aston Martin|Valkyrie AMR Pro|2021|1000|40|0|Réservée au circuit
Aston Martin|DBS GT Zagato|2019|760|19|0|Collaboration avec Zagato
Bentley|Mulliner Batur Convertible|2024|750|16|0|Carrosserie Mulliner
Koenigsegg|Agera RS|2015|1176|27|0|Série limitée
Pagani|Huayra Tricolore|2020|840|3|0|Hommage à la patrouille acrobatique italienne
Porsche|911 Carrera 4 GTS Sally Special|2022|480|1|0|Exemplaire unique du programme Sonderwunsch
Porsche|935 (2019)|2019|700|77|0|Série réservée au circuit
Rolls-Royce|Amethyst Droptail|2023|593|1|0|Carrosserie sur commande
Rolls-Royce|Arcadia Droptail|2024|593|1|0|Carrosserie sur commande
Bugatti|Chiron|2016|1500|500|3000|Moteur W16 quadriturbo
Mini|Red Bull (véhicule promotionnel)|2000|0|0|0|Véhicule publicitaire à canette géante, non destiné à la vente`;
const mots = (c) => c.marque.toLowerCase() + "|" + (c.modele.replace(/[()]/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) || []).sort().join(" ");
const nom = (c) => c.marque.toLowerCase() + "|" + (c.modele.replace(/\([^)]*\)/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) || []).sort().join(" ");
const deja = new Set(CARS_DB.map(nom));
D.split("\n").forEach((ligne) => {
  const [marque, modele, a, ch, n, k, info] = ligne.split("|");
  const c = { marque, modele, annee: +a, puissance: +ch || null, catBase: "Sportive", prixCourant: +k * 1000 || null, prod: +n ? (+n).toLocaleString("fr-FR") + " ex." : /non destiné/.test(info) ? "Hors commerce" : "Série limitée", history: info + "." };
  const fiche = CARS_DB.find((x) => nom(x) === nom(c) && Math.abs(x.annee - c.annee) <= 2);
  if (fiche) { if (+n) fiche.prod = c.prod; } else if (!deja.has(nom(c)) || /\(/.test(modele)) CARS_DB.push(c);
});
/* Doublons : même marque, même nom (codes de génération à part) et millésime à un an près. Les anciens noms restent reconnus. */
window.ALIAS_MODELES = {};
const groupes = new Map(), garde = [];
CARS_DB.forEach((c) => {
  const cles = [nom(c), mots(c), c.marque.toLowerCase() + "|" + c.modele.replace(/\([^)]*\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")];
  const jumeau = cles.flatMap((k) => groupes.get(k) || []).find((x) => Math.abs(x.annee - c.annee) <= 1);
  if (jumeau) {
    window.ALIAS_MODELES[c.marque + "|" + c.modele] = jumeau;
    Object.keys(c).forEach((k) => { if (!jumeau[k]) jumeau[k] = c[k]; });
    if (/\d/.test(c.prod || "") && !/\d/.test(jumeau.prod || "")) jumeau.prod = c.prod;
    return;
  }
  garde.push(c); cles.forEach((k) => { if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(c); });
});
CARS_DB.length = 0; CARS_DB.push(...garde);
})();
