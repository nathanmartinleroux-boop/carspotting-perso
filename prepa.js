/* Paddock - les préparateurs dans l'encyclopédie : signes, photos titrées à leur nom, modèles du catalogue. */
(() => {
const el = (tag, cls, texte) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texte !== undefined) n.textContent = texte; return n; };
/* Noms ambigus : la recherche et le titre doivent aussi citer la voiture de base. */
const PRECIS = { "Singer": ["Singer Porsche 911", /porsche|911/], "Shelby": ["Shelby Mustang", /mustang|gt ?350|gt ?500/], "RUF": ["RUF Porsche", /porsche|ctr|yellowbird|rgt|scr/], "Carlsson": ["Carlsson Mercedes", /mercedes|benz|ck\d/], "Urban Automotive": ["Urban Automotive Defender", /defender|rover|automotive/], "Kimera": ["Kimera EVO37", /evo ?37|evo ?38|lancia/], "Hamann": ["Hamann BMW", /bmw|porsche|lamborghini|ferrari|range|mclaren|maserati|mercedes/], "RWB": ["RWB Porsche", /porsche|911|993|964|930/] };
const nu = (n) => n.replace(/ (Sportsline|Automotive)$/, "");
const modelesDe = (n) => CARS_DB.filter((c) => c.marque === n || c.marque === nu(n));
const spotsDe = (n) => { const r = new RegExp("\\b" + nu(n) + "\\b", "i"); return store.items.filter((i) => r.test(i.marque + " " + i.modele)).length; };
const logo = (n) => { const f = el("span", "prepa-logo"), im = el("img"); im.alt = ""; f.append(im); setLogo(im, nu(n) === "ABT" ? "ABT Sportsline" : n); return f; };

async function photos(n, rang) {
  const nom = nu(n).toLowerCase(), [q, aussi] = PRECIS[n] || [nu(n), /./];
  const titreNom = new RegExp("(^|[^a-z])" + nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z]|$)", "i");
  try {
    const j = await poli("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=" + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url|mime&iiurlwidth=640");
    const bons = Object.values(j.query?.pages || {}).filter((p) => { const t = p.title.replace(/^File:|\.\w+$/g, ""); return p.imageinfo?.[0]?.mime === "image/jpeg" && titreNom.test(t) && aussi.test(t.toLowerCase()) && !/logo|interior|innenraum|engine|motor\b|wheel|felge|badge|lego|model car/i.test(t); }).slice(0, 8);
    rang.replaceChildren(...bons.map((p) => {
      const a = el("a"), im = el("img"); a.href = p.imageinfo[0].descriptionurl; a.target = "_blank"; a.rel = "noopener";
      im.src = p.imageinfo[0].thumburl; im.loading = "lazy"; im.alt = p.title.replace(/^File:|\.\w+$/g, "");
      a.append(im, document.createTextNode(im.alt)); return a;
    }));
    if (!bons.length) rang.textContent = "Aucune photo libre titrée à ce nom.";
  } catch (e) { rang.textContent = "Photos indisponibles sans connexion."; }
}
function ouvrir([nom, bases, signes, constructeur]) {
  const corps = $("detail-body"), tete = el("div", "prepa-tete"), t = el("div");
  t.append(el("h2", "d-title", nom), el("small", "", (constructeur ? "Constructeur, sur base " : "Prépare : ") + bases)); tete.append(logo(nom), t);
  const liste = el("ul", "prepa-signes"); signes.split(", ").forEach((s) => liste.append(el("li", "", s[0].toUpperCase() + s.slice(1))));
  const rang = el("div", "prepa-photos", "Chargement des photos…");
  corps.replaceChildren(tete, el("h3", "", "Comment le reconnaître"), liste, el("h3", "", "Photos"), rang);
  const modeles = modelesDe(nom);
  if (modeles.length) {
    const m = el("div", "prepa-modeles");
    modeles.forEach((c) => { const b = el("button"); b.type = "button"; b.append(el("span", "", c.modele), el("small", "", [c.annee, c.puissance && c.puissance + " ch"].filter(Boolean).join(", "))); b.onclick = () => ouvrirModele(c); m.append(b); });
    corps.append(el("h3", "", "Modèles"), m);
  }
  $("detail").classList.remove("hidden"); $("detail").querySelector(".modal-content").scrollTop = 0;
  photos(nom, rang);
}
function rendre() {
  const liste = el("div", "prepa-liste");
  SIGNES_PREPA.forEach((p) => {
    const b = el("button", "prepa-carte"), t = el("span", "t"), n = modelesDe(p[0]).length, vus = spotsDe(p[0]); b.type = "button";
    t.append(el("b", "", p[0]), el("small", "", [p[1], n && n + (n > 1 ? " modèles" : " modèle")].filter(Boolean).join(", ")));
    b.append(logo(p[0]), t); if (vus) b.append(el("em", "", vus + (vus > 1 ? " spots" : " spot"))); b.onclick = () => ouvrir(p); liste.append(b);
  });
  $("vue-prepa").replaceChildren(liste);
}
document.querySelector('#enc [data-vue="prepa"]').addEventListener("click", rendre);
})();
