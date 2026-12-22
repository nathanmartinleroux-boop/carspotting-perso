const CACHE = "spotgarage-v21";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./enc.css",
  "./style-additions.css",
  "./cars-data.js",
  "./data/brands.js",
  "./data/logos.js",
  "./data/models-2.js",
  "./data/models-3.js",
  "./data/models-4.js",
  "./data/models-5.js",
  "./data/models-6.js",
  "./app.js",
  "./stats.js",
  "./icon.svg",
  "./manifest.json"
];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS))));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener("fetch", (e) => { if (e.request.method !== "GET") return; e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))); });
