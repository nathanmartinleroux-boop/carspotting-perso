/* SpotGarage - remettre en une fois les photos des spots qui n'en ont plus. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const choix = el("input"); choix.type = "file"; choix.accept = "image/*"; choix.multiple = true; choix.hidden = true; document.body.appendChild(choix);
const ecran = el("div", "serie"); ecran.hidden = true; ecran.setAttribute("role", "dialog"); ecran.setAttribute("aria-label", "Remettre mes photos");
const liste = el("div", "serie-liste"), etat = el("p", "help"), valider = el("button", "serie-valider", "Enregistrer"), fermer = el("button", "puce", "Fermer"), tete = el("header");
valider.type = fermer.type = "button"; etat.setAttribute("role", "status");
tete.append(el("h2", "", "Remettre mes photos"), fermer); ecran.append(tete, etat, liste, valider); document.body.appendChild(ecran);
let lignes = [];
fermer.onclick = () => { lignes = []; liste.replaceChildren(); ecran.hidden = true; };
window.remettrePhotos = () => choix.click();

const p2 = (n) => String(n).padStart(2, "0");
async function moment(f) {
  let x = {}; try { x = readExif(await f.slice(0, 400000).arrayBuffer()); } catch (e) {}
  if (x.dt) return [x.dt.slice(0, 10).replace(/:/g, "-"), x.dt.slice(11, 16)];
  const d = new Date(f.lastModified || Date.now());
  return [`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, `${p2(d.getHours())}:${p2(d.getMinutes())}`];
}
/* Même date et heure que le spot, sinon la voiture reconnue sur la photo. */
async function proposer(f, photo, libres) {
  const [date, heure] = await moment(f), memes = libres.filter((i) => i.date === date && i.heure === heure);
  if (memes.length === 1) return memes[0];
  const key = GEM_KEY(); if (!key) return null;
  try {
    const r = await askGemini([{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(photo, 1024) } }], key);
    const car = r?.brand ? rankCars(r)[0]?.car : null, mq = norm(car?.marque || r?.brand), mod = norm(car?.modele || r?.model);
    const marque = (memes.length ? memes : libres).filter((i) => norm(i.marque) === mq);
    return marque.find((i) => norm(i.modele) === mod) || marque.find((i) => norm(i.modele).includes(norm(r.model)) || mod.includes(norm(i.modele))) || (marque.length === 1 ? marque[0] : null);
  } catch (e) { return null; }
}
choix.onchange = async () => {
  const fichiers = [...choix.files]; choix.value = ""; if (!fichiers.length) return;
  const vides = store.items.filter((i) => !i.photo), pris = new Set();
  lignes = []; liste.replaceChildren(); ecran.hidden = false; valider.disabled = true;
  for (const [n, f] of fichiers.entries()) {
    etat.textContent = `Lecture de la photo ${n + 1} sur ${fichiers.length}…`;
    let photo; try { photo = await reduirePhoto(f); } catch (e) { continue; }
    const trouve = await proposer(f, photo, vides.filter((i) => !pris.has(i.id))); if (trouve) pris.add(trouve.id);
    const carte = el("div", "serie-ligne"), img = el("img"), champs = el("div"), menu = el("select", "recup-choix");
    img.src = photo; img.alt = "";
    menu.setAttribute("aria-label", "Spot correspondant");
    menu.add(new Option("Choisir le spot", ""));
    vides.forEach((i) => menu.add(new Option([i.marque, i.modele, i.date ? dateFr(i.date) : ""].filter(Boolean).join(" · "), i.id)));
    menu.value = trouve ? trouve.id : "";
    champs.append(menu, el("small", "", trouve ? "Proposé automatiquement, vérifie." : "Non reconnu : choisis le spot."));
    carte.append(img, champs); liste.appendChild(carte); lignes.push({ photo, menu, carte });
  }
  etat.textContent = "Vérifie chaque association puis enregistre."; valider.disabled = false;
};
valider.onclick = () => {
  const vus = new Set();
  for (const l of lignes.slice()) {
    const i = store.items.find((x) => x.id === Number(l.menu.value)); if (!i || vus.has(i.id)) continue;
    i.photo = l.photo; enAttente.delete(i.id); vus.add(i.id); l.carte.remove(); lignes.splice(lignes.indexOf(l), 1);
  }
  if (!vus.size) { etat.textContent = "Choisis au moins un spot."; return; }
  save(); renderGrid(); signalerPhotos("");
  if (!lignes.length) ecran.hidden = true; else etat.textContent = "Restent les photos sans spot (un spot ne prend qu'une couverture).";
};
})();
