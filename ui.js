/* SpotGarage - icônes au trait et diagnostic des photos. */
(() => {
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    ajout: svg('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    liste: svg('<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'),
    stats: svg('<path d="M4 17a8 8 0 1 1 16 0M12 17l4-6"/>'),
    enc: svg('<path d="M12 6c-2-1.5-5-1.5-8-.5v13c3-1 6-1 8 .5 2-1.500 5-1.500 8-.500v-13c-3-1-6-1-8 .500zM12 6v13"/>'),
    learn: svg('<path d="M2 9l10-4.500L22 9l-10 4.500zM6 11v5c4 3 8 3 12 0v-5"/>')
  };
  document.querySelectorAll(".tab").forEach((t) => { t.querySelector(".ti").innerHTML = I[t.dataset.tab] || ""; });
  $("btn-settings").innerHTML = svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>');
  document.querySelectorAll(".photo-box .pi").forEach((e, i) => { e.innerHTML = i ? svg('<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>') : I.ajout; });

  const essai = (src) => new Promise((ok) => { const im = new Image(); const t = setTimeout(() => ok("délai dépassé"), 10000); im.onload = () => { clearTimeout(t); ok("OK " + im.naturalWidth + " px"); }; im.onerror = () => { clearTimeout(t); ok("échec"); }; im.src = src; });
  $("diag-btn").onclick = async () => {
    const out = $("diag-out"), l = []; const log = (x) => { l.push(x); out.textContent = l.join("\n"); };
    log("Diagnostic v32");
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
})();
