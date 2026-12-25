/* Complète les trous des fiches. Toute valeur ajoutée ici est marquée dans c.approx et affichée avec « ≈ » :
   reprise du modèle de base, ou performances estimées d'après la puissance et le type. */
(function () {
  const net = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const marques = {};
  CARS_DB.forEach((c) => { c.approx = c.approx || {}; (marques[c.marque] = marques[c.marque] || new Map()); const k = net(c.modele), m = marques[c.marque]; if (!m.has(k) || (!m.get(k).moteur && c.moteur)) m.set(k, c); });
  const pose = (c, champ, v) => { if (!c[champ] && v) { c[champ] = v; c.approx[champ] = true; } };
  /* 1. Reprise du modèle de base : « M4 CSL » s'appuie sur « M4 », si la puissance est proche. */
  CARS_DB.forEach((c) => {
    const mots = net(c.modele).split(" ");
    for (let n = mots.length; n > 0; n--) {
      const b = marques[c.marque].get(mots.slice(0, n).join(" "));
      if (!b || b === c || !b.moteur) continue;
      if (c.puissance && (!b.puissance || Math.abs(b.puissance - c.puissance) > c.puissance * 0.08)) continue;
      pose(c, "moteur", b.moteur);
      if (b.puissance && !b.approx.puissance) pose(c, "puissance", b.puissance);
      if (!b.approx.vmax) pose(c, "vmax", b.vmax);
      if (!b.approx.zero100) pose(c, "zero100", b.zero100);
      break;
    }
  });
  /* 2. Estimation : droite en échelle log ajustée sur les fiches confirmées, corrigée par type. */
  ["vmax", "zero100"].forEach((champ) => {
    const connus = CARS_DB.filter((c) => c.puissance && c[champ] && !c.approx[champ]);
    if (connus.length < 30) return;
    const x = connus.map((c) => Math.log(c.puissance)), y = connus.map((c) => Math.log(c[champ]));
    const mx = x.reduce((a, v) => a + v, 0) / x.length, my = y.reduce((a, v) => a + v, 0) / y.length;
    const pente = x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / x.reduce((a, v) => a + (v - mx) ** 2, 0);
    const ecarts = {};
    connus.forEach((c, i) => (ecarts[typeDe(c.marque, c.modele, c)] = ecarts[typeDe(c.marque, c.modele, c)] || []).push(y[i] - my - pente * (x[i] - mx)));
    const corr = {};
    Object.entries(ecarts).forEach(([t, l]) => { if (l.length >= 8) corr[t] = l.sort((a, b) => a - b)[l.length >> 1]; });
    CARS_DB.forEach((c) => {
      if (c[champ] || !c.puissance) return;
      const v = Math.exp(my + pente * (Math.log(c.puissance) - mx) + (corr[typeDe(c.marque, c.modele, c)] || 0));
      pose(c, champ, champ === "vmax" ? Math.round(v / 5) * 5 : Math.round(v * 10) / 10);
    });
  });
})();
