/* SpotGarage - options : affichage de la collection, favoris, partage, sauvegarde. */
(() => {
const lire = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const grid = $("grid");

/* Barre d'outils : trois vues, favoris, filtres repliés. */
const filtres = $("liste").querySelector(".filters");
const barre = el('<div class="outils"><div class="segment vues" role="group" aria-label="Affichage"><button type="button" data-v="grand">Grand</button><button type="button" data-v="mosaique">Mosaïque</button><button type="button" data-v="liste">Liste</button></div><div class="puces"><button type="button" class="puce" id="b-fav" aria-pressed="false">Favoris</button><button type="button" class="puce" id="b-filtres" aria-expanded="false">Filtres et tri</button></div></div>');
filtres.before(barre); filtres.classList.add("repli");
const vue = (v) => { grid.dataset.vue = v; ecrire("spotgarage_vue", v); barre.querySelectorAll("[data-v]").forEach((b) => b.classList.toggle("on", b.dataset.v === v)); };
vue(lire("spotgarage_vue", "grand"));
barre.querySelector(".vues").onclick = (e) => { const b = e.target.closest("[data-v]"); if (b) vue(b.dataset.v); };
$("b-filtres").onclick = (e) => { const ouvert = !filtres.classList.toggle("repli"); e.target.setAttribute("aria-expanded", ouvert); };
const compter = () => { const n = ["f-type", "f-cat", "f-marque", "f-annee", "f-prix"].filter((id) => $(id).value).length; $("b-filtres").textContent = "Filtres et tri" + (n ? " (" + n + ")" : ""); };
["f-type", "f-cat", "f-marque", "f-annee", "f-prix"].forEach((id) => $(id).addEventListener("input", compter));

/* Favoris. */
const marquer = () => {
  let vus = 0;
  grid.querySelectorAll(".spot-card").forEach((c) => { const f = !!store.items.find((i) => i.id === Number(c.dataset.id))?.fav; c.classList.toggle("fav", f); if (f) vus++; });
  $("liste").classList.toggle("aucun-favori", grid.classList.contains("favs") && !vus);
};
new MutationObserver(marquer).observe(grid, { childList: true }); marquer();
$("b-fav").onclick = (e) => { e.target.setAttribute("aria-pressed", grid.classList.toggle("favs")); marquer(); };
$("empty").before(el('<p id="sans-favori" class="empty">Aucun favori. Ouvre un spot et touche « Ajouter aux favoris ».</p>'));

/* Image à partager : la photo, le modèle, la rareté. La plaque n'y figure jamais. */
async function partager(i) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, 1080, 1350);
  if (i.photo) await new Promise((ok) => { const im = new Image(); im.onload = () => { const k = Math.max(1080 / im.width, 1350 / im.height); x.drawImage(im, (1080 - im.width * k) / 2, (1350 - im.height * k) / 2, im.width * k, im.height * k); ok(); }; im.onerror = ok; im.src = i.photo; });
  const g = x.createLinearGradient(0, 750, 0, 1350); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.65, "rgba(0,0,0,.9)"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 750, 1080, 600);
  const texte = (t, y, taille, couleur) => { let s = taille; do { x.font = "300 " + s + "px Inter, sans-serif"; s -= 2; } while (x.measureText(t).width > 940 && s > 20); x.fillStyle = couleur; x.fillText(t, 70, y); };
  texte(i.marque, 1090, 46, "#c7c7cc"); texte(i.modele, 1175, 84, "#fff"); texte([rLabel(i), dateFr(i.date), i.lieu].filter(Boolean).join(", "), 1245, 34, "#a1a1a6"); texte("SpotGarage", 1310, 28, "#8e8e93");
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", .9)), f = new File([blob], "spot.jpg", { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  telecharger(blob, "spot.jpg");
}
function telecharger(blob, nom) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
grid.addEventListener("click", (e) => {
  const carte = e.target.closest(".spot-card"), i = carte && store.items.find((x) => x.id === Number(carte.dataset.id)); if (!i) return;
  const actions = el('<div class="actions"><button type="button" class="puce"></button><button type="button" class="puce">Partager</button></div>'), [fav, part] = actions.children;
  const maj = () => { fav.textContent = i.fav ? "Retirer des favoris" : "Ajouter aux favoris"; fav.setAttribute("aria-pressed", !!i.fav); };
  fav.onclick = () => { i.fav = !i.fav; save(); maj(); marquer(); navigator.vibrate?.(15); };
  part.onclick = () => partager(i); maj();
  $("detail-body").querySelector(".d-title")?.after(actions);
});

/* Réglages : animations et sauvegarde. */
const calme = $("opt-anim"), appliquer = () => document.documentElement.classList.toggle("sans-anim", !calme.checked);
calme.checked = lire("spotgarage_anim", "1") === "1"; appliquer();
calme.onchange = () => { ecrire("spotgarage_anim", calme.checked ? "1" : "0"); appliquer(); };
const etat = $("sauve-state");
$("sauve-export").onclick = async () => { const plus = await window.SGVitrines.exporter(); telecharger(new Blob([JSON.stringify({ app: "SpotGarage", items: store.items, ...plus })], { type: "application/json" }), "spotgarage-" + new Date().toISOString().slice(0, 10) + ".json"); etat.textContent = store.items.length + " spot(s) exporté(s)."; };
$("sauve-import").onclick = () => $("sauve-file").click();
/* Un fichier importé n'est pas fiable : textes débarrassés des caractères HTML, photos limitées aux images intégrées. */
const propre = (v) => typeof v === "string" ? v.replace(/[<>"`]/g, "") : Array.isArray(v) ? v.map(propre) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, w]) => [propre(k), propre(w)])) : v;
$("sauve-file").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const tout = JSON.parse(await f.text()), lus = tout.items, connus = new Set(store.items.map((i) => i.id));
    const neufs = lus.filter((i) => i && Number.isSafeInteger(i.id) && !connus.has(i.id) && typeof i.marque === "string" && typeof i.modele === "string").map((i) => ({ ...propre(i), photo: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(i.photo) ? i.photo : null }));
    const avant = store.items; store.items = [...neufs, ...avant];
    if (!save()) { store.items = avant; etat.textContent = "Stockage plein : rien n'a été importé."; return; }
    await window.SGVitrines.importer(tout, neufs); renderGrid(); etat.textContent = neufs.length + " spot(s) ajouté(s).";
  } catch (err) { etat.textContent = "Ce fichier n'est pas une sauvegarde SpotGarage."; }
};

/* Encyclopédie : pastille verticale de logos. */
const rail = $("rail"), choix = $("enc-marque");
const marques = [...new Set(CARS_DB.map((c) => c.marque))].sort((a, b) => a.localeCompare(b, "fr"));
rail.innerHTML = "";
marques.forEach((m) => { const b = document.createElement("button"); b.type = "button"; b.dataset.m = m; b.title = m; b.setAttribute("aria-label", m); b.innerHTML = "<img alt='' loading='lazy'>"; setLogo(b.firstChild, m); rail.appendChild(b); });
const boutons = [...rail.querySelectorAll("button")];
const marquerRail = (actif) => boutons.forEach((b) => { b.classList.toggle("on", b === actif); b.setAttribute("aria-pressed", b === actif); });
const auCentre = () => boutons.reduce((a, b) => Math.abs(b.offsetTop - 8 - rail.scrollTop) < Math.abs(a.offsetTop - 8 - rail.scrollTop) ? b : a);
const centrer = (b, doux) => rail.scrollTo({ top: b.offsetTop - 8, behavior: doux ? "smooth" : "auto" });
let courant = null, delai = 0, pilote = false, touche = false;
const filtrer = (b) => {
  if (choix.value === b.dataset.m) return;
  pilote = true; choix.value = b.dataset.m; choix.dispatchEvent(new Event("input", { bubbles: true })); pilote = false;
  const haut = rail.parentElement.getBoundingClientRect().top + scrollY - 80; if (Math.abs(scrollY - haut) > 4) scrollTo({ top: haut, behavior: "smooth" });
};
/* Chaque logo qui passe au centre est sélectionné, avec une vibration ; la liste suit dès que le doigt ralentit. */
rail.addEventListener("scroll", () => {
  if (!touche || !rail.clientHeight) return;
  const b = auCentre(); if (b === courant) return;
  courant = b; marquerRail(b); navigator.vibrate?.(8);
  clearTimeout(delai); delai = setTimeout(() => filtrer(b), 160);
}, { passive: true });
rail.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; touche = true; if (b === auCentre()) { courant = b; marquerRail(b); filtrer(b); } else centrer(b, true); };
["pointerdown", "touchstart", "wheel", "keydown"].forEach((t) => rail.addEventListener(t, () => (touche = true), { passive: true }));
/* Sans geste sur la pastille, toutes les marques restent affichées. */
const suivre = () => { if (pilote) return; touche = false; clearTimeout(delai); courant = boutons.find((b) => b.dataset.m === choix.value) || null; marquerRail(courant); if (!rail.clientHeight) return; if (courant) centrer(courant); else rail.scrollTop = 0; };
new ResizeObserver(() => { if (!rail.clientHeight) return; if (courant) centrer(courant); else rail.scrollTop = 0; }).observe(rail);
choix.addEventListener("input", suivre); suivre();
})();

/* Effacement complet, après deux confirmations. */
$("tout-effacer").onclick = async () => {
  const n = store.items.length; if (!n) return alert("Il n'y a aucun spot à supprimer.");
  if (!confirm(`Supprimer les ${n} spots et leurs photos ?`) || !confirm("Dernière confirmation : c'est définitif sur ce téléphone.")) return;
  store.items.forEach((i) => window.SGDrive?.supprime(i.id));
  store.items = []; save();
  const vider = (base, table) => new Promise((ok) => { const r = indexedDB.open(base, 1); r.onupgradeneeded = () => r.result.createObjectStore(table); r.onerror = () => ok(); r.onsuccess = () => { try { const t = r.result.transaction(table, "readwrite"); t.objectStore(table).clear(); t.oncomplete = t.onabort = () => { r.result.close(); ok(); }; } catch (e) { ok(); } }; });
  await Promise.all([vider("spotgarage-couvertures", "p"), vider("spotgarage-photos", "p"), vider("spotgarage-decoupes", "d"), window.caches?.delete("spotgarage-coffre")]);
  try { const v = JSON.parse(localStorage.getItem("spotgarage_vitrines") || "[]"); localStorage.setItem("spotgarage_vitrines", JSON.stringify(v.map((x) => ({ ...x, spots: [] })))); } catch (e) {}
  location.reload();
};
