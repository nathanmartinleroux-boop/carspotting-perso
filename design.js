/* Accueil : des croquis de style qui se dessinent sous les yeux. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const toile = scene.querySelector("canvas"), g = toile.getContext("2d"), fond = scene.querySelector(".fond-croquis"), reperes = [...scene.querySelectorAll(".reperes span")];
  /* Teinte d'accent de chaque croquis, et détail montré en grand derrière (position en %). */
  const croquis = [["#4cc3ff", "62% 75%"], ["#e8a23a", "18% 70%"], ["#e5383b", "20% 35%"], ["#1f9d63", "8% 55%"]];
  const TRACE = 3600, TENUE = 3400, SORTIE = 900, CASE = 7;
  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const prets = {};
  /* Ordre du tracé : les traits fins de construction, puis les contours, puis la couleur, en suivant la main. */
  function preparer(k) {
    return prets[k] || (prets[k] = (async () => {
      const im = new Image(); im.src = "home/" + (k + 1) + ".webp?v=80"; await im.decode();
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const image = x.getImageData(0, 0, c.width, c.height), d = image.data, couches = [[], [], []];
      /* Le noir devient transparent : le dessin se pose sur le fond sans rectangle. */
      for (let p = 0; p < d.length; p += 4) { const h = Math.max(d[p], d[p + 1], d[p + 2]); if (h) { const f = 255 / h; d[p] *= f; d[p + 1] *= f; d[p + 2] *= f; } d[p + 3] = h; }
      x.putImageData(image, 0, 0);
      for (let cy = 0; cy < c.height; cy += CASE) for (let cx = 0; cx < c.width; cx += CASE) {
        let max = 0, teinte = 0;
        for (let y = cy; y < Math.min(c.height, cy + CASE); y += 2) for (let px = cx; px < Math.min(c.width, cx + CASE); px += 2) {
          const p = (y * c.width + px) * 4, h = Math.max(d[p], d[p + 1], d[p + 2]); max = Math.max(max, h); if (h - Math.min(d[p], d[p + 1], d[p + 2]) > 70) teinte++;
        }
        if (max > 24) couches[teinte > 3 ? 2 : max > 150 ? 1 : 0].push([cx, cy]);
      }
      return { src: im.src, im: c, chemins: couches.map(suivre) };
    })());
  }
  function suivre(points) {
    /* Plus proche voisin, cherché dans une grille : le crayon avance de trait en trait. */
    const P = 60, grille = new Map(), cle = (x, y) => Math.floor(x / P) + "," + Math.floor(y / P);
    points.forEach((p) => { const c = cle(p[0], p[1]); (grille.get(c) || grille.set(c, []).get(c)).push(p); });
    const chemin = []; let reste = points.length, ici = [0, 0];
    while (reste) {
      const gx = Math.floor(ici[0] / P), gy = Math.floor(ici[1] / P); let mieux, ou, d2 = Infinity;
      for (let r = 0; r < 40 && !(mieux && r > 1); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const l = grille.get(gx + i + "," + (gy + j)); if (!l) continue;
        for (const p of l) { const d = (p[0] - ici[0]) ** 2 + (p[1] - ici[1]) ** 2; if (d < d2) { d2 = d; mieux = p; ou = l; } }
      }
      if (!mieux) break;
      ou.splice(ou.indexOf(mieux), 1); chemin.push(mieux); ici = mieux; reste--;
    }
    return chemin;
  }
  let n = 0, jeton = 0;
  async function montrer() {
    const moi = ++jeton, k = n % croquis.length;
    let s; try { s = await preparer(k); } catch (e) { return; }
    if (moi !== jeton) return;
    const { src, im, chemins } = s;
    toile.width = im.width; toile.height = im.height;
    scene.style.setProperty("--accent-croquis", croquis[k][0]);
    fond.style.backgroundImage = `url("${src}")`; fond.style.backgroundPosition = croquis[k][1];
    scene.classList.remove("sort"); void scene.offsetWidth; scene.classList.add("entre");
    reperes.forEach((r, i) => { r.className = i === k ? "actif" : ""; });
    if (calme()) { g.drawImage(im, 0, 0); return; }
    const phases = [[0, .45], [.3, .85], [.78, 1]], faits = [0, 0, 0];
    let debut, avant = 0;
    const pas = (t) => {
      if (moi !== jeton) return;
      if (debut === undefined) debut = t;
      avant = Math.min(1, (t - debut) / TRACE);
      phases.forEach(([a, b], i) => {
        const chemin = chemins[i], but = Math.round(chemin.length * Math.max(0, Math.min(1, (avant - a) / (b - a))));
        for (; faits[i] < but; faits[i]++) { const [x, y] = chemin[faits[i]]; g.drawImage(im, x, y, CASE, CASE, x, y, CASE + .5, CASE + .5); }
      });
      if (avant < 1) return requestAnimationFrame(pas);
      /* Les demi-teintes montent en douceur une fois le trait posé. */
      const t0 = t, fin = (u) => { if (moi !== jeton) return; const a = Math.min(1, (u - t0) / 900); g.globalAlpha = a * a * .25; g.drawImage(im, 0, 0); g.globalAlpha = 1; if (a < 1) requestAnimationFrame(fin); else { g.clearRect(0, 0, toile.width, toile.height); g.drawImage(im, 0, 0); } };
      requestAnimationFrame(fin);
    };
    requestAnimationFrame(pas);
  }
  const visible = () => !document.hidden && $("ajout").classList.contains("active") && !$("ajout").classList.contains("compose");
  let ecoule = 0;
  montrer();
  setInterval(() => {
    if (!visible() || calme()) return;
    ecoule += 100;
    if (ecoule === TRACE + TENUE) scene.classList.add("sort");
    if (ecoule >= TRACE + TENUE + SORTIE) { ecoule = 0; n++; montrer(); }
  }, 100);
  reperes.forEach((r, i) => (r.onclick = () => { n = i; ecoule = 0; montrer(); }));
  /* Un toucher sur le dessin passe au suivant. */
  toile.onclick = () => { n++; ecoule = 0; montrer(); };
  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
