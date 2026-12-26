/* Accueil : des croquis de style qui se dessinent sous les yeux. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const pret = () => { const s = $("splash"); if (s) { s.classList.add("fini"); setTimeout(() => s.remove(), 600); } };
  /* Sans WebGL, un croquis fixe remplace la scène 3D. */
  if (!window.voiture3d(scene.querySelector("canvas"), pret)) { scene.innerHTML = '<img class="croquis" alt="" src="home/1.webp?v=87">'; pret(); }
  setTimeout(pret, 5000);

  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
