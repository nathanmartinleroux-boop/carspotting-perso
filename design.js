/* Accueil : des croquis de style qui se dessinent sous les yeux. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const pret = () => { const s = $("splash"); if (s) { s.classList.add("fini"); setTimeout(() => s.remove(), 600); } };
  /* La 3D (1 Mo) se charge après le premier affichage. Sans WebGL ou hors ligne, un croquis fixe la remplace. */
  const croquis = () => { scene.innerHTML = '<img class="croquis" alt="" src="home/1.webp?v=98">'; pret(); };
  const s = document.createElement("script"); s.src = "voiture3d.js?v=98"; s.onerror = croquis;
  s.onload = () => { if (!window.voiture3d(scene.querySelector("canvas"), pret)) croquis(); };
  requestAnimationFrame(() => setTimeout(() => document.body.appendChild(s), 0));
  setTimeout(pret, 3500);

  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
