/* SpotGarage - vitrines, photos multiples par spot, regroupement des modèles identiques. */
(() => {
const grid = $("grid"), IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { alert("Stockage plein."); return false; } };
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const spot = (id) => store.items.find((i) => i.id === id);
const nom = (i) => i.marque + " " + i.modele;
  // Regroupement : une version (« XM Label ») rejoint son modèle du catalogue (« XM »).
  const cleModele = (i) => {
    const m = String(i.modele).replace(/\s*\([^)]*\)/g, "").trim(), connu = findCar(i.marque, m);
    if (connu && !connu.minimal) return norm(i.marque + " " + connu.modele);
    const mots = norm(m).split(/\s+/);
    for (let n = mots.length - 1; n > 0; n--) { const c = findCar(i.marque, mots.slice(0, n).join(" ")); if (c && !c.minimal) return norm(i.marque + " " + c.modele); }
    return norm(i.marque + " " + m);
  };
const vignette = (i) => { if (!i.photo) { const s = el("span", "vig"); s.innerHTML = silhouetteDe(i); return s; } const im = el("img", "vig"); im.src = i.photo; im.alt = ""; return im; };
const ouvrirFeuille = (titre, sous) => { const c = $("detail-body"); c.replaceChildren(el("h2", "d-title", titre), el("p", "d-sub", sous || "")); $("detail").classList.remove("hidden"); $("detail").querySelector(".modal-content").scrollTop = 0; return c; };
const fermer = () => $("detail").classList.add("hidden");

/* ---------- Photos supplémentaires (IndexedDB) ---------- */
let db;
const base = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open("spotgarage-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("p"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
const acces = async (mode, agir) => { const d = await base(); return new Promise((ok, ko) => { const t = d.transaction("p", mode), r = agir(t.objectStore("p")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); }); };
const autres = (id) => acces("readonly", (s) => s.get(id)).then((v) => v || []).catch(() => []);
const garder = (id, v) => acces("readwrite", (s) => v.length ? s.put(v, id) : s.delete(id));
async function reduire(source, max) {
  const im = new Image(), url = typeof source === "string" ? source : URL.createObjectURL(source); im.src = url;
  try { await im.decode(); } finally { if (url !== source) URL.revokeObjectURL(url); }
  const k = Math.min(1, max / Math.max(im.width, im.height)), c = el("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .86);
}
const choix = el("input"); choix.type = "file"; choix.accept = "image/*"; choix.multiple = true; choix.hidden = true; document.body.appendChild(choix);
let cible = null;
choix.onchange = async () => {
  const fichiers = [...choix.files]; choix.value = ""; const i = spot(cible); if (!i || !fichiers.length) return;
  try {
    const liste = await autres(i.id);
    for (const f of fichiers) liste.push(await reduire(f, 1600));
    if (!i.photo) { const premiere = await reduire(liste.shift(), 1024); i.photo = premiere; if (!save()) i.photo = null; }
    await garder(i.id, liste); renderGrid(); rouvrir(i.id);
  } catch (e) { alert("Impossible d'ajouter cette photo."); }
};
async function bande(i) {
  const titre = $("detail-body").querySelector(".d-title"), liste = await autres(i.id); if (!titre || !titre.isConnected) return;
  const zone = el("div", "photos"), rang = el("div", "rang-photos"), actions = el("div", "actions"), main = $("detail-body").querySelector("img.main");
  const toutes = [i.photo, ...liste].filter(Boolean);
  toutes.forEach((src, n) => {
    const b = bouton("mini", "", () => {
      rang.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); b.classList.add("on"); actions.replaceChildren();
      if (main) { main.src = src; main.classList.remove("detoure"); }
      if (src === i.photo) return;
      const k = liste.indexOf(src);
      actions.append(
        bouton("puce", "Mettre en couverture", async () => {
          const ancienne = i.photo; i.photo = await reduire(src, 1600);
          if (!save()) { i.photo = ancienne; return; }
          liste[k] = ancienne; await garder(i.id, liste); document.dispatchEvent(new CustomEvent("couverture", { detail: i.id })); renderGrid(); rouvrir(i.id);
        }),
        bouton("puce", "Retirer cette photo", async () => { if (!confirm("Retirer cette photo ?")) return; liste.splice(k, 1); await garder(i.id, liste); renderGrid(); rouvrir(i.id); }));
    });
    const im = el("img"); im.src = src; im.alt = "Photo " + (n + 1); b.append(im); if (!n) b.classList.add("on"); rang.append(b);
  });
  rang.append(bouton("mini plus", "+ Photo", () => { cible = i.id; choix.click(); }));
  zone.append(rang, actions); titre.before(zone);
}

/* ---------- Vitrines ---------- */
let vitrines = lire("spotgarage_vitrines", []).filter((v) => v && Array.isArray(v.spots)), courante = null, grouper = lire("spotgarage_grouper", true), direct = false;
const enregistrer = () => ecrire("spotgarage_vitrines", vitrines);
const barre = el("div", "vitrines"), outils = el("div", "actions vitrine-outils");
$("liste").querySelector(".section-head").after(barre, outils);
const vide = el("p", "empty", "Cette vitrine est vide. Touche « Choisir les spots »."); vide.hidden = true; grid.before(vide);
const puceGroupe = bouton("puce", "Grouper", () => { grouper = !grouper; ecrire("spotgarage_grouper", grouper); ranger(); });
$("liste").querySelector(".outils .puces").prepend(puceGroupe);
function barreVitrines() {
  const v = vitrines.find((x) => x.id === courante) || null; if (!v) courante = null;
  const choisir = (id) => () => { courante = id; renderGrid(); };
  const tout = bouton("puce", "Tous les spots", choisir(null)); tout.setAttribute("aria-pressed", !v);
  barre.replaceChildren(tout, ...vitrines.map((x) => { const b = bouton("puce", x.nom + " (" + x.spots.filter(spot).length + ")", choisir(x.id)); b.setAttribute("aria-pressed", x === v); return b; }),
    bouton("puce", "+ Vitrine", () => {
      const n = (prompt("Nom de la vitrine") || "").trim().slice(0, 40); if (!n) return;
      const neuve = { id: Date.now(), nom: n, spots: [] }; vitrines.push(neuve); enregistrer(); courante = neuve.id; renderGrid(); selection(neuve);
    }));
  outils.replaceChildren(); if (!v) return;
  outils.append(bouton("puce", "Choisir les spots", () => selection(v)),
    bouton("puce", "Renommer", () => { const n = (prompt("Nom de la vitrine", v.nom) || "").trim().slice(0, 40); if (n) { v.nom = n; enregistrer(); barreVitrines(); } }),
    bouton("puce", "Supprimer la vitrine", () => { if (!confirm("Supprimer la vitrine « " + v.nom + " » ? Les spots sont conservés.")) return; vitrines = vitrines.filter((x) => x !== v); enregistrer(); renderGrid(); }));
}
const basculer = (v, id, oui) => { v.spots = v.spots.filter((x) => x !== id); if (oui) v.spots.push(id); enregistrer(); };
function selection(v) {
  const c = ouvrirFeuille(v.nom, "Coche les spots à exposer.");
  store.items.forEach((i) => {
    const l = el("label", "ligne"), t = el("span", "texte"), b = el("input"); b.type = "checkbox"; b.checked = v.spots.includes(i.id);
    b.onchange = () => { basculer(v, i.id, b.checked); renderGrid(); };
    t.append(el("b", "", nom(i)), el("small", "", [dateFr(i.date), i.lieu].filter(Boolean).join(", "))); l.append(vignette(i), t, b); c.append(l);
  });
  c.append(bouton("mini-btn", "Terminé", fermer));
}

/* ---------- Rangement de la grille : vitrine et groupes ---------- */
const groupes = new Map();
function ranger() {
  barreVitrines(); groupes.clear(); puceGroupe.setAttribute("aria-pressed", grouper);
  const v = vitrines.find((x) => x.id === courante), favs = grid.classList.contains("favs");
  let visibles = 0;
  grid.querySelectorAll(".spot-card").forEach((c) => {
    const i = spot(Number(c.dataset.id)); if (!i) return;
    c.classList.remove("cache", "groupe"); c.querySelector(".nb")?.remove(); delete c.dataset.groupe;
    if ((v && !v.spots.includes(i.id)) || (favs && !i.fav)) { c.classList.add("cache"); return; }
    visibles++;
    const cle = cleModele(i), g = groupes.get(cle);
    if (grouper && g) { g.ids.push(i.id); c.classList.add("cache"); } else groupes.set(grouper ? cle : i.id, { tete: c, ids: [i.id] });
  });
  groupes.forEach((g, cle) => {
    if (g.ids.length > 1) { g.tete.classList.add("groupe"); g.tete.dataset.groupe = cle; g.tete.append(el("span", "nb", g.ids.length + " spots")); }
    else autres(g.ids[0]).then((l) => { if (l.length && g.tete.isConnected && !g.tete.querySelector(".nb")) g.tete.append(el("span", "nb", l.length + 1 + " photos")); });
  });
  vide.hidden = !v || visibles > 0;
}
new MutationObserver(ranger).observe(grid, { childList: true });
$("b-fav").addEventListener("click", ranger);
const rouvrir = (id) => { const c = grid.querySelector(`.spot-card[data-id="${Number(id)}"]`); if (!c) return; direct = true; c.click(); direct = false; };
grid.addEventListener("click", (e) => {
  const c = e.target.closest(".spot-card"); if (direct || !c || !c.dataset.groupe) return;
  e.stopPropagation();
  const g = groupes.get(c.dataset.groupe), liste = g.ids.map(spot).filter(Boolean), f = ouvrirFeuille(liste.map(nom).sort((a, b) => a.length - b.length)[0], liste.length + " spots de ce modèle");
  liste.forEach((i) => {
    const l = bouton("ligne", "", () => rouvrir(i.id)), t = el("span", "texte");
    t.append(el("b", "", [dateFr(i.date), i.heure].filter(Boolean).join(" à ") || "Date non précisée"), el("small", "", [i.modele, i.lieu || "Lieu non précisé"].join(", "))); l.append(vignette(i), t); f.append(l);
  });
}, true);
/* Sur la fiche d'un spot : ses photos et ses vitrines. */
grid.addEventListener("click", (e) => {
  const c = e.target.closest(".spot-card"), i = c && spot(Number(c.dataset.id)); if (!i) return;
  bande(i);
  if (vitrines.length) {
    const rang = el("div", "actions");
    vitrines.forEach((v) => { const b = bouton("puce", v.nom, () => { const oui = !v.spots.includes(i.id); basculer(v, i.id, oui); b.setAttribute("aria-pressed", oui); ranger(); }); b.setAttribute("aria-pressed", v.spots.includes(i.id)); rang.append(b); });
    $("btn-del")?.before(el("h3", "", "Vitrines"), rang);
  }
  $("btn-del")?.addEventListener("click", () => { if (spot(i.id)) return; garder(i.id, []).catch(() => {}); vitrines.forEach((v) => basculer(v, i.id, false)); barreVitrines(); });
});
ranger();

/* ---------- Sauvegarde ---------- */
window.SGVitrines = {
  async exporter() { const photos = {}; for (const i of store.items) { const l = await autres(i.id); if (l.length) photos[i.id] = l; } return { vitrines, photos }; },
  async importer(d, neufs) {
    for (const i of neufs) { const l = d.photos && d.photos[i.id]; if (Array.isArray(l)) await garder(i.id, l.filter((s) => typeof s === "string" && IMG.test(s))); }
    (Array.isArray(d.vitrines) ? d.vitrines : []).forEach((v) => {
      if (!v || !Number.isSafeInteger(v.id) || typeof v.nom !== "string" || !Array.isArray(v.spots) || vitrines.some((x) => x.id === v.id)) return;
      vitrines.push({ id: v.id, nom: v.nom.slice(0, 40), spots: v.spots.filter(Number.isSafeInteger) });
    });
    enregistrer(); ranger();
  }
};
})();
