/* Cartes sans cote connue : estimation d'après les modèles proches, marquée « ≈ estim. ».
   La fiche détaillée remplace cette valeur dès qu'elle donne un prix. */
(() => {
  const mediane = (l) => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
  const connus = CARS_DB.filter((c) => c.prixCourant && c.puissance);
  const general = connus.map((c) => c.prixCourant / c.puissance);
  const parMarque = {}; connus.forEach((c) => (parMarque[c.marque] = parMarque[c.marque] || []).push(c));
  CARS_DB.forEach((c) => {
    if (c.prixCourant) return;
    const memes = parMarque[c.marque] || [], mot = String(c.modele).split(" ")[0];
    let proches = memes.filter((x) => String(x.modele).split(" ")[0] === mot);
    if (!proches.length) proches = memes.filter((x) => !c.puissance || Math.abs(x.puissance - c.puissance) <= c.puissance * 0.25);
    const v = proches.length ? mediane(proches.map((x) => x.prixCourant)) : (c.puissance || 150) * mediane(memes.length ? memes.map((x) => x.prixCourant / x.puissance) : general);
    const pas = v >= 1e6 ? 1e5 : v >= 1e5 ? 5000 : v >= 2e4 ? 1000 : 500;
    c.prixCourant = Math.max(pas, Math.round(v / pas) * pas); c.approx = c.approx || {}; c.approx.prixCourant = true;
  });
})();
