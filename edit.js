/* SpotGarage - modifier un spot après sa création : photos et leur ordre, modèle, plaque, lieu, description. */
(() => {
const grid = $("grid");
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
let base;
const acces = async (mode, agir) => {
  const d = await (base || (base = new Promise((ok, ko) => { const r = indexedDB.open("spotgarage-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("p"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); })));
  return new Promise((ok, ko) => { const t = d.transaction("p", mode), r = agir(t.objectStore("p")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); });
};
const choix = el("input"); choix.type = "file"; choix.accept = "image/*"; choix.multiple = true; choix.hidden = true; document.body.appendChild(choix);

async function modifier(id) {
  const i = store.items.find((x) => x.id === id); if (!i) return;
  let extra; try { extra = (await acces("readonly", (s) => s.get(id))) || []; } catch (e) { alert("Photos illisibles pour le moment, réessaie."); return; }
  const photosSpot = [i.photo, ...extra].filter(Boolean);
  const corps = $("detail-body"); corps.replaceChildren(el("h2", "d-title", "Modifier le spot"));
  $("detail").querySelector(".modal-content").scrollTop = 0;
  const form = el("form", "edition");
  const champ = (nom, valeur, type = "text", max = 80) => {
    const f = el("div", "field"), c = el(type === "zone" ? "textarea" : "input");
    if (type !== "zone") c.type = type;
    c.maxLength = max; c.value = valeur || ""; c.setAttribute("aria-label", nom); f.append(el("label", "", nom), c); form.append(f); return c;
  };

  const rang = el("div", "ordre"); form.append(el("h3", "", "Photos (la première est la couverture)"), rang);
  const dessiner = () => {
    rang.replaceChildren();
    photosSpot.forEach((src, n) => {
      const v = el("div", "vue"), im = el("img"), b = el("div", "actions"); im.src = src; im.alt = "Photo " + (n + 1);
      const deplacer = (vers) => { photosSpot.splice(vers, 0, photosSpot.splice(n, 1)[0]); dessiner(); };
      const g = bouton("puce", "◀", () => deplacer(n - 1)), d = bouton("puce", "▶", () => deplacer(n + 1)), x = bouton("puce", "✕", () => { if (confirm("Retirer cette photo ?")) { photosSpot.splice(n, 1); dessiner(); } });
      g.disabled = !n; d.disabled = n === photosSpot.length - 1; g.setAttribute("aria-label", "Avancer"); d.setAttribute("aria-label", "Reculer"); x.setAttribute("aria-label", "Retirer");
      b.append(g, d, x); v.append(im, b); rang.append(v);
    });
    rang.append(bouton("puce", "+ Photo", () => choix.click()));
  };
  choix.onchange = async () => {
    const fichiers = [...choix.files]; choix.value = "";
    for (const f of fichiers) { try { photosSpot.push(await reduirePhoto(f)); } catch (e) { alert("Impossible de lire cette photo."); } }
    dessiner();
  };
  dessiner();

  const marque = champ("Marque", i.marque), modele = champ("Modèle", i.modele);
  const plaque = champ("Plaque", i.immat, "text", 20), lieu = champ("Lieu", i.lieu);
  const etat = el("small", "src-line");
  form.append(bouton("puce", "Utiliser ma position actuelle", () => {
    if (!navigator.geolocation) { etat.textContent = "Position indisponible sur cet appareil."; return; }
    etat.textContent = "Recherche de la position…";
    navigator.geolocation.getCurrentPosition(async ({ coords: c }) => {
      let texte = c.latitude.toFixed(5) + ", " + c.longitude.toFixed(5);
      try {
        const r = await (await fetch("https://nominatim.openstreetmap.org/reverse?format=json&lat=" + c.latitude.toFixed(6) + "&lon=" + c.longitude.toFixed(6) + "&zoom=14&accept-language=fr")).json();
        const a = r.address || {}; texte = [a.suburb || a.neighbourhood || a.quarter, a.city || a.town || a.village].filter(Boolean).join(", ") || texte;
      } catch (e) {}
      lieu.value = texte.slice(0, 80); i.gps = [+c.latitude.toFixed(5), +c.longitude.toFixed(5)]; etat.textContent = "Point GPS mis à jour.";
    }, () => { etat.textContent = "Position refusée ou introuvable."; }, { enableHighAccuracy: true, timeout: 15000 });
  }), bouton("puce", "Placer sur la carte", async () => {
    const r = await SGLieu.choisir({ depart: i.gps, date: i.date, heure: i.heure, sauf: i.id }); if (!r) return;
    i.gps = r.gps; if (r.lieu) lieu.value = r.lieu; etat.textContent = "Point placé : enregistre pour le garder.";
  }), etat);
  const date = champ("Date", i.date, "date"), heure = champ("Heure", i.heure, "time"), notes = champ("Description", i.notes, "zone", 2000);

  const valider = el("button", "mini-btn", "Enregistrer"); valider.type = "submit";
  form.append(valider, bouton("mini-btn", "Annuler", () => rouvrir(id)));
  form.onsubmit = async (e) => {
    e.preventDefault();
    const mq = marque.value.trim(), mod = modele.value.trim(); if (!mq || !mod) { alert("Marque et modèle sont obligatoires."); return; }
    valider.disabled = true;
    const ancienne = i.photo, avant = { ...i };
    try {
      const reste = photosSpot.slice(1);
      await acces("readwrite", (s) => (reste.length ? s.put(reste, id) : s.delete(id)));
    } catch (x) { valider.disabled = false; alert("Les photos n'ont pas pu être enregistrées."); return; }
    const change = mq !== i.marque || mod !== i.modele;
    Object.assign(i, { marque: mq, modele: mod, immat: plaque.value.trim(), lieu: lieu.value.trim(), date: date.value, heure: heure.value, notes: notes.value.trim() });
    if (change) {
      ["db", "rarete", "note", "rareteWhy", "prixEstime", "prixPerso", "complete"].forEach((k) => delete i[k]);
      composerSpot(i, null, null);
    }
    if (photosSpot[0]) { i.photo = photosSpot[0]; enAttente.delete(id); }
    else if (ancienne) { i.photo = null; ecrites.delete(id); confirmees.delete(id); coffre.oter(id); photos("readwrite", (s) => s.delete(id)).catch(() => {}); }
    if (!save()) Object.assign(i, avant);
    if (i.photo !== ancienne) document.dispatchEvent(new CustomEvent("couverture", { detail: id }));
    renderGrid(); rouvrir(id);
  };
  corps.append(form);
}
/* Réaffiche la fiche, ou la referme si le spot est rangé dans un groupe. */
function rouvrir(id) {
  $("detail").classList.add("hidden");
  setTimeout(() => { const c = grid.querySelector(`.spot-card[data-id="${Number(id)}"]`); if (c && !c.dataset.groupe) c.click(); else openDetail(id); }, 60);
}
const ouvrir = window.openDetail;
window.openDetail = (id) => { ouvrir(id); if (!$("btn-edit") && $("btn-del")) { const b = bouton("mini-btn", "Modifier ce spot", () => modifier(id)); b.id = "btn-edit"; $("btn-del").before(b); } };
})();
