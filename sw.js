/* SpotGarage - service worker : fonctionne hors ligne après le 1er chargement */
const CACHE = "spotgarage-v100";
/* Les modèles 3D (33 Mo) gardent leur propre cache : une mise à jour de l'appli ne les retélécharge pas. */
const MODELES = "paddock-modeles-99";
const CORE = ["./club.js?v=100", "./carte.js?v=100", "./nav.js?v=100", "./data/preparateurs.js?v=100", "./nav.css?v=100", "./club.css?v=100", "./", "./index.html", "./style.css", "./enc.css", "./app.js", "./drive.js", "./stats.js", "./cars-data.js", "./data/brands.js", "./data/complete.js?v=100", "./data/prix.js?v=100", "./design.js?v=100", "./design.css?v=100", "./home/1.webp?v=100", "./home/2.webp?v=100", "./home/3.webp?v=100", "./home/4.webp?v=100", "./voiture3d.js?v=100", "./data/specs.js?v=100", "./data/logos.js", "./data/models-2.js", "./data/models-3.js", "./data/models-4.js", "./data/models-5.js", "./data/models-6.js", "./data/models-7.js", "./data/models-11.js", "./populaires.js", "./data/models-8.js", "./data/models-9.js", "./data/models-10.js", "./rarity.js", "./recognition.js", "./ui.js", "./vitrines.js", "./serie.js", "./recup.js", "./edit.js", "./verre.js", "./types.js", "./types/citadine.png", "./types/sportive.png", "./types/coupe.png", "./types/cabriolet.png", "./types/berline.png", "./types/break.png", "./types/suv.png", "./types/4x4.png", "./types/pickup.png", "./types/monospace.png", "./types/supercar.png", "./types/hypercar.png", "./types/jdm.png", "./extras.js", "./detourage.js", "./premium.css", "./fonts/inter-latin-300-normal.woff2", "./fonts/inter-latin-400-normal.woff2", "./fonts/inter-latin-500-normal.woff2", "./fonts/inter-latin-600-normal.woff2", "./fiche.js", "./apprendre.js", "./data/fixes-2.js", "./manifest.json", "./icon.svg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== "spotgarage-coffre" && k !== MODELES).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const own = url.origin === location.origin, lib = url.hostname === "cdn.jsdelivr.net";
  if (!own && !lib) return;
  if (own && url.pathname.includes("/models3d/")) {
    e.respondWith(caches.open(MODELES).then((c) => c.match(e.request).then((h) => h || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()).catch(() => {}); return res; }))));
    return;
  }
  const net = () => (own ? fetch(e.request.url, { cache: "no-cache" }) : fetch(e.request)).then((res) => { if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; });
  if (own) e.respondWith(net().catch(() => caches.match(e.request, { ignoreSearch: true }).then((h) => h || caches.match("./index.html"))));
  else e.respondWith(caches.match(e.request).then((h) => h || net()));
});
