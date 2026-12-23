/* SpotGarage - versions détourées : images à fond transparent ajoutées par l'utilisateur, une par spot. */
(() => {
/* Images conservées à part, pour ne pas remplir le stockage des spots. */
const base = new Promise((ok) => { try { const r = indexedDB.open("spotgarage-decoupes", 1); r.onupgradeneeded = () => r.result.createObjectStore("d"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
const acces = async (mode, f) => { const db = await base; if (!db) return undefined; return new Promise((ok) => { const r = f(db.transaction("d", mode).objectStore("d")); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); }); };
const actif = () => { try { return localStorage.getItem("spotgarage_detour") === "1"; } catch (e) { return false; } };
const regler = (v) => { try { localStorage.setItem("spotgarage_detour", v ? "1" : "0"); } catch (e) {} $("opt-detour").checked = v; };
const montrer = async (img, id) => {
  if (!actif()) return;
  const res = await acces("readonly", (s) => s.get(id));
  if (res && img.isConnected) { img.src = res; img.classList.add("detoure"); img.closest(".spot-card")?.classList.add("decoupe"); }
};
const appliquer = () => $("grid").querySelectorAll(".spot-card > img:not(.detoure)").forEach((im) => montrer(im, Number(im.parentElement.dataset.id)));
new MutationObserver(appliquer).observe($("grid"), { childList: true });
/* Réduit l'image et refuse celles qui n'ont aucune transparence. */
async function preparer(fichier) {
  const im = new Image(), url = URL.createObjectURL(fichier); im.src = url;
  try { await im.decode(); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); x.drawImage(im, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let vides = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) vides++;
  return vides > d.length / 4 * .05 ? c.toDataURL("image/webp", .9) : null;
}
const fichier = document.createElement("input"); fichier.type = "file"; fichier.accept = "image/png,image/webp"; fichier.hidden = true; document.body.appendChild(fichier);
let cible = null;
fichier.onchange = async () => {
  const f = fichier.files[0]; fichier.value = ""; if (!f || !cible) return;
  const res = await preparer(f).catch(() => null);
  if (!res) return alert("Cette image n'a pas de fond transparent. Choisis une version détourée (PNG ou WebP).");
  await acces("readwrite", (s) => s.put(res, cible)); regler(true); renderGrid(); alert("Image détourée ajoutée à ce spot.");
};
$("grid").addEventListener("click", async (e) => {
  const c = e.target.closest(".spot-card"), actions = $("detail-body").querySelector(".actions"); if (!c || !actions) return;
  const id = Number(c.dataset.id), b = document.createElement("button"); b.type = "button"; b.className = "puce";
  const main = $("detail-body").querySelector("img.main"); if (main) montrer(main, id);
  let a = await acces("readonly", (s) => s.get(id));
  b.textContent = a ? "Retirer l'image détourée" : "Ajouter une image détourée";
  b.onclick = async () => {
    if (!a) { cible = id; fichier.click(); return; }
    await acces("readwrite", (s) => s.delete(id)); a = null; b.textContent = "Ajouter une image détourée"; renderGrid();
  };
  actions.appendChild(b);
});
$("opt-detour").checked = actif();
$("opt-detour").onchange = (e) => { regler(e.target.checked); renderGrid(); };
appliquer();
/* Supprime les anciens découpages automatiques. */
try { indexedDB.deleteDatabase("spotgarage-detour"); } catch (e) {}
})();
