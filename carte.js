/* Paddock - carte des spots : fond OpenFreeMap (sans clé ni quota), redessiné aux couleurs de l'application.
   Les positions restent sur le téléphone et dans ta sauvegarde. */
(() => {
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const RARETES = ["Commune", "Peu courante", "Rare", "Très rare", "Légendaire"], TEINTES = ["#aab2c0", "#4c8dff", "#a488ff", "#ffb545", "#ff5a63"];
const rang = (i) => Math.max(0, RARETES.indexOf(rName(i)));
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
const bouton = (cls, texte, agir) => { const b = el("button", cls, texte); b.type = "button"; b.onclick = agir; return b; };
const bonGps = (g) => Array.isArray(g) && g.length === 2 && g.every(Number.isFinite) && Math.abs(g[0]) <= 90 && Math.abs(g[1]) <= 180;
const panneau = $("carte");
let biblio, carte, minRarete = 0, fiche0;

const charger = () => biblio || (biblio = new Promise((ok, ko) => {
  const l = el("link"); l.rel = "stylesheet"; l.href = "vendor/maplibre-gl.css";
  const s = el("script"); s.src = "vendor/maplibre-gl-csp.js";
  s.onload = () => { maplibregl.setWorkerUrl("vendor/maplibre-gl-csp-worker.js"); ok(); };
  s.onerror = () => { biblio = null; ko(new Error("carte")); };
  document.head.append(l, s);
}));

window.SGCarte = { charger, style: () => style() };

/* Le style d'origine est clair et chargé : on garde sa géométrie, on refait les couleurs et on retire les icônes. */
async function style() {
  const s = await (await fetch(STYLE)).json();
  const couches = [];
  for (const c of s.layers) {
    const src = c["source-layer"] || "", id = c.id;
    if (c.type === "background") c.paint = { "background-color": "#f1f0ec" };
    else if (c.type === "raster" || c.type === "fill-extrusion" || src === "poi" || src === "aeroway" || src === "housenumber") continue;
    else if (c.type === "fill") {
      const teinte = src === "water" ? "#b7d3ea" : src === "park" || /wood|grass|park/.test(id) ? "#d8e7d0" : src === "building" ? "#e4e1da" : "#ebe9e4";
      c.paint = { "fill-color": teinte };
    } else if (c.type === "line") {
      if (src === "transportation") {
        const t = /motorway|trunk|primary/.test(id) ? "#f2c879" : /secondary|tertiary/.test(id) ? "#ffffff" : "#ffffff";
        c.paint = { ...c.paint, "line-color": /casing/.test(id) ? "#cfccc4" : t }; delete c.paint["line-pattern"];
      } else c.paint = { ...c.paint, "line-color": src === "water" || src === "waterway" ? "#b7d3ea" : src === "boundary" ? "#a9a59d" : "#dedbd4" };
    } else if (c.type === "symbol") {
      if (src !== "place" && src !== "transportation_name") continue;
      const l = { ...c.layout }; delete l["icon-image"];
      l["text-field"] = ["coalesce", ["get", "name:fr"], ["get", "name:latin"], ["get", "name"]];
      c.layout = l; c.paint = { "text-color": src === "place" ? "#1c1e22" : "#6b6f76", "text-halo-color": "#f7f6f3", "text-halo-width": 1.4 };
    }
    couches.push(c);
  }
  s.layers = couches; return s;
}

const visibles = () => store.items.filter((i) => bonGps(i.gps) && rang(i) >= minRarete);
const donnees = () => ({ type: "FeatureCollection", features: visibles().map((i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [i.gps[1], i.gps[0]] }, properties: { id: i.id, r: rang(i) } })) });
function cadrer(anime) {
  const p = visibles(); if (!p.length || !carte) return;
  const b = new maplibregl.LngLatBounds(); p.forEach((i) => b.extend([i.gps[1], i.gps[0]]));
  carte.fitBounds(b, { padding: { top: 90, bottom: 220, left: 50, right: 50 }, maxZoom: 13, duration: anime ? 700 : 0 });
}
function montrer(spots) {
  fiche0.replaceChildren(); fiche0.hidden = !spots.length; if (!spots.length) return;
  fiche0.append(bouton("fermer", "✕", () => montrer([])));
  spots.slice(0, 12).forEach((i) => {
    const b = bouton("carte-spot", "", () => openDetail(i.id));
    if (i.photo) { const im = el("img"); im.src = i.photo; im.alt = ""; b.append(im); }
    const t = el("span"); t.append(el("b", "", `${i.marque} ${i.modele}`), el("small", "", [dateFr(i.date), i.lieu].filter(Boolean).join(", ")));
    const p = el("i"); p.style.background = TEINTES[rang(i)]; b.append(t, p); fiche0.append(b);
  });
}
function compter(etat) {
  const n = visibles().length;
  etat.textContent = n ? `${n} spot${n > 1 ? "s" : ""}` : store.items.some((i) => bonGps(i.gps)) ? "Aucun spot de cette rareté" : "Tes spots apparaîtront ici";
}

async function placer(b, etat) {
  const aPlacer = store.items.filter((i) => !bonGps(i.gps) && i.lieu), connus = new Map();
  b.disabled = true; let n = 0;
  for (const i of aPlacer) {
    if (!b.isConnected) break;
    etat.textContent = `Recherche ${++n}/${aPlacer.length}`;
    try {
      if (!connus.has(i.lieu)) {
        const r = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=" + encodeURIComponent(i.lieu))).json();
        connus.set(i.lieu, r[0] ? [+Number(r[0].lat).toFixed(4), +Number(r[0].lon).toFixed(4)] : null);
        await new Promise((ok) => setTimeout(ok, 1100)); /* une requête par seconde : règle du service */
      }
      if (bonGps(connus.get(i.lieu))) i.gps = connus.get(i.lieu);
    } catch (e) {}
  }
  save(); rendre();
}

async function rendre() {
  const entete = document.querySelector("header");
  if (entete) panneau.style.top = entete.getBoundingClientRect().height + "px"; /* l'en-tête varie selon le téléphone */
  const boite = el("div", "carte-fond"), filtres = el("div", "puces carte-filtres"), etat = el("span", "carte-etat"), bas = el("div", "carte-bas");
  fiche0 = el("div", "carte-fiches"); fiche0.hidden = true; etat.setAttribute("role", "status");
  ["Tout", "Rare et plus", "Très rare et plus", "Légendaire"].forEach((nom, k) => {
    const b = bouton(minRarete === [0, 2, 3, 4][k] ? "on" : "", nom, () => {
      minRarete = [0, 2, 3, 4][k]; filtres.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); montrer([]); compter(etat);
      carte?.getSource("spots")?.setData(donnees()); cadrer(true);
    });
    filtres.append(b);
  });
  compter(etat); bas.append(etat);
  const sans = store.items.filter((i) => !bonGps(i.gps));
  if (sans.length) bas.append(bouton("carte-placer", `${sans.length} à placer`, async () => {
    const i = sans[0], r = await SGLieu.choisir({ date: i.date, heure: i.heure, sauf: i.id, titre: [`${i.marque} ${i.modele}`, i.date && dateFr(i.date)].filter(Boolean).join(", ") });
    if (!r) return;
    i.gps = r.gps; if (r.lieu) i.lieu = r.lieu; save(); rendre();
  }));
  if (store.items.some((i) => !bonGps(i.gps) && i.lieu)) { const b = bouton("puce", "Placer mes anciens spots", () => placer(b, etat)); bas.append(b); }
  bas.append(bouton("puce", "Autour de moi", () => navigator.geolocation?.getCurrentPosition((p) => carte?.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 13 }), () => { etat.textContent = "Position refusée ou indisponible"; }, { timeout: 12000 })));
  carte?.remove(); carte = null;
  panneau.replaceChildren(boite, filtres, fiche0, bas);
  try {
    await charger(); const s = await style(); if (!boite.isConnected) return;
    carte = new maplibregl.Map({ container: boite, style: s, center: [2.4, 46.6], zoom: 4.3, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    carte.touchZoomRotate.disableRotation();
    carte.on("load", () => {
      carte.addSource("spots", { type: "geojson", data: donnees(), cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
      carte.addLayer({ id: "amas", type: "circle", source: "spots", filter: ["has", "point_count"], paint: { "circle-color": "#16181d", "circle-radius": ["step", ["get", "point_count"], 17, 10, 22, 50, 28], "circle-stroke-width": 7, "circle-stroke-color": "rgba(22,24,29,.18)" } });
      const police = s.layers.find((c) => c.type === "symbol")?.layout["text-font"];
      carte.addLayer({ id: "compte", type: "symbol", source: "spots", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13, ...(police ? { "text-font": police } : {}) }, paint: { "text-color": "#fff" } });
      const couleur = ["match", ["get", "r"], 1, TEINTES[1], 2, TEINTES[2], 3, TEINTES[3], 4, TEINTES[4], TEINTES[0]];
      carte.addLayer({ id: "halo", type: "circle", source: "spots", filter: ["!", ["has", "point_count"]], paint: { "circle-color": couleur, "circle-radius": 18, "circle-blur": 0.6, "circle-opacity": 0.45 } });
      carte.addLayer({ id: "points", type: "circle", source: "spots", filter: ["!", ["has", "point_count"]], paint: { "circle-color": couleur, "circle-radius": 7, "circle-stroke-width": 2, "circle-stroke-color": "#fff" } });
      cadrer(false);
      carte.on("click", async (e) => {
        const autour = [[e.point.x - 16, e.point.y - 16], [e.point.x + 16, e.point.y + 16]];
        const [amas] = carte.queryRenderedFeatures(autour, { layers: ["amas"] });
        if (amas) {
          const src = carte.getSource("spots"), zoom = await src.getClusterExpansionZoom(amas.properties.cluster_id);
          if (zoom <= 14) return carte.easeTo({ center: amas.geometry.coordinates, zoom });
          const f = await src.getClusterLeaves(amas.properties.cluster_id, 12, 0);
          return montrer(f.map((x) => store.items.find((i) => i.id === x.properties.id)).filter(Boolean));
        }
        const ids = new Set(carte.queryRenderedFeatures(autour, { layers: ["points"] }).map((f) => f.properties.id));
        montrer(store.items.filter((i) => ids.has(i.id)));
      });
    });
  } catch (e) { if (boite.isConnected) boite.append(el("p", "carte-erreur", "La carte a besoin d'une connexion et d'un navigateur récent.")); }
}
document.addEventListener("sg:onglet", (e) => {
  document.body.classList.toggle("plein-carte", e.detail === "carte");
  if (e.detail === "carte") rendre();
});
})();
