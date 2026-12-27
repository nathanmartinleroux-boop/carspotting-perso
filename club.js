/* Paddock - profil : niveau, badges, défis, séries, carte des spots, duel entre amis, carte à partager. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const nb = (n) => Number(n).toLocaleString("fr-FR");

/* ---------- Règles du jeu ---------- */
const RARETES = ["Commune", "Peu courante", "Rare", "Très rare", "Légendaire"], POINTS = [10, 25, 60, 150, 400];
const TEINTES = ["#8b93a1", "#3b82f6", "#8e6cef", "#e8a23a", "#e5484d"];
const rang = (i) => Math.max(0, RARETES.indexOf(rName(i)));
const cle = (i) => norm(i.marque + "|" + i.modele);
const infos = (i) => fiche(i) || i.db || {};
const chevaux = (i) => Number(infos(i).puissance) || 0;
const annee = (i) => Number(yearOf(i)) || 0;
const pays = (i) => infos(i).pays || PAYS[i.marque] || "";
const ville = (i) => String(i.lieu || "").split(",").pop().trim();
const holo = (i) => Math.abs(Math.imul(Number(i.id) % 1000003, 2654435761)) % 50 === 0;
let extras = {};
const superspot = (i) => (extras[i.id]?.length || 0) >= 2;
const chrono = () => [...store.items].sort((a, b) => (a.date + (a.heure || "") + a.id).localeCompare(b.date + (b.heure || "") + b.id));

/* Gain de chaque spot : rareté, triplé sur 3 photos, position et date lues dans la photo. Un modèle déjà vu rapporte un quart. */
function gains() {
  const vus = new Set(), m = new Map();
  chrono().forEach((i) => {
    let p = POINTS[rang(i)];
    if (vus.has(cle(i))) p = Math.round(p / 4); else vus.add(cle(i));
    if (superspot(i)) p *= 2;
    if (i.verif) p = Math.round(p * 1.1);
    if (holo(i)) p *= 2;
    m.set(i.id, p);
  });
  return m;
}
const semaine = (date) => { const d = new Date(date + "T12:00"); if (isNaN(d)) return ""; d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const DEFIS = [
  ["Spotter 3 voitures", 3, (s) => s.length],
  ["Spotter 5 voitures", 5, (s) => s.length],
  ["Découvrir 2 modèles jamais vus", 2, (s, avant) => new Set(s.map(cle).filter((k) => !avant.has(k))).size],
  ["Trouver une rare ou mieux", 1, (s) => s.filter((i) => rang(i) >= 2).length],
  ["Trouver 2 italiennes", 2, (s) => s.filter((i) => pays(i) === "Italie").length],
  ["Trouver 2 allemandes", 2, (s) => s.filter((i) => pays(i) === "Allemagne").length],
  ["Trouver une voiture d'avant 1995", 1, (s) => s.filter((i) => annee(i) && annee(i) < 1995).length],
  ["Trouver 400 ch ou plus", 1, (s) => s.filter((i) => chevaux(i) >= 400).length],
  ["Voir 3 marques différentes", 3, (s) => new Set(s.map((i) => i.marque)).size],
  ["Faire un superspot (3 photos)", 1, (s) => s.filter(superspot).length]
];
/* Trois défis par semaine, les mêmes pour tout le monde, sans rien à enregistrer. */
function defisDe(sem) {
  let h = 2166136261; for (const c of sem) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = DEFIS.map((_, k) => k), choisis = [];
  while (choisis.length < 3) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; choisis.push(pool.splice(h % pool.length, 1)[0]); }
  return choisis.map((k) => DEFIS[k]);
}
function bilanDefis() {
  const parSemaine = new Map(); chrono().forEach((i) => { const s = semaine(i.date); if (s) (parSemaine.get(s) || parSemaine.set(s, []).get(s)).push(i); });
  const avant = new Set(); let reussis = 0;
  const courant = semaine(aujourdhui()); let actuels = defisDe(courant).map(([t, but]) => ({ t, but, n: 0 }));
  [...parSemaine.keys()].sort().forEach((s) => {
    const spots = parSemaine.get(s), etats = defisDe(s).map(([t, but, compte]) => ({ t, but, n: Math.min(but, compte(spots, avant)) }));
    reussis += etats.filter((d) => d.n >= d.but).length; if (s === courant) actuels = etats;
    spots.forEach((i) => avant.add(cle(i)));
  });
  /* Semaines d'affilée avec au moins un spot, en remontant depuis celle-ci (ou la précédente). */
  let suite = 0; const d = new Date(courant + "T12:00"), iso = () => semaine(d.toISOString().slice(0, 10));
  if (!parSemaine.has(iso())) d.setDate(d.getDate() - 7);
  while (parSemaine.has(iso())) { suite++; d.setDate(d.getDate() - 7); }
  return { actuels, reussis, suite };
}
const niveauDe = (xp) => Math.min(100, Math.floor(Math.sqrt(xp / 25)) + 1);
const seuil = (n) => 25 * (n - 1) ** 2;
const TITRES = ["Curieux", "Observateur", "Spotter", "Traqueur", "Connaisseur", "Expert", "Chasseur d'exception", "Conservateur", "Maître collectionneur", "Légende"];
const titre = (n) => TITRES[Math.min(9, Math.floor((n - 1) / 10))];
function badges(suite) {
  const s = store.items, n = s.length, marques = new Set(s.map((i) => i.marque)).size, villes = new Set(s.map(ville).filter(Boolean)).size, nations = new Set(s.map(pays).filter(Boolean)).size;
  const c = (f) => s.filter(f).length;
  return [
    ["Premier spot", n, 1], ["Dix au garage", n, 10], ["Cinquante au garage", n, 50], ["Deux cent cinquante", n, 250],
    ["5 marques", marques, 5], ["25 marques", marques, 25], ["5 pays", nations, 5], ["5 villes", villes, 5],
    ["Première légendaire", c((i) => rang(i) === 4), 1], ["5 très rares ou mieux", c((i) => rang(i) >= 3), 5],
    ["Machine à remonter le temps", c((i) => annee(i) && annee(i) < 1975), 1], ["10 youngtimers", c((i) => annee(i) >= 1975 && annee(i) < 2000), 10],
    ["500 ch et plus", c((i) => chevaux(i) >= 500), 5], ["Mille chevaux", c((i) => chevaux(i) >= 1000), 1],
    ["Oiseau de nuit", c((i) => i.heure && (i.heure >= "22:00" || i.heure < "05:00")), 1], ["Superspot", c(superspot), 1],
    ["Carte holo", c(holo), 1], ["4 semaines d'affilée", suite, 4]
  ].map(([nom, v, but]) => ({ nom, v: Math.min(v, but), but }));
}
function profil() {
  const g = gains(), d = bilanDefis(), b = badges(d.suite);
  const xp = [...g.values()].reduce((a, x) => a + x, 0) + d.reussis * 100 + b.filter((x) => x.v >= x.but).length * 50;
  return { xp, niveau: niveauDe(xp), defis: d, badges: b, gains: g };
}

/* ---------- Écran Profil ---------- */
const panneau = $("club"), corps = $("club-corps"), onglets = panneau.querySelector(".segment");
let vue = "niveau";
const titreBloc = (t) => el("h3", "", t);
const jauge100 = (v, but) => { const p = el("progress"); p.max = but || 1; p.value = v; return p; };
const ligne = (nom, v, but, note) => { const l = el("div", "club-ligne" + (v >= but ? " fait" : "")); l.append(el("span", "", nom), el("b", "", note || `${v}/${but}`), jauge100(v, but)); return l; };
function vueNiveau() {
  const p = profil(), n = p.niveau, tete = el("div", "club-niveau");
  tete.append(el("strong", "", String(n)), el("div", "", ""));
  tete.lastChild.append(el("h2", "", titre(n)), el("p", "", n < 100 ? `${nb(p.xp)} XP, niveau ${n + 1} à ${nb(seuil(n + 1))}` : `${nb(p.xp)} XP, niveau maximal`), jauge100(n < 100 ? p.xp - seuil(n) : 1, n < 100 ? seuil(n + 1) - seuil(n) : 1));
  const defis = el("section", "viz"); defis.append(titreBloc("Défis de la semaine"));
  p.defis.actuels.forEach((d) => defis.append(ligne(d.t, d.n, d.but)));
  defis.append(el("p", "help", "100 XP par défi." + (p.defis.suite > 1 ? ` Série en cours : ${p.defis.suite} semaines.` : "")));
  const med = el("section", "viz"), obtenus = p.badges.filter((b) => b.v >= b.but).length, grille = el("div", "club-badges");
  med.append(titreBloc(`Badges ${obtenus}/${p.badges.length}`), grille);
  p.badges.forEach((b) => { const c = el("div", b.v >= b.but ? "fait" : ""); c.append(el("span", "", b.nom), el("small", "", b.v >= b.but ? "Obtenu" : `${b.v}/${b.but}`)); grille.append(c); });
  const regles = el("details", "viz"); regles.append(el("summary", "", "Comment gagner des XP"), el("p", "help", "Commune 10, peu courante 25, rare 60, très rare 150, légendaire 400. Modèle déjà au garage : un quart. 3 photos du même spot : double. Date et position lues dans la photo : +10 %. Une carte sur 50 est holo et compte double. Badge : 50 XP."));
  corps.replaceChildren(tete, defis, series(), med, regles);
}
/* Séries : les marques commencées et ce qu'il y manque. */
function series() {
  const s = el("section", "viz"); s.append(titreBloc("Séries à compléter"));
  const vus = new Map(); store.items.forEach((i) => { const c = findCar(i.marque, i.modele); if (c) (vus.get(c.marque) || vus.set(c.marque, new Set()).get(c.marque)).add(c.modele); });
  const tri = [...vus].map(([m, v]) => ({ m, v, tous: CARS_DB.filter((c) => c.marque === m) })).sort((a, b) => b.v.size / b.tous.length - a.v.size / a.tous.length).slice(0, 8);
  if (!tri.length) s.append(el("p", "help", "Spotte une voiture du catalogue pour ouvrir sa série."));
  tri.forEach(({ m, v, tous }) => {
    const d = el("details", "club-serie"), r = el("summary"); r.append(ligne(m, v.size, tous.length)); d.append(r);
    d.addEventListener("toggle", () => {
      if (!d.open || d.childElementCount > 1) return;
      const reste = tous.filter((c) => !v.has(c.modele)).sort((a, b) => (b.note || 0) - (a.note || 0)).slice(0, 12), rangee = el("div", "actions");
      reste.forEach((c) => rangee.append(bouton("puce", c.modele, () => ouvrirModele(c))));
      d.append(el("p", "help", "Les plus rares qu'il te manque :"), rangee);
    });
    s.append(d);
  });
  return s;
}

/* ---------- Carte des spots (les positions restent sur le téléphone et dans ta sauvegarde) ---------- */
const bonGps = (g) => Array.isArray(g) && g.length === 2 && g.every(Number.isFinite) && Math.abs(g[0]) <= 90 && Math.abs(g[1]) <= 180;
let leaflet;
const chargerCarte = () => leaflet || (leaflet = new Promise((ok, ko) => {
  const l = el("link"); l.rel = "stylesheet"; l.href = "vendor/leaflet.css";
  const s = el("script"); s.src = "vendor/leaflet.js"; s.onload = ok; s.onerror = () => { leaflet = null; ko(new Error("carte indisponible")); };
  document.head.append(l, s);
}));
let carte;
async function vueCarte() {
  const boite = el("div", "club-carte"), etat = el("p", "help"), actions = el("div", "actions");
  etat.setAttribute("role", "status"); corps.replaceChildren(boite, etat, actions);
  const places = store.items.filter((i) => bonGps(i.gps)), aPlacer = store.items.filter((i) => !bonGps(i.gps) && i.lieu);
  etat.textContent = `${places.length} spot(s) sur la carte.` + (places.length ? "" : " La position est lue dans la photo, ou ajoutée avec « Ma position » au moment du spot.");
  if (aPlacer.length) {
    const b = bouton("puce", `Placer ${aPlacer.length} spot(s) d'après leur lieu`, async () => {
      b.disabled = true; let n = 0; const connus = new Map();
      for (const i of aPlacer) {
        if (!b.isConnected) break;
        etat.textContent = `Recherche ${++n}/${aPlacer.length}…`;
        try {
          if (!connus.has(i.lieu)) {
            const r = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=" + encodeURIComponent(i.lieu))).json();
            connus.set(i.lieu, r[0] ? [+Number(r[0].lat).toFixed(4), +Number(r[0].lon).toFixed(4)] : null);
            await new Promise((ok) => setTimeout(ok, 1100)); /* une requête par seconde : règle du service */
          }
          if (bonGps(connus.get(i.lieu))) i.gps = connus.get(i.lieu);
        } catch (e) {}
      }
      save(); if (b.isConnected) vueCarte();
    });
    actions.append(b);
  }
  try {
    await chargerCarte(); if (!boite.isConnected) return;
    carte?.remove(); carte = L.map(boite, { zoomControl: false }).setView([46.6, 2.4], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(carte);
    const points = places.map((i) => {
      const bulle = el("div"); bulle.append(el("b", "", `${i.marque} ${i.modele}`), el("br"), document.createTextNode(dateFr(i.date)), el("br"), bouton("puce", "Voir", () => openDetail(i.id)));
      L.circleMarker(i.gps, { radius: 8, color: "#fff", weight: 2, fillColor: TEINTES[rang(i)], fillOpacity: 1 }).bindPopup(bulle).addTo(carte);
      return i.gps;
    });
    if (points.length) carte.fitBounds(points, { padding: [30, 30], maxZoom: 14 });
  } catch (e) { etat.textContent = "La carte a besoin d'une connexion."; }
}

/* ---------- Duel entre amis : un lien, sans serveur ni compte. ---------- */
const AMIS = "paddock_amis", PSEUDO = "paddock_pseudo";
const entier = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const nettoyer = (a) => a && typeof a.p === "string" ? { p: a.p.replace(/[<>"'`]/g, "").trim().slice(0, 24) || "Sans nom", x: entier(a.x, 1e8), n: entier(a.n, 1e6), m: entier(a.m, 1e4), b: entier(a.b, 99), l: entier(a.l, 1e6), t: String(a.t || "").replace(/[<>"`]/g, "").slice(0, 80), d: /^\d{4}-\d\d-\d\d$/.test(a.d) ? a.d : "" } : null;
function moi() {
  const p = profil(), top = [...store.items].sort((a, b) => noteOf(b) - noteOf(a))[0];
  return { p: lire(PSEUDO, "") || lire("spotgarage_profil", {}).name?.split(" ")[0] || "Moi", x: p.xp, n: store.items.length, m: new Set(store.items.map((i) => i.marque)).size, b: p.badges.filter((b) => b.v >= b.but).length, l: store.items.filter((i) => rang(i) === 4).length, t: top ? `${top.marque} ${top.modele}` : "", d: aujourdhui() };
}
const coder = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decoder = (t) => { try { if (t.length > 2000) return null; return nettoyer(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))))); } catch (e) { return null; } };
function ajouterAmi(texte) {
  const a = decoder((String(texte).match(/#duel=([\w-]+)/) || [])[1] || ""); if (!a) return null;
  ecrire(AMIS, [a, ...lire(AMIS, []).filter((x) => x.p !== a.p)].slice(0, 30)); return a;
}
function vueAmis() {
  const pseudo = el("input"); pseudo.type = "text"; pseudo.maxLength = 24; pseudo.value = moi().p; pseudo.setAttribute("aria-label", "Ton pseudo"); pseudo.onchange = () => { ecrire(PSEUDO, pseudo.value.trim()); vueAmis(); };
  const etat = el("p", "help"); etat.setAttribute("role", "status");
  const envoyer = bouton("puce", "Envoyer mon profil", async () => {
    const url = location.origin + location.pathname + "#duel=" + coder(moi());
    try { if (navigator.share) await navigator.share({ title: "Duel Paddock", url }); else { await navigator.clipboard.writeText(url); etat.textContent = "Lien copié."; } } catch (e) { if (e.name !== "AbortError") etat.textContent = url; }
  });
  const colle = el("input"); colle.type = "text"; colle.placeholder = "Coller le lien d'un ami"; colle.setAttribute("aria-label", "Lien d'un ami");
  colle.oninput = () => { if (ajouterAmi(colle.value)) vueAmis(); };
  const liste = el("ol", "club-rang"), amis = lire(AMIS, []).map(nettoyer).filter(Boolean);
  [{ ...moi(), moi: true }, ...amis].sort((a, b) => b.x - a.x).forEach((a) => {
    const li = el("li", a.moi ? "moi" : ""), t = el("div");
    t.append(el("b", "", a.p), el("small", "", `Niveau ${niveauDe(a.x)}, ${a.n} spots, ${a.m} marques, ${a.b} badges, ${a.l} légendaires`), el("small", "", a.t ? "Plus rare : " + a.t : ""));
    li.append(t, el("strong", "", nb(a.x) + " XP"));
    if (!a.moi) li.append(bouton("puce", "✕", () => { ecrire(AMIS, lire(AMIS, []).filter((x) => x.p !== a.p)); vueAmis(); }));
    liste.append(li);
  });
  const h = el("div", "club-amis"); h.append(pseudo, envoyer, colle, etat);
  corps.replaceChildren(h, liste, el("p", "help", "Le lien contient ton pseudo, tes totaux et ta voiture la plus rare. Ni photos, ni lieux, ni plaques. Les chiffres sont ceux déclarés par chacun."));
}
async function rendre() {
  onglets.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.club === vue));
  try { extras = (await window.SGVitrines.exporter()).photos; } catch (e) { extras = {}; }
  if (vue === "niveau") vueNiveau(); else if (vue === "carte") vueCarte(); else vueAmis();
}
onglets.onclick = (e) => { const b = e.target.closest("[data-club]"); if (b) { vue = b.dataset.club; rendre(); } };
document.querySelector('.tab[data-tab="club"]').addEventListener("click", rendre);
const recevoir = () => {
  if (!location.hash.startsWith("#duel=")) return;
  const a = ajouterAmi(location.hash); history.replaceState(null, "", location.pathname + location.search);
  if (a) { vue = "amis"; document.querySelector('.tab[data-tab="club"]').click(); }
};
addEventListener("hashchange", recevoir); recevoir();

/* ---------- Position au moment du spot ---------- */
const ici = bouton("puce club-ici", "Ma position", () => {
  if (!navigator.geolocation) return;
  ici.textContent = "Recherche…";
  navigator.geolocation.getCurrentPosition((p) => { window.spotGps = [+p.coords.latitude.toFixed(4), +p.coords.longitude.toFixed(4)]; ici.textContent = "Position ajoutée"; },
    () => { ici.textContent = "Position refusée"; }, { enableHighAccuracy: true, timeout: 10000 });
});
$("lieu-src").before(ici);
let dernier = store.items[0]?.id;
$("form").addEventListener("submit", () => {
  ici.textContent = "Ma position";
  const i = store.items[0]; if (!i || i.id === dernier) return; dernier = i.id;
  document.querySelector(".fete > div")?.append(el("p", "n", `+${gains().get(i.id)} XP${holo(i) ? ", carte holo" : ""}`));
});

/* ---------- Carte à partager, avec floutage de plaque ---------- */
const score = (i) => Math.min(100, (noteOf(i) || rang(i) * 2 + 1) * 8 + Math.min(10, Math.round(chevaux(i) / 100)) + Math.min(10, Math.round(Math.log10(Math.max(1, (priceOf(i) || 1) / 1000)) * 3)));
window.SGPartager = async (i) => {
  const c = el("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d"), zones = [];
  let im = null, k = 1, dx = 0, dy = 0;
  if (i.photo) { im = new Image(); im.src = i.photo; try { await im.decode(); k = Math.max(1080 / im.width, 1350 / im.height); dx = (1080 - im.width * k) / 2; dy = (1350 - im.height * k) / 2; } catch (e) { im = null; } }
  const petit = el("canvas"), teinte = TEINTES[rang(i)], f = infos(i);
  function peindre() {
    x.fillStyle = "#000"; x.fillRect(0, 0, 1080, 1350);
    if (im) x.drawImage(im, dx, dy, im.width * k, im.height * k);
    zones.forEach(([zx, zy, w, h]) => {
      petit.width = 8; petit.height = Math.max(2, Math.round(8 * h / w));
      petit.getContext("2d").drawImage(c, zx, zy, w, h, 0, 0, petit.width, petit.height);
      x.imageSmoothingEnabled = false; x.drawImage(petit, zx, zy, w, h); x.imageSmoothingEnabled = true;
    });
    const g = x.createLinearGradient(0, 700, 0, 1350); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.55, "rgba(0,0,0,.9)"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 700, 1080, 650);
    let bord = teinte;
    if (holo(i)) { bord = x.createLinearGradient(0, 0, 1080, 1350); ["#ff7ad9", "#7afcff", "#fff59e", "#9d8cff", "#ff7ad9"].forEach((t, n) => bord.addColorStop(n / 4, t)); }
    x.strokeStyle = bord; x.lineWidth = 18; x.strokeRect(9, 9, 1062, 1332);
    const texte = (t, px, y, taille, couleur, large = 950) => { let s = taille; do { x.font = "300 " + s + "px Inter, sans-serif"; s -= 2; } while (x.measureText(t).width > large && s > 20); x.fillStyle = couleur; x.fillText(t, px, y); };
    texte(i.marque, 64, 950, 46, "#c7c7cc"); texte(i.modele, 64, 1032, 82, "#fff");
    texte(rName(i) + (i.verif ? " ✓ vérifié" : ""), 64, 1090, 34, teinte);
    [["score", score(i)], ["ch", chevaux(i) || "—"], ["km/h", f.vmax || "—"], ["0-100", f.zero100 ? f.zero100 + " s" : "—"]].forEach(([l, v], n) => { texte(String(v), 64 + n * 245, 1185, 62, "#fff", 220); texte(l, 64 + n * 245, 1225, 26, "#8e8e93", 220); });
    texte([dateFr(i.date), ville(i)].filter(Boolean).join(", "), 64, 1300, 30, "#a1a1a6", 700); texte("Paddock", 900, 1300, 30, "#8e8e93", 140);
  }
  peindre();
  const ecran = el("div", "serie club-partage"); ecran.setAttribute("role", "dialog"); ecran.setAttribute("aria-label", "Partager ma carte");
  const tete = el("header"); tete.append(el("h2", "", "Ma carte"), bouton("puce", "Fermer", () => ecran.remove()));
  const aide = el("p", "help", im ? "Entoure une plaque du doigt, d'un coin à l'autre, pour la flouter." : ""); aide.setAttribute("role", "status");
  const ajouterZone = (zx, zy, w, h) => { zones.push([Math.max(0, zx), Math.max(0, zy), w, h]); peindre(); };
  /* Un toucher floute un rectangle standard ; un glissé dessine le rectangle à la taille de la plaque. */
  const point = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 1080 / r.width, (e.clientY - r.top) * 1350 / r.height]; };
  let debut;
  c.onpointerdown = (e) => { debut = point(e); c.setPointerCapture?.(e.pointerId); };
  c.onpointerup = (e) => {
    if (!im || !debut) return;
    const [ax, ay] = debut, [bx, by] = point(e), w = Math.abs(bx - ax), h = Math.abs(by - ay); debut = null;
    if (w > 30 && h > 15) ajouterZone(Math.min(ax, bx), Math.min(ay, by), w, h); else ajouterZone(ax - 110, ay - 40, 220, 80);
  };
  const actions = el("div", "actions");
  if (im) actions.append(bouton("puce", "Annuler le flou", () => { zones.pop(); peindre(); }));
  if (im && GEM_KEY() && i.photo.startsWith("data:")) {
    const auto = bouton("puce", "Détecter les plaques", async () => {
      auto.disabled = true; aide.textContent = "Recherche des plaques…";
      try {
        const r = await askGemini([{ text: 'Repère toutes les plaques d\'immatriculation visibles. Réponds en JSON : {"plates":[[ymin,xmin,ymax,xmax]]} avec des valeurs de 0 à 1000.' }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(i.photo, 1280) } }], GEM_KEY());
        const l = (Array.isArray(r?.plates) ? r.plates : []).filter((p) => Array.isArray(p) && p.length === 4 && p.every(Number.isFinite)).slice(0, 8);
        l.forEach(([y1, x1, y2, x2]) => ajouterZone(dx + x1 / 1000 * im.width * k - 6, dy + y1 / 1000 * im.height * k - 6, (x2 - x1) / 1000 * im.width * k + 12, (y2 - y1) / 1000 * im.height * k + 12));
        aide.textContent = l.length ? "Vérifie l'image avant de partager." : "Aucune plaque trouvée : touche l'image si tu en vois une.";
      } catch (e) { aide.textContent = "Détection impossible : " + e.message; }
      auto.disabled = false;
    });
    actions.append(auto);
  }
  const envoyer = bouton("serie-valider", "Partager", async () => {
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", .9)), file = new File([blob], "spot.jpg", { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "spot.jpg"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  ecran.append(tete, c, aide, actions, envoyer); document.body.append(ecran);
};
})();
