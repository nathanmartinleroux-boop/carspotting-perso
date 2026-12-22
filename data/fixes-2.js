/* SpotGarage — correctif : photos réduites avant enregistrement */
(() => {
  "use strict";
  const preview = document.getElementById("preview");
  if (!preview) return;
  const shrink = (src) => new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const r = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.width * r)); c.height = Math.max(1, Math.round(im.height * r));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.72));
    };
    im.onerror = () => res(null);
    im.src = src;
  });
  preview.addEventListener("load", async () => {
    const src = preview.src;
    if (preview.dataset.reduced || !src.startsWith("data:image/")) return;
    const small = await shrink(src);
    if (!small || small.length >= src.length) return;
    preview.dataset.reduced = "1"; preview.src = small; delete preview.dataset.reduced;
  });
})();
