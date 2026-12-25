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

/* Harmonisation : une seule graphie par marque, pas de doublons, même format de moteur et d'exemplaires. */
(function () {
  const ALIAS = { MINI: "Mini", Seat: "SEAT", Cupra: "CUPRA" };
  const cle = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9()]/g, "");
  const moteur = (m) => {
    const t = String(m).replace(/,?\s*(?:environ\s*)?\d[\d\s]*\s*ch\b.*$/i, "").trim();
    if (/^électrique|^electrique/i.test(t)) return "Électrique";
    const cc = t.match(/(\d{1,2}[.,]\d)\s*L\b/i);
    const plat = t.match(/flat[- ]?(\d+)|(\d+)\s*(?:cyl\.?|-?cylindres)?\s*à plat|\bF(\d+)\b|\bH(\d)\b|boxer\s*(\d+)/i);
    const vw = t.match(/\b([VW])[- ]?(\d{1,2})\b/i), l = t.match(/\b[LI](\d{1,2})\b/), cyl = t.match(/(\d+)\s*(?:cyl|-cylindres|cylindres)/i);
    const forme = plat ? "Flat " + plat.slice(1).find(Boolean) : vw ? vw[1].toUpperCase() + vw[2] : l ? "L" + l[1] : cyl ? (/en ligne/i.test(t) ? "L" + cyl[1] : cyl[1] + " cyl.") : "";
    if (!forme || !cc) return t;
    const extra = ["quadriturbo", "biturbo", "turbo", "compresseur", "hybride", "diesel"].filter((w, i, a) => new RegExp("\\b" + w, "i").test(t) && !(w === "turbo" && /(bi|quadri)turbo/i.test(t)));
    const code = (t.match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z]{2})[A-Z0-9]{3,10}\b/) || [])[0] || "";
    return [forme, cc[1].replace(".", ",") + " L", ...extra, code].filter(Boolean).join(" ");
  };
  const prod = (p) => {
    const t = String(p || "").trim();
    if (!t) return "";
    if (/^(série|production( de)? série|grande série)$/i.test(t)) return "Grande série";
    if (/^production limitée$/i.test(t)) return "Série limitée";
    const m = t.match(/^(~|≈|environ\s*)?(\d[\d\s\u202f\u00a0.]*)\s*(?:ex\.?|exemplaires)\s*(environ|prévus)?\.?$/i);
    if (!m) return t;
    return (m[1] || /environ/i.test(m[3] || "") ? "≈ " : "") + Number(m[2].replace(/\D/g, "")).toLocaleString("fr-FR") + " ex." + (/prévus/i.test(m[3] || "") ? " prévus" : "");
  };
  const vus = new Map();
  for (let i = 0; i < CARS_DB.length; i++) {
    const c = CARS_DB[i];
    c.marque = ALIAS[c.marque] || c.marque;
    if (c.moteur) c.moteur = moteur(c.moteur);
    c.prod = prod(c.prod);
    const k = c.marque + "|" + cle(c.modele), deja = vus.get(k);
    if (!deja) { vus.set(k, c); continue; }
    Object.keys(c).forEach((x) => { if (!deja[x] && c[x]) deja[x] = c[x]; });
    CARS_DB.splice(i--, 1);
  }
  if (typeof CAR_BRANDS !== "undefined") {
    const uniques = [...new Set(CAR_BRANDS.map((b) => ALIAS[b] || b))];
    CAR_BRANDS.splice(0, CAR_BRANDS.length, ...uniques);
  }
  try {
    const items = JSON.parse(localStorage.getItem("spotgarage_items"));
    if (Array.isArray(items) && items.some((x) => ALIAS[x.marque])) localStorage.setItem("spotgarage_items", JSON.stringify(items.map((x) => ({ ...x, marque: ALIAS[x.marque] || x.marque }))));
  } catch (e) {}
})();
