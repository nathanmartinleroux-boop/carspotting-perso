/* Paddock - placer un spot sur la carte quand la photo arrive sans position (Google Photos la retire). */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const android = /Android/i.test(navigator.userAgent);
const bon = (g) => Array.isArray(g) && g.length === 2 && g.every(Number.isFinite);
const moment = (s) => Date.parse(s.date + "T" + (s.heure || "12:00"));
/* Un spot placé, pris à moins d'une heure : très souvent le même endroit. */
const voisin = (date, heure, sauf) => {
  if (!date || !heure) return null;
  const t = moment({ date, heure });
  return store.items.filter((i) => i.id !== sauf && bon(i.gps) && i.date && i.heure && Math.abs(moment(i) - t) <= 36e5)
    .sort((a, b) => Math.abs(moment(a) - t) - Math.abs(moment(b) - t))[0] || null;
};

/* Plein écran : la carte bouge sous un repère fixe. Rend { gps, lieu } ou null. */
function choisir({ depart, date, heure, sauf, titre } = {}) {
  return new Promise((rendre) => {
    const ecran = el("div", "pointer"); ecran.setAttribute("role", "dialog"); ecran.setAttribute("aria-label", "Placer le spot sur la carte");
    const zone = el("div", "pointer-carte"), repere = el("span", "pointer-repere"), etat = el("p", "pointer-etat"); etat.setAttribute("role", "status"); etat.textContent = titre || "Fais glisser la carte sous le repère.";
    let carte, ferme = false;
    const fin = (r) => { if (ferme) return; ferme = true; document.removeEventListener("keydown", echap); carte?.remove(); ecran.remove(); rendre(r); };
    const echap = (e) => { if (e.key === "Escape") fin(null); };
    const aller = (g, zoom = 16) => carte?.jumpTo({ center: [g[1], g[0]], zoom });
    const cherche = el("form", "pointer-cherche"), mot = el("input"); mot.type = "search"; mot.placeholder = "Ville, quartier, rue…"; mot.setAttribute("aria-label", "Chercher un lieu"); mot.enterKeyHint = "search";
    cherche.append(mot, bouton("puce", "Fermer", () => fin(null)));
    cherche.onsubmit = async (e) => {
      e.preventDefault(); const q = mot.value.trim(); if (!q) return; mot.blur(); etat.textContent = "Recherche…";
      try {
        const [r] = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=" + encodeURIComponent(q))).json();
        if (!r) { etat.textContent = "Lieu introuvable."; return; }
        aller([+r.lat, +r.lon], 15); etat.textContent = "";
      } catch (err) { etat.textContent = "Recherche impossible sans connexion."; }
    };
    const raccourcis = el("div", "pointer-raccourcis");
    raccourcis.append(bouton("puce", "Ma position", () => { etat.textContent = "Recherche de ta position…"; navigator.geolocation?.getCurrentPosition((p) => { aller([p.coords.latitude, p.coords.longitude]); etat.textContent = ""; }, () => { etat.textContent = "Position refusée ou introuvable."; }, { enableHighAccuracy: true, timeout: 10000 }); }));
    const proche = voisin(date, heure, sauf);
    if (proche) raccourcis.append(bouton("puce", "Comme le spot de " + proche.heure, () => aller(proche.gps)));
    const valider = bouton("serie-valider", "Valider ce point", async () => {
      const c = carte.getCenter().wrap(), gps = [+c.lat.toFixed(5), +c.lng.toFixed(5)];
      valider.disabled = true; etat.textContent = "Recherche du quartier…";
      let lieu = ""; try { lieu = await lieuDe(gps); } catch (e) {}
      fin({ gps, lieu });
    });
    valider.disabled = true;
    const bas = el("div", "pointer-bas"); bas.append(etat, raccourcis, valider);
    ecran.append(zone, repere, cherche, bas); document.body.append(ecran); document.addEventListener("keydown", echap);
    (async () => {
      try {
        await SGCarte.charger(); const style = await SGCarte.style(); if (ferme) return;
        const dernier = store.items.find((i) => bon(i.gps));
        const g = bon(depart) ? depart : proche?.gps || dernier?.gps;
        carte = new maplibregl.Map({ container: zone, style, center: g ? [g[1], g[0]] : [2.4, 46.6], zoom: g ? 15 : 4.6, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
        carte.touchZoomRotate.disableRotation();
        carte.on("click", (e) => carte.easeTo({ center: e.lngLat }));
        carte.on("load", () => { valider.disabled = false; });
      } catch (e) { etat.textContent = "La carte a besoin d'une connexion."; }
    })();
  });
}
window.SGLieu = { choisir, voisin };

/* Formulaire d'ajout : placement sur la carte, et sur Android l'ouverture du fichier d'origine. */
const zone = el("div", "lieu-aide"), original = el("input");
original.type = "file"; original.accept = "image/*,application/pdf"; original.hidden = true; /* un type non image ouvre « Fichiers » */
original.onchange = () => { const f = original.files[0]; original.value = ""; if (!f) return; if (f.type && !f.type.startsWith("image/")) { alert("Choisis une photo."); return; } readPhoto(f); };
zone.append(bouton("puce", "Placer sur la carte", async () => {
  const r = await choisir({ depart: window.spotGps, date: $("date").value, heure: $("heure").value }); if (!r) return;
  window.spotGps = r.gps; window.spotVerif = false;
  if (r.lieu) $("lieu").value = r.lieu;
  $("lieu-src").textContent = "Point placé sur la carte."; zone.classList.remove("manque");
}));
if (android) zone.append(bouton("puce lieu-original", "Reprendre la photo depuis Fichiers", () => original.click()), original);
$("lieu-src").after(zone);
window.addEventListener("sg:lieu", (e) => zone.classList.toggle("manque", !e.detail));
$("form").addEventListener("reset", () => zone.classList.remove("manque"));
})();
