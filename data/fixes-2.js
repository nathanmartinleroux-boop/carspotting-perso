/* SpotGarage — correctifs : stockage des photos, photos de modèles */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const compress = (src, max, q) => new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.width * r)); c.height = Math.max(1, Math.round(im.height * r));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      stockRes = c.toDataURL("image/jpeg", q); res(stockRes);
    };
    im.onerror = () => res(src);
    im.src = src;
  })();
  window.readPhoto = function (file) {
    if (!file.type.startsWith("image/")) { alert("Ce fichier n'est pas une image."); return; }
    const r = new FileReader();
    im.onload = async () => {
      const img = $("preview"); let src = r.result;
      $("photo-meta").text