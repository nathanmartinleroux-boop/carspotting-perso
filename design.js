/* Accueil : une voiture à la fois, présentée comme en vitrine. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const autos = [["hypercar", "Bugatti Chiron", "Hypercar"], ["suv", "Rolls-Royce Cullinan", "SUV"], ["4x4", "Land Rover Defender", "4x4"], ["sportive", "Mazda MX-5", "Sportive"], ["citadine", "Mini", "Citadine"]];
  const imgs = scene.querySelectorAll("img"), nom = scene.querySelector("strong"), type = scene.querySelector("span");
  let n = 0;
  const montrer = () => {
    const [f, t, c] = autos[n % autos.length]; imgs.forEach((i) => (i.src = "types/" + f + ".png?v=59")); nom.textContent = t; type.textContent = c;
    scene.classList.remove("joue"); void scene.offsetWidth; scene.classList.add("joue");
  };
  montrer();
  setInterval(() => { if (document.hidden || !$("ajout").classList.contains("active") || document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches) return; n++; montrer(); }, 6000);
  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
