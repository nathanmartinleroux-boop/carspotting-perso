/* Accueil : des croquis de style qui se dessinent sous les yeux. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const toile = scene.querySelector("canvas"), g = toile.getContext("2d");
  const masque = document.createElement("canvas"), m = masque.getContext("2d");
  const NOMBRE = 4, ECHELLE = .2, TRACE = 3600, TENUE = 3600, SORTIE = 900;
  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = () => !document.hidden && $("ajout").classList.contains("active") && !$("ajout").classList.contains("compose");
  const doux = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const prets = {};
  const preparer = (k) => prets[k] || (prets[k] = (async () => {
    const im = new Image(); im.src = "home/" + (k + 1) + ".webp?v=82"; await im.decode();
    const d = await (await fetch("home/" + (k + 1) + ".json?v=82")).json();
    /* Le noir devient transparent : aucun rectangle autour du dessin. */
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height), v = px.data;
    for (let i = 0; i < v.length; i += 4) { const a = Math.max(v[i], v[i + 1], v[i + 2]); if (a) { v[i] = v[i] * 255 / a; v[i + 1] = v[i + 1] * 255 / a; v[i + 2] = v[i + 2] * 255 / a; } v[i + 3] = a; }
    x.putImageData(px, 0, 0);
    /* Trois crayons (haut, milieu, bas) qui avancent chacun de gauche à droite. */
    const milieu = (t) => { let s = 0; for (let i = 1; i < t.length; i += 2) s += t[i]; return s / (t.length / 2); };
    const traits = d.t.map((t) => {
      if (t[0] <= t[t.length - 2]) return t;
      const r = []; for (let i = t.length - 2; i >= 0; i -= 2) r.push(t[i], t[i + 1]); return r;
    }).sort((p, q) => milieu(p) - milieu(q));
    const crayons = [0, 1, 2].map((n) => {
      const segments = []; let total = 0;
      traits.slice(Math.round(n * traits.length / 3), Math.round((n + 1) * traits.length / 3)).sort((p, q) => p[0] - q[0]).forEach((t) => {
        for (let i = 2; i < t.length; i += 2) { const l = Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]); segments.push([t[i - 2], t[i - 1], t[i], t[i + 1], l]); total += l; }
      });
      return { segments, total };
    });
    return { im: c, crayons };
  })().catch((e) => { delete prets[k]; throw e; }));
  let n = 0, image = null, t = 0, avant = null;
  /* Le pinceau, large et dessiné en petit puis agrandi, a des bords doux : on voit le vrai dessin apparaître. */
  function avancer(part) {
    image.crayons.forEach((c) => {
      const but = part * c.total; m.beginPath();
      while (c.i < c.segments.length && c.fait < but) {
        const [x0, y0, x1, y1, l] = c.segments[c.i], pas = Math.min(l - c.dans, but - c.fait);
        const a = l ? c.dans / l : 0, b = l ? (c.dans + pas) / l : 1;
        m.moveTo((x0 + (x1 - x0) * a) * ECHELLE, (y0 + (y1 - y0) * a) * ECHELLE); m.lineTo((x0 + (x1 - x0) * b) * ECHELLE, (y0 + (y1 - y0) * b) * ECHELLE);
        c.fait += pas; c.dans += pas;
        if (c.dans >= l - .01) { c.i++; c.dans = 0; }
      }
      m.stroke();
    });
  }
  function peindre(reste) {
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, toile.width, toile.height);
    g.drawImage(masque, 0, 0, toile.width, toile.height); g.globalCompositeOperation = "source-in"; g.drawImage(image.im, 0, 0);
    g.globalCompositeOperation = "source-over";
    if (reste > 0) { g.globalAlpha = reste; g.drawImage(image.im, 0, 0); g.globalAlpha = 1; }
  }
  const pret = () => { const s = $("splash"); if (s) { s.classList.add("fini"); setTimeout(() => s.remove(), 600); } };
  async function charger() {
    image = null;
    let p; try { p = await preparer(n % NOMBRE); } catch (e) { pret(); return; }
    p.crayons.forEach((c) => Object.assign(c, { i: 0, dans: 0, fait: 0 }));
    toile.width = p.im.width; toile.height = p.im.height;
    masque.width = Math.ceil(p.im.width * ECHELLE); masque.height = Math.ceil(p.im.height * ECHELLE);
    m.lineWidth = 9; m.lineCap = m.lineJoin = "round"; m.strokeStyle = "#000";
    image = p; t = 0; toile.style.opacity = 1; pret();
    preparer((n + 1) % NOMBRE).catch(() => {});
  }
  function pas(maintenant) {
    requestAnimationFrame(pas);
    const dt = Math.min(34, maintenant - (avant ?? maintenant)); avant = maintenant;
    if (!image || !visible()) return;
    if (calme()) { g.drawImage(image.im, 0, 0); return; }
    t += dt;
    if (t < TRACE + 200) { avancer(doux(t / TRACE) * .5 + Math.min(1, t / TRACE) * .5); peindre(doux((t / TRACE - .5) / .5)); }
    else if (t > TRACE + TENUE) {
      toile.style.opacity = 1 - doux((t - TRACE - TENUE) / SORTIE);
      if (t > TRACE + TENUE + SORTIE) { n++; charger(); }
    }
  }
  setTimeout(() => charger(), 0); requestAnimationFrame(pas); setTimeout(pret, 4000);
  /* Un toucher sur le dessin passe au suivant. */
  toile.onclick = () => { n++; charger(); };

  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
