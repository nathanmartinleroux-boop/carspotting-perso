/* SpotGarage - rareté sur 10 : production d'abord, puis cote et âge. */
const RARETE_TITRE = (n) => n >= 9 ? "Légendaire" : n >= 7 ? "Très rare" : n >= 5 ? "Rare" : n >= 3 ? "Peu courante" : "Commune";
function noteRarete(c) {
  const txt = String(c.prod || "");
  const m = /\/\s*an/i.test(txt) ? null : txt.match(/\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+/);
  const n = m ? parseInt(m[0].replace(/\D/g, ""), 10) : 0;
  const prix = Number(c.prixCourant) || 0, an = Number(c.annee) || 0, why = [];
  let s;
  if (n) {
    s = n <= 50 ? 10 : n <= 250 ? 9 : n <= 1500 ? 8 : n <= 4000 ? 7 : n <= 10000 ? 6 : n <= 30000 ? 5 : n <= 100000 ? 4 : 3;
    why.push("environ " + n.toLocaleString("fr-FR") + " exemplaires");
  } else {
    s = prix >= 1e6 ? 9 : prix >= 3e5 ? 7 : prix >= 15e4 ? 4 : prix >= 8e4 ? 3 : prix >= 4e4 ? 3 : prix >= 15e3 ? 2 : 1;
    if (an && an < 1975) { s += 2; why.push("plus de 50 ans : peu de survivantes"); }
    else if (an && an < 1996) { s += 1; why.push("youngtimer : se raréfie"); }
    if (/limit/i.test(txt)) { s = Math.max(s, 6); why.push("série limitée"); }
    if (prix >= 8e4) why.push("diffusion limitée par son prix");
    /* Voiture hors catalogue sans cote connue : la puissance évite de la classer « grande série ». */
    const ch = Number(c.puissance) || 0;
    if (!prix && ch >= 300) { s = Math.max(s, ch >= 600 ? 7 : ch >= 450 ? 5 : 3); why.push("forte puissance : diffusion restreinte"); }
    if (c.serie) { s = Math.max(s, 6); why.push("série spéciale"); }
    if (c.prepa) { s = Math.max(s, ch >= 700 ? 8 : 7); why.unshift("préparation " + c.prepa); }
    if (!why.length) why.push("grande série");
  }
  const note = Math.max(1, Math.min(10, s));
  return { note, titre: RARETE_TITRE(note), why: why.join(", ") };
}
