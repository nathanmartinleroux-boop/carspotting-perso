/* SpotGarage - service worker : fonctionne hors ligne après le 1er chargement */
const CACHE = "spotgarage-v26";
const CORE = ["./", "./index.html", "./style.css", "./enc.css", "./app.js", "./stats.js", "./cars-data.js", "./data/brands.js", "./data/logos.js", "./data/models-2.js", "./data/models-3.js", "./data/models-4.js", "./data/models-5.js", "./data/models-6.js", "./data/models-7.js", "./data/recogn-fix.js", "./data/gemini.js", "./data/fixes-2.js", "./manifest.json", "./icon.svg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((hit) => {
    if (hit) return hit;
    return fetch(e.request).then((res) => {
      const url = new URL(e.request.url);
      if (res.ok && (url.origin === location.origin || url.hostname === "cdn.jsdelivr.net" || url.hostname === "upload.wikimedia.org")) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html"));
  }));
});
