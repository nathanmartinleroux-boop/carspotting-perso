/* Accueil : des croquis de style qui se dessinent sous les yeux. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const toile = scene.querySelector("canvas"), g = toile.getContext("2d");
  const masque = document.createElement("canvas"), m = masque.getContext("2d");
  const NOMBRE = 4, CRAYONS = 7, TRACE = 4200, LAVIS = 1400, TENUE = 3200, SORTIE = 800;
  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = () => !document.hidden && $("ajout").classList.contains("active") && !$("ajout").classList.contains("compose");
  const prets = {};
  const preparer = (k) => prets[k] || (prets[k] = (async () => {
    const im = new Image(); im.src = "home/" + (k + 1) + ".webp?v=81"; await im.decode();
    const d = await (await fetch("home/" + (k + 1) + ".json?v=81")).json();
    /* Les grands traits d'abord, répartis entre plusieurs crayons qui avancent ensemble. */
    const crayons = Array.from({ length: CRAYONS }, () => ({ segments: [], total: 0 }));
    d.t.forEach((t) => {
      const c = crayons.reduce((x, y) => (y.total < x.total ? y : x));
      for (let i = 2; i < t.length; i += 2) { const l = Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]); c.segments.push([t[i - 2], t[i - 1], t[i], t[i + 1], l]); c.total += l; }
    });
    /* Le noir devient transparent : aucun rectangle autour du dessin. */
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height), v = px.data;
    for (let i = 0; i < v.length; i += 4) { const a = Math.max(v[i], v[i + 1], v[i + 2]); if (a) { v[i] = v[i] * 255 / a; v[i + 1] = v[i + 1] * 255 / a; v[i + 2] = v[i + 2] * 255 / a; } v[i + 3] = a; }
    x.putImageData(px, 0, 0);
    return { im: c, crayons };
  })().catch((e) => { delete prets[k]; throw e; }));
  let n = 0, image = null, t = 0, avant = null;
  /* Dévoile l'image le long des segments : le trait avance, sans bloc ni découpe. */
  function avancer(part) {
    image.crayons.forEach((c, k) => {
      const but = part * c.total; m.beginPath();
      while (c.i < c.segments.length && c.fait < but) {
        const [x0, y0, x1, y1, l] = c.segments[c.i], reste = l - c.dans, pas = Math.min(reste, but - c.fait);
        const a = l ? c.dans / l : 0, b = l ? (c.dans + pas) / l : 1;
        m.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a); m.lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
        c.fait += pas; c.dans += pas; c.pointe = [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b];
        if (c.dans >= l - .01) { c.i++; c.dans = 0; }
      }
      m.stroke();
    });
  }
  function peindre(part, lavis) {
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, toile.width, toile.height);
    g.drawImage(masque, 0, 0); g.globalCompositeOperation = "source-in"; g.drawImage(image.im, 0, 0);
    g.globalCompositeOperation = "source-over";
    if (lavis > 0) { g.globalAlpha = lavis; g.drawImage(image.im, 0, 0); g.globalAlpha = 1; }
    if (part < 1) { g.fillStyle = "#fff"; image.crayons.forEach((c) => { if (c.pointe && c.i < c.segments.length) { g.beginPath(); g.arc(c.pointe[0], c.pointe[1], 2.6, 0, 7); g.fill(); } }); }
  }
  async function charger() {
    image = null;
    let p; try { p = await preparer(n % NOMBRE); } catch (e) { return; }
    p.crayons.forEach((c) => Object.assign(c, { i: 0, dans: 0, fait: 0, pointe: null }));
    toile.width = masque.width = p.im.width; toile.height = masque.height = p.im.height;
    m.lineWidth = 7; m.lineCap = m.lineJoin = "round"; m.strokeStyle = "#000";
    image = p; t = 0; toile.style.opacity = 1;
    preparer((n + 1) % NOMBRE).catch(() => {});
  }
  function pas(maintenant) {
    requestAnimationFrame(pas);
    const dt = Math.min(50, maintenant - (avant ?? maintenant)); avant = maintenant;
    if (!image || !visible()) return;
    if (calme()) { g.drawImage(image.im, 0, 0); return; }
    t += dt;
    if (t < TRACE + LAVIS + 100) {
      const x = Math.min(1, t / TRACE), part = x * x * (3 - 2 * x) * .6 + x * .4; /* départ et arrivée en douceur */
      avancer(part);
      peindre(part, Math.max(0, Math.min(1, (t - TRACE * .85) / LAVIS)));
    } else if (t > TRACE + LAVIS + TENUE) {
      toile.style.opacity = Math.max(0, 1 - (t - TRACE - LAVIS - TENUE) / SORTIE);
      if (t > TRACE + LAVIS + TENUE + SORTIE) { n++; charger(); }
    }
  }
  charger(); requestAnimationFrame(pas);
  /* Un toucher sur le dessin passe au suivant. */
  toile.onclick = () => { n++; charger(); };

  /* Les derniers spots, sous les boutons. */
  const bande = document.createElement("div"); bande.id = "derniers"; $("ajout").append(bande);
  const derniers = () => {
    const l = [...store.items].sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 8);
    bande.hidden = !l.length;
    bande.replaceChildren(...l.map((i) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", i.marque + " " + i.modele);
      if (i.photo) { const im = document.createElement("img"); im.src = i.photo; im.alt = ""; b.append(im); } else b.innerHTML = silhouetteDe(i);
      const nom = document.createElement("span"); nom.textContent = i.modele; b.append(nom);
      b.onclick = () => document.querySelector(".tab[data-tab=liste]").click();
      return b;
    }));
  };
  derniers(); setTimeout(derniers, 2500);
  document.querySelector(".tab[data-tab=ajout]").addEventListener("click", derniers);
  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
