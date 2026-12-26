/* SpotGarage - icônes au trait et diagnostic des photos. */
(() => {
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    ajout: svg('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>')
  };
  $("btn-settings").innerHTML = svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>');
  document.querySelectorAll(".photo-box .pi").forEach((e, i) => { e.innerHTML = i ? svg('<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>') : I.ajout; });

  const essai = (src) => new Promise((ok) => { const im = new Image(); const t = setTimeout(() => ok("délai dépassé"), 10000); im.onload = () => { clearTimeout(t); ok("OK " + im.naturalWidth + " px"); }; im.onerror = () => { clearTimeout(t); ok("échec"); }; im.src = src; });
  $("diag-btn").onclick = async () => {
    const out = $("diag-out"), l = []; const log = (x) => { l.push(x); out.textContent = l.join("\n"); };
    log("Diagnostic v39");
    log("Cache actif : " + (navigator.serviceWorker?.controller ? "oui" : "non"));
    try {
      const r = await fetch("https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=5&gsrsearch=Alpine%20A110&prop=imageinfo&iiprop=url&iiurlwidth=500");
      const p = Object.values((await r.json()).query?.pages || {});
      log("Recherche : code " + r.status + ", " + p.length + " résultats");
      const u = p[0]?.imageinfo?.[0]?.thumburl; if (!u) return;
      log("Affichage direct : " + await essai(u));
      try { const f = await fetch(u); log("Téléchargement : code " + f.status); } catch (e) { log("Téléchargement : " + e.message); }
      log("Relais : " + await essai(relaisPhoto(u)));
      log(u.slice(0, 120));
    } catch (e) { log("Recherche : " + e.message); }
  };

  /* Accueil : le formulaire n'apparaît qu'après une photo ou à la demande. La dernière photo habille l'écran. */
  const ajout = $("ajout"), titre = ajout.querySelector(".section-head h2"), texte = ajout.querySelector(".section-head p");
  const composer = (on) => { ajout.classList.toggle("compose", on); titre.textContent = on ? "Nouveau spot" : "Chaque voiture a une histoire."; };
  texte.textContent = "Photographie-la, l'appli l'identifie.";
  const scene = document.createElement("div"); scene.className = "scene"; scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = '<figure><img alt="" width="600" height="195"><img alt="" width="600" height="195" class="reflet"></figure><p><strong></strong><span></span></p>';
  ajout.querySelector(".section-head").prepend(scene);
  const manuel = document.createElement("button"); manuel.type = "button"; manuel.id = "manual"; manuel.textContent = "Saisir sans photo"; manuel.onclick = () => composer(true);
  $("form").before(manuel);
  ["input-cam", "input-gal"].forEach((id) => $(id).addEventListener("change", () => composer(true)));
  document.addEventListener("click", (e) => { if (e.target.closest("#btn-spot-this")) composer(true); }, true);
  $("form").addEventListener("submit", () => { if (!$("marque").value) { composer(false); } });
  composer(false);
  /* Célébration à l'enregistrement d'un spot. */
  let dernier = store.items[0]?.id;
  $("form").addEventListener("submit", () => {
    const i = store.items[0]; if (!i || i.id === dernier) return; dernier = i.id;
    const note = findCar(i.marque, i.modele)?.note || i.note || 0, v = document.createElement("div");
    v.className = "fete"; v.setAttribute("role", "status");
    v.innerHTML = (i.photo ? `<img src="${i.photo}" alt="">` : "") + `<div><p>Ajoutée à ta collection</p><h2>${esc(i.marque)}<br>${esc(i.modele)}</h2>${note ? jauge(note) + `<p>${esc(rName(i))} · ${note}/10</p>` : ""}<p class="n">${store.items.length} ${store.items.length > 1 ? "spots" : "spot"}</p></div>`;
    const fin = () => { v.classList.add("sort"); setTimeout(() => v.remove(), 450); };
    v.onclick = fin; setTimeout(fin, 3200); document.body.appendChild(v); navigator.vibrate?.(30);
  });
  /* Encyclopédie : la liste des marques devient une grille de logos. */
  const choix = $("enc-marque"), ouvrir = document.createElement("button"); ouvrir.type = "button"; ouvrir.className = "marque-btn";
  choix.classList.add("hidden"); choix.after(ouvrir);
  const libelle = () => { ouvrir.innerHTML = "<img alt=''><span>" + esc(choix.value || "Marques") + "</span><span style='flex:0'>›</span>"; const im = ouvrir.querySelector("img"); if (choix.value) setLogo(im, choix.value); else im.remove(); };
  libelle();
  ouvrir.onclick = () => {
    const v = document.createElement("div"); v.className = "marques"; v.setAttribute("role", "dialog");
    v.innerHTML = '<header><input type="search" placeholder="Chercher une marque" aria-label="Chercher une marque"><button type="button" class="fermer">Fermer</button></header><div class="grille"></div>';
    const g = v.querySelector(".grille"), n = {}; CARS_DB.forEach((c) => { n[c.marque] = (n[c.marque] || 0) + 1; });
    [["", "Toutes", CARS_DB.length], ...Object.keys(n).sort((a, b) => a.localeCompare(b, "fr")).map((m) => [m, m, n[m]])].forEach(([val, nom, nb]) => {
      const b = document.createElement("button"); b.type = "button"; if (choix.value === val) b.className = "on";
      b.innerHTML = (val ? "<img alt='' loading='lazy'>" : "") + "<span>" + esc(nom) + "</span><small>" + nb + "</small>";
      if (val) setLogo(b.querySelector("img"), val);
      b.onclick = () => { choix.value = val; choix.dispatchEvent(new Event("input", { bubbles: true })); libelle(); v.remove(); };
      g.appendChild(b);
    });
    v.querySelector("input").oninput = (e) => { const q = norm(e.target.value); g.querySelectorAll("button").forEach((b) => { b.hidden = !norm(b.querySelector("span").textContent).includes(q); }); };
    v.querySelector(".fermer").onclick = () => v.remove();
    document.body.appendChild(v);
  };
  /* Les cartes apparaissent au fil du défilement. */
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -40px" });
    const voir = (root) => root.querySelectorAll(".spot-card:not(.reveal), .enc-card:not(.reveal)").forEach((c) => { c.classList.add("reveal"); io.observe(c); });
    ["grid", "enc-grid"].forEach((id) => { new MutationObserver(() => voir($(id))).observe($(id), { childList: true }); voir($(id)); });
  }
})();
