/* SpotGarage - plusieurs spots à la suite : photos de la galerie ou prises en direct. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const saisie = (accept, attrs) => { const i = el("input"); i.type = "file"; i.accept = accept === "image/*" && !attrs.capture && /Android/i.test(navigator.userAgent) ? "image/*,application/pdf" : accept; i.hidden = true; Object.entries(attrs).forEach(([k, v]) => i.setAttribute(k, v)); document.body.appendChild(i); return i; };
const galerie = saisie("image/*", { multiple: "" }), appareil = saisie("image/*", { capture: "environment" });
const ecran = el("div", "serie"); ecran.hidden = true; ecran.setAttribute("role", "dialog"); ecran.setAttribute("aria-label", "Spots en série");
const liste = el("div", "serie-liste"), etat = el("p", "help"); etat.setAttribute("role", "status");
const valider = bouton("serie-valider", "", enregistrer);
const tete = el("header"); tete.append(el("h2", "", "Spots en série"), bouton("puce", "Fermer", () => { if (!lignes.length || confirm("Abandonner les photos non enregistrées ?")) { lignes = []; liste.replaceChildren(); ecran.hidden = true; } }));
const ajouts = el("div", "actions"); ajouts.append(bouton("puce", "Photos de la galerie", () => galerie.click()), bouton("puce", "Prendre une photo", () => appareil.click()));
ecran.append(tete, ajouts, etat, liste, valider); document.body.appendChild(ecran);
const ouvrir = bouton("serie-ouvrir", "Plusieurs spots à la suite", () => { ecran.hidden = false; compter(); });
document.querySelector(".photo-boxes").after(ouvrir);

let lignes = [], file = Promise.resolve();
const pretes = () => lignes.filter((l) => l.marque.value.trim() && l.modele.value.trim());
function compter() {
  const n = pretes().length, attente = lignes.filter((l) => l.enCours).length;
  etat.textContent = !lignes.length ? "Ajoute des photos : une photo par voiture." : attente ? `Reconnaissance : ${attente} en attente…` : n < lignes.length ? "Complète la marque et le modèle des photos non reconnues." : "Vérifie puis enregistre.";
  valider.textContent = n ? `Enregistrer ${n} spot${n > 1 ? "s" : ""}` : "Enregistrer"; valider.disabled = !n || attente > 0;
}
const p2 = (n) => String(n).padStart(2, "0");
/* Date et heure de la photo, sinon celles du fichier ; lieu d'après le GPS s'il est présent. */
async function infos(f) {
  let x = {}; try { x = readExif(await f.slice(0, 400000).arrayBuffer()); } catch (e) {}
  const d = new Date(f.lastModified || Date.now());
  const o = x.dt ? { date: x.dt.slice(0, 10).replace(/:/g, "-"), heure: x.dt.slice(11, 16) } : { date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, heure: `${p2(d.getHours())}:${p2(d.getMinutes())}` };
  if (x.gps && x.gps.every(Number.isFinite)) { o.gps = x.gps.map((v) => +v.toFixed(4)); o.verif = !!x.dt; }
  if (o.gps) try { o.lieu = await lieuDe(o.gps); } catch (e) {}
  return o;
}
/* Sans position : un bouton par photo, le point choisi sert aussi aux photos prises dans l'heure. */
function proposerLieu(l) {
  const b = bouton("puce serie-lieu", "Placer sur la carte", async () => {
    const r = await SGLieu.choisir({ date: l.info.date, heure: l.info.heure }); if (!r) return;
    const t = (i) => Date.parse(i.date + "T" + (i.heure || "12:00"));
    lignes.filter((x) => x === l || (x.info && !x.info.gps && Math.abs(t(x.info) - t(l.info)) <= 36e5)).forEach((x) => {
      x.info.gps = r.gps; x.info.lieu = r.lieu; x.info.verif = false;
      x.carte.querySelector(".serie-lieu")?.replaceWith(el("small", "serie-place", r.lieu || "Point placé"));
    });
  });
  l.sous.after(b);
}
async function reconnaitre(l) {
  try {
    l.info = await infos(l.fichier);
    l.sous.textContent = [dateFr(l.info.date), l.info.lieu].filter(Boolean).join(", ");
    if (!l.info.gps) proposerLieu(l);
    const key = GEM_KEY(); if (!key) throw new Error("clé Gemini absente");
    if (!SGScans.prendre()) throw new Error("5 scans IA par jour atteints");
    let r; try { r = await identifier([{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(l.photo, 1024) } }], key); } catch (e) { SGScans.rendre(); throw e; }
    if (!r || !r.brand || !r.model) throw new Error("voiture non identifiée");
    const rangs = rankCars(r), car = rangs[0]?.car && couvre(rangs[0].car, r) ? rangs[0].car : null;
    if (l.marque.value || l.modele.value) return;
    l.plaque = plaqueDe(r);
    l.marque.value = String(car ? car.marque : r.brand).slice(0, 40);
    l.modele.value = String(car ? car.modele : nomComplet(r)).slice(0, 60);
    const sur = Math.round(Math.min(1, Number(r.confidence) || 0) * 100);
    if (sur) l.sous.textContent += (l.sous.textContent ? " · " : "") + (sur < 70 ? "À vérifier, " : "") + "confiance " + sur + " %";
    const autresChoix = [...rangs.map((x) => x.car), ...(r.alternatives || []).map((x) => x && x.brand && rankCars(x)[0]?.car)].filter((c, k, t) => c && c !== car && t.indexOf(c) === k).slice(0, 2);
    if (autresChoix.length) { const rang = el("div", "actions"); autresChoix.forEach((c) => rang.append(bouton("puce", c.marque + " " + c.modele, () => { l.marque.value = c.marque; l.modele.value = c.modele; l.spec = null; compter(); }))); l.sous.after(rang); }
    if (!car) l.spec = { annee: +r.year || null, puissance: +r.power || null, prod: +r.production ? r.production + " ex." : "", prixCourant: +r.price_eur || null, categorie: CATS.includes(r.category) ? r.category : "" };
  } catch (e) { l.sous.textContent += (l.sous.textContent ? " · " : "") + "À saisir : " + e.message; }
}
async function ajouter(fichiers) {
  for (const f of fichiers) {
    let photo; try { photo = await reduirePhoto(f); } catch (e) { continue; }
    const carte = el("div", "serie-ligne"), img = el("img"), champs = el("div"), sous = el("small", "", "");
    img.src = photo; img.alt = "";
    const champ = (nom) => { const i = el("input"); i.type = "text"; i.placeholder = nom; i.setAttribute("aria-label", nom); i.maxLength = 60; i.oninput = compter; return i; };
    const l = { fichier: f, photo, carte, sous, marque: champ("Marque"), modele: champ("Modèle"), enCours: true, info: null, spec: null };
    champs.append(l.marque, l.modele, sous);
    carte.append(img, champs, bouton("serie-oter", "✕", () => { lignes = lignes.filter((x) => x !== l); carte.remove(); compter(); }));
    carte.lastChild.setAttribute("aria-label", "Retirer cette photo");
    lignes.push(l); liste.appendChild(carte); compter();
    file = file.then(async () => { if (lignes.includes(l)) await reconnaitre(l); l.enCours = false; compter(); });
  }
}
window.SGSerie = (fichiers) => { ecran.hidden = false; ajouter(fichiers); };
[galerie, appareil].forEach((i) => (i.onchange = () => { const f = [...i.files]; i.value = ""; ajouter(f); }));
function enregistrer() {
  let n = 0;
  for (const [k, l] of pretes().entries()) {
    const marque = l.marque.value.trim(), modele = l.modele.value.trim();
    const item = composerSpot({ id: Date.now() + k, marque, modele, date: l.info?.date || new Date().toISOString().slice(0, 10), heure: l.info?.heure || "", lieu: l.info?.lieu || "", immat: l.plaque || "", notes: "", gps: l.info?.gps || null, verif: !!l.info?.verif, categorie: l.spec?.categorie || "Sportive", photo: l.photo, ai: null }, l.spec, l.spec?.prixCourant);
    store.items.unshift(item);
    if (!save()) { store.items.shift(); break; }
    l.carte.remove(); lignes = lignes.filter((x) => x !== l); n++;
  }
  renderGrid(); compter();
  if (n && !lignes.length) { ecran.hidden = true; switchTab("liste"); }
}
})();
