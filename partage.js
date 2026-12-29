/* Paddock - photos reçues par « Partager » depuis une autre appli : le service worker les a mises de côté. */
(async () => {
  if (!new URLSearchParams(location.search).has("partage") || !window.caches) return;
  history.replaceState(null, "", location.pathname);
  const c = await caches.open("paddock-partage"), fichiers = [];
  for (const k of await c.keys()) {
    const b = await (await c.match(k)).blob(); await c.delete(k);
    fichiers.push(new File([b], "partage.jpg", { type: b.type || "image/jpeg" }));
  }
  if (!fichiers.length) return;
  switchTab("ajout");
  if (fichiers.length > 1) SGSerie(fichiers); else readPhoto(fichiers[0]);
})();
