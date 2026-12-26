/* Accueil : le viseur balaie une voiture puis l'identifie. Et la pastille de compte. */
(() => {
  const scene = document.querySelector("#ajout .scene");
  const autos = [["supercar", "Porsche 911 GT3 RS", "Supercar"], ["suv", "Rolls-Royce Cullinan", "SUV"], ["hypercar", "Bugatti Chiron", "Hypercar"], ["4x4", "Land Rover Defender", "4x4"], ["sportive", "Mazda MX-5", "Sportive"], ["citadine", "Mini", "Citadine"]];
  const img = scene.querySelector("img"), nom = scene.querySelector("strong"), type = scene.querySelector("span");
  let n = 0;
  const montrer = () => {
    const [f, t, c] = autos[n % autos.length]; img.src = "types/" + f + ".png?v=59"; nom.textContent = t; type.textContent = c;
    scene.classList.remove("joue"); void scene.offsetWidth; scene.classList.add("joue");
  };
  montrer();
  setInterval(() => { if (document.hidden || !$("ajout").classList.contains("active") || document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches) return; n++; montrer(); }, 4200);
  $("btn-compte").onclick = () => { $("btn-settings").click(); $("settings").querySelector(".modal-content").scrollTop = 0; };
})();
