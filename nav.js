/* Paddock - appareil photo intégré et demandes d'autorisation. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const VU = "paddock_autorisation";
const cam = el("div"); cam.id = "cam"; cam.hidden = true; cam.setAttribute("role", "dialog"); cam.setAttribute("aria-label", "Appareil photo");
document.body.append(cam);
let flux, position, veille, session = 0;

function couper() {
  session++;
  flux?.getTracks().forEach((t) => t.stop()); flux = null;
  if (veille !== undefined) navigator.geolocation?.clearWatch(veille); veille = undefined;
}
function fermer() { couper(); cam.hidden = true; cam.replaceChildren(); document.body.style.overflow = ""; }
function envoyer(fichier) { fermer(); switchTab("ajout"); readPhoto(fichier); }
function galerie() { fermer(); switchTab("ajout"); $("input-gal").click(); }
function appareilDuTelephone() { fermer(); switchTab("ajout"); $("input-cam").click(); }

function demande(refus) {
  const boite = el("div", "cam-demande");
  boite.append(el("h2", "", refus ? "Appareil photo bloqué" : "Avant ton premier spot"));
  if (refus) boite.append(el("p", "", "Autorise l'appareil photo dans les réglages du navigateur (cadenas à côté de l'adresse), ou utilise celui du téléphone."));
  else {
    const l = el("ul");
    [["Appareil photo", "Pour cadrer et photographier ici. La photo reste sur ton téléphone."],
     ["Position (facultatif)", "Pour placer le spot sur ta carte et le marquer vérifié. Jamais publiée."],
     ["Identification", "Si tu as ajouté une clé Gemini, la photo est envoyée à Google pour reconnaître la voiture."]]
      .forEach(([t, d]) => { const li = el("li"); li.append(el("b", "", t), el("span", "", d)); l.append(li); });
    boite.append(l);
  }
  boite.append(
    bouton("cam-oui", refus ? "Appareil du téléphone" : "Continuer", () => { if (refus) return appareilDuTelephone(); try { localStorage.setItem(VU, "1"); } catch (e) {} viser(); }),
    bouton("cam-non", "Choisir dans la galerie", galerie),
    bouton("cam-non", "Plus tard", fermer));
  cam.replaceChildren(boite);
}

async function viser() {
  couper(); const moi = session;
  if (!navigator.mediaDevices?.getUserMedia) return appareilDuTelephone();
  const video = el("video"); video.playsInline = true; video.muted = true; video.autoplay = true;
  const declic = bouton("cam-declic", "", () => prendre(video)); declic.setAttribute("aria-label", "Prendre la photo"); declic.disabled = true;
  const haut = el("div", "cam-haut"), quota = el("span", "cam-quota"), bas = el("div", "cam-bas"), zoom = el("div", "puces cam-zoom");
  const reste = window.SGScans ? SGScans.reste() : 0;
  quota.textContent = reste ? `${reste} scan${reste > 1 ? "s" : ""} IA restant${reste > 1 ? "s" : ""}` : "Scans IA épuisés, saisie manuelle";
  haut.append(bouton("cam-x", "✕", fermer), quota);
  bas.append(bouton("cam-petit", "Galerie", galerie), declic, bouton("cam-petit", "Sans photo", () => { fermer(); switchTab("ajout"); document.getElementById("manual")?.click(); }));
  cam.replaceChildren(video, haut, zoom, bas);
  try {
    const f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false });
    if (moi !== session) return f.getTracks().forEach((t) => t.stop());
    flux = f; video.srcObject = f; await video.play(); declic.disabled = false;
    const piste = f.getVideoTracks()[0], z = piste.getCapabilities?.().zoom;
    if (z) [1, 2, 4].filter((v) => v >= z.min && v <= z.max).forEach((v) => zoom.append(bouton(v === 1 ? "on" : "", v + "×", (e) => {
      piste.applyConstraints({ advanced: [{ zoom: v }] }).catch(() => {}); zoom.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.target));
    })));
    position = null;
    veille = navigator.geolocation?.watchPosition((p) => { position = { gps: [p.coords.latitude, p.coords.longitude], quand: Date.now() }; }, () => {}, { enableHighAccuracy: true, maximumAge: 30000 });
  } catch (e) { if (moi === session) e.name === "NotAllowedError" ? demande(true) : appareilDuTelephone(); }
}

function prendre(video) {
  if (!video.videoWidth) return;
  const c = el("canvas"); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext("2d").drawImage(video, 0, 0);
  const d = new Date(), z = (n) => String(n).padStart(2, "0"), moi = session;
  c.toBlob((b) => {
    if (!b || moi !== session) return;
    const fichier = new File([b], "spot.jpg", { type: "image/jpeg" });
    fichier.exif = { dt: `${d.getFullYear()}:${z(d.getMonth() + 1)}:${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:00`, gps: position && Date.now() - position.quand < 120000 ? position.gps : null };
    envoyer(fichier);
  }, "image/jpeg", 0.92);
}

$("btn-spot").addEventListener("click", () => {
  cam.hidden = false; document.body.style.overflow = "hidden";
  let vu; try { vu = localStorage.getItem(VU); } catch (e) {}
  vu ? viser() : demande(false);
});
/* Le bouton « Appareil photo » de l'accueil ouvre aussi l'appareil intégré. */
document.addEventListener("click", (e) => {
  const boite = e.target.closest(".photo-box");
  if (e.target.id === "input-cam" || !boite?.querySelector("#input-cam")) return;
  e.preventDefault(); $("btn-spot").click();
});
/* La caméra ne reste jamais allumée en arrière-plan. */
document.addEventListener("visibilitychange", () => { if (document.hidden && !cam.hidden) fermer(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !cam.hidden) fermer(); });
})();
