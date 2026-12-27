/* Paddock - trophées, niveaux, défis, séries, arène (duel du jour et amis), carte à partager. */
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
const pays = paysDe;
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
  /* Chaque trophée a trois paliers : bronze, argent, or. */
  return [
    ["Garage", "Spots enregistrés", n, [1, 50, 250]], ["Marques", "Marques différentes", marques, [5, 15, 30]], ["Globe", "Pays d'origine", nations, [3, 6, 10]],
    ["Itinérant", "Villes différentes", villes, [3, 10, 25]], ["Chasseur", "Très rares ou légendaires", c((i) => rang(i) >= 3), [1, 10, 40]],
    ["Légendes", "Légendaires", c((i) => rang(i) === 4), [1, 5, 15]], ["Historien", "Voitures d'avant 1990", c((i) => annee(i) && annee(i) < 1990), [1, 10, 30]],
    ["Puissance", "Voitures de 500 ch et plus", c((i) => chevaux(i) >= 500), [1, 15, 60]], ["Noctambule", "Spots de nuit", c((i) => i.heure && (i.heure >= "22:00" || i.heure < "05:00")), [1, 10, 30]],
    ["Photographe", "Superspots (3 photos)", c(superspot), [1, 10, 30]], ["Holographe", "Cartes holo", c(holo), [1, 3, 10]], ["Assidu", "Semaines d'affilée", suite, [2, 8, 26]]
  ].map(([nom, quoi, v, paliers]) => ({ nom, quoi, v, paliers, palier: paliers.filter((p) => v >= p).length, but: paliers.find((p) => v < p) || paliers[2] }));
}
function profil() {
  const g = gains(), d = bilanDefis(), b = badges(d.suite);
  const xp = [...g.values()].reduce((a, x) => a + x, 0) + d.reussis * 100 + b.reduce((a, x) => a + x.palier, 0) * 50;
  return { xp, niveau: niveauDe(xp), defis: d, badges: b, gains: g };
}

/* ---------- Écran Profil ---------- */
const corps = $("club-corps"), arene = $("arene-corps");
const titreBloc = (t) => el("h3", "", t);
const jauge100 = (v, but) => { const p = el("progress"); p.max = but || 1; p.value = v; return p; };
const ligne = (nom, v, but, note) => { const l = el("div", "club-ligne" + (v >= but ? " fait" : "")); l.append(el("span", "", nom), el("b", "", note || `${v}/${but}`), jauge100(v, but)); return l; };
/* Médaille dessinée : ruban, disque et un à trois chevrons selon le palier. */
function medaille(palier) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", "0 0 48 56"); svg.setAttribute("aria-hidden", "true");
  const trait = (d, cls) => { const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); p.setAttribute("class", cls); svg.append(p); };
  trait("M12 0h9l7 17h-9zM36 0h-9l-7 17h9z", "ruban");
  trait("M24 13l19 11v21L24 56 5 45V24z", "disque");
  for (let k = 0; k < Math.max(1, palier); k++) trait(`M16 ${(palier < 2 ? 37 : palier === 2 ? 34 : 31) + k * 6}l8-5 8 5`, "chevron");
  return svg;
}
function vueNiveau() {
  const p = profil(), n = p.niveau, tete = el("div", "club-niveau");
  tete.append(el("strong", "", String(n)), el("div", "", ""));
  tete.lastChild.append(el("h2", "", titre(n)), el("p", "", n < 100 ? `${nb(p.xp)} XP, niveau ${n + 1} à ${nb(seuil(n + 1))}` : `${nb(p.xp)} XP, niveau maximal`), jauge100(n < 100 ? p.xp - seuil(n) : 1, n < 100 ? seuil(n + 1) - seuil(n) : 1));
  const defis = el("section", "viz"); defis.append(titreBloc("Défis de la semaine"));
  p.defis.actuels.forEach((d) => defis.append(ligne(d.t, d.n, d.but)));
  defis.append(el("p", "help", "100 XP par défi." + (p.defis.suite > 1 ? ` Série en cours : ${p.defis.suite} semaines.` : "")));
  const med = el("section", "viz"), grille = el("div", "trophees"), note = el("p", "trophee-note"), PALIERS = ["À débloquer", "Bronze", "Argent", "Or"];
  note.setAttribute("role", "status"); note.textContent = "Touche un trophée pour voir ce qu'il demande.";
  med.append(titreBloc(`Trophées ${p.badges.reduce((a, b) => a + b.palier, 0)}/${p.badges.length * 3}`), grille, note);
  [...p.badges].sort((a, b) => b.palier - a.palier || b.v / b.but - a.v / a.but).forEach((b) => {
    const c = bouton("trophee p" + b.palier, "", () => {
      grille.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === c));
      note.textContent = `${b.nom} : ${b.quoi.toLowerCase()}. Paliers ${b.paliers.join(", ")}. 50 XP par palier.`; c.after(note);
    });
    const barre = el("progress"); barre.max = b.but; barre.value = Math.min(b.v, b.but);
    c.append(medaille(b.palier), el("span", "", b.nom), el("em", "", b.quoi), barre, el("small", "", b.palier === 3 ? "Or obtenu" : `${b.v}/${b.but} pour ${PALIERS[b.palier + 1].toLowerCase()}`));
    grille.append(c);
  });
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

/* ---------- Duel entre amis : un lien, sans serveur ni compte. ---------- */
const AMIS = "paddock_amis", PSEUDO = "paddock_pseudo";
const entier = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const nettoyer = (a) => a && typeof a.p === "string" ? { p: a.p.replace(/[<>"'`]/g, "").trim().slice(0, 24) || "Sans nom", x: entier(a.x, 1e8), n: entier(a.n, 1e6), m: entier(a.m, 1e4), b: entier(a.b, 99), l: entier(a.l, 1e6), t: String(a.t || "").replace(/[<>"`]/g, "").slice(0, 80), d: /^\d{4}-\d\d-\d\d$/.test(a.d) ? a.d : "", j: entier(a.j, 1e5) } : null;
function moi() {
  const p = profil(), top = [...store.items].sort((a, b) => noteOf(b) - noteOf(a))[0];
  return { p: lire(PSEUDO, "") || lire("spotgarage_profil", {}).name?.split(" ")[0] || "Moi", x: p.xp, n: store.items.length, m: new Set(store.items.map((i) => i.marque)).size, b: p.badges.reduce((a, b) => a + b.palier, 0), l: store.items.filter((i) => rang(i) === 4).length, t: top ? `${top.marque} ${top.modele}` : "", j: duJour().pts, d: aujourdhui() };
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
    t.append(el("b", "", a.p), el("small", "duel-ami", a.d === aujourdhui() ? `Duel du jour : ${nb(a.j)} points` : "Pas encore de score aujourd'hui"), el("small", "", `Niveau ${niveauDe(a.x)}, ${a.n} spots, ${a.m} marques, ${a.b} badges, ${a.l} légendaires`), el("small", "", a.t ? "Plus rare : " + a.t : ""));
    li.append(t, el("strong", "", nb(a.x) + " XP"));
    if (!a.moi) li.append(bouton("puce", "✕", () => { ecrire(AMIS, lire(AMIS, []).filter((x) => x.p !== a.p)); vueAmis(); }));
    liste.append(li);
  });
  const h = el("div", "club-amis"); h.append(pseudo, envoyer, colle, etat);
  arene.replaceChildren(vueDuel(), el("h3", "arene-titre", "Classement entre amis"), h, liste, el("p", "help", "Le lien contient ton pseudo, tes totaux et ta voiture la plus rare. Ni photos, ni lieux, ni plaques. Les chiffres sont ceux déclarés par chacun."));
}
const lireExtras = async () => { try { extras = (await window.SGVitrines.exporter()).photos; } catch (e) { extras = {}; } };
window.SGGains = async () => { await lireExtras(); return gains(); };

/* Duel du jour : les cinq meilleurs spots de la journée. Spotter plus ne suffit pas, il faut spotter mieux. */
const duJour = () => { const g = gains(), d = aujourdhui(), l = store.items.filter((i) => i.date === d).sort((a, b) => g.get(b.id) - g.get(a.id)).slice(0, 5); return { l, pts: l.reduce((a, i) => a + g.get(i.id), 0), g }; };
let minuteur;
function vueDuel() {
  const { l, pts, g } = duJour(), bloc = el("section", "duel"), reste = el("p", "duel-reste"), cases = el("div", "duel-cases");
  const tic = () => { if (!reste.isConnected) return clearInterval(minuteur); const f = new Date(); f.setHours(24, 0, 0, 0); const s = Math.max(0, f - Date.now()) / 1000; reste.textContent = `Fin dans ${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}`; };
  for (let k = 0; k < 5; k++) {
    const i = l[k], c = bouton(i ? "plein" : "", "", () => i ? openDetail(i.id) : $("btn-spot").click());
    if (i) { if (i.photo) { const im = el("img"); im.src = i.photo; im.alt = ""; c.append(im); } c.append(el("b", "", String(g.get(i.id)))); c.setAttribute("aria-label", `${i.marque} ${i.modele}, ${g.get(i.id)} points`); }
    else { c.append(el("b", "", "+")); c.setAttribute("aria-label", "Ajouter un spot"); }
    cases.append(c);
  }
  const score = el("p", "duel-score"); score.append(el("strong", "", nb(pts)), el("span", "", "points aujourd'hui"));
  bloc.append(el("h2", "", "Duel du jour"), reste, score, cases, el("p", "help", "Tes cinq meilleurs spots de la journée comptent. Envoie ton profil à un ami pour comparer."));
  clearInterval(minuteur); minuteur = setInterval(tic, 30000); setTimeout(tic, 0);
  return bloc;
}
async function rendre(nom) {
  await lireExtras();
  if (nom === "club") vueNiveau(); else vueAmis();
}
document.addEventListener("sg:onglet", (e) => { if (e.detail === "club" || e.detail === "arene") rendre(e.detail); });
const recevoir = () => {
  if (!location.hash.startsWith("#duel=")) return;
  const a = ajouterAmi(location.hash); history.replaceState(null, "", location.pathname + location.search);
  if (a) switchTab("arene");
};
addEventListener("hashchange", recevoir); setTimeout(recevoir);

/* Montée de niveau : on le fête une fois, après l'enregistrement d'un spot. */
let dernierNiveau;
lireExtras().then(() => { dernierNiveau = profil().niveau; });
$("form").addEventListener("submit", () => setTimeout(() => {
  const n = profil().niveau; if (!dernierNiveau || n <= dernierNiveau) { dernierNiveau = n; return; }
  dernierNiveau = n;
  const v = el("div", "niveau-sup"); v.setAttribute("role", "status");
  v.append(el("small", "", "Niveau supérieur"), el("strong", "", String(n)), el("b", "", titre(n)));
  v.onclick = () => v.remove(); document.body.append(v); setTimeout(() => v.remove(), 3500);
}, 2600));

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
