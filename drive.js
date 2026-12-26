/* SpotGarage - compte Google : copie et synchronisation des spots dans Google Drive (dossier « SpotGarage »). */
(() => {
  const CLIENT = "865474854457-34lh15u7i2illg9lvs0rgm1c1dnjmcm2.apps.googleusercontent.com";
  const PORTEE = "https://www.googleapis.com/auth/drive.file openid profile";
  const API = "https://www.googleapis.com/drive/v3/files", ENVOI = "https://www.googleapis.com/upload/drive/v3/files";
  const lis = (c, d) => { try { return JSON.parse(localStorage.getItem(c)) ?? d; } catch (e) { return d; } };
  const note = (c, v) => { try { v === null ? localStorage.removeItem(c) : localStorage.setItem(c, JSON.stringify(v)); } catch (e) {} };
  let jeton = lis("spotgarage_google", null), client, enCours = false, attente;
  const valide = () => jeton && jeton.fin > Date.now() + 60000;

  /* ---- Interface dans les réglages ---- */
  const zone = document.createElement("div"); zone.id = "compte-google";
  zone.innerHTML = `<h3>Compte Google</h3><p class="help">Tes spots et tes photos sont copiés dans un dossier « SpotGarage » de ton Drive.</p><div class="profil-google" hidden><img alt="" width="36" height="36" referrerpolicy="no-referrer"><b></b></div><button type="button" class="mini-btn" data-a="sync"></button> <button type="button" class="mini-btn" data-a="sortir">Se déconnecter</button><p class="help" role="status"></p>`;
  $("compte-slot").append(zone); zone.className = "groupe";
  const bSync = zone.querySelector("[data-a=sync]"), bSortir = zone.querySelector("[data-a=sortir]"), etat = zone.querySelector("[role=status]"), carte = zone.querySelector(".profil-google");
  const dire = (t) => { etat.textContent = t; };
  function peindre() {
    const p = lis("spotgarage_profil", null);
    carte.hidden = !p; if (p) { carte.querySelector("b").textContent = p.name || "Connecté"; const im = carte.querySelector("img"); im.hidden = !p.picture; if (p.picture) im.src = p.picture; }
    const pastille = $("btn-compte").querySelector("img"); pastille.hidden = !p?.picture; if (p?.picture) pastille.src = p.picture; $("btn-compte").classList.toggle("relie", !!p);
    bSync.textContent = valide() ? "Synchroniser" : p ? "Se reconnecter" : "Se connecter avec Google"; bSortir.hidden = !p;
    const d = lis("spotgarage_drive_date", null); if (d && !enCours) dire("Dernière synchronisation : " + new Date(d).toLocaleString("fr-FR"));
  }

  /* ---- Connexion ---- */
  const script = document.createElement("script"); script.src = "https://accounts.google.com/gsi/client"; script.async = true; document.head.append(script);
  function connecter() {
    if (!window.google?.accounts?.oauth2) return dire("Google n'a pas encore répondu : vérifie ta connexion puis réessaie.");
    client = client || google.accounts.oauth2.initTokenClient({ client_id: CLIENT, scope: PORTEE,
      callback: async (r) => {
        if (!r.access_token) return dire("Connexion refusée.");
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, "https://www.googleapis.com/auth/drive.file")) return dire("Coche l'accès à Google Drive pour synchroniser.");
        jeton = { t: r.access_token, fin: Date.now() + (Number(r.expires_in) || 3600) * 1000 }; note("spotgarage_google", jeton);
        try { const p = await (await appel("https://www.googleapis.com/oauth2/v3/userinfo")).json(); note("spotgarage_profil", { name: p.name, picture: p.picture }); } catch (e) { note("spotgarage_profil", { name: "Connecté" }); }
        peindre(); synchroniser();
      },
      error_callback: () => dire("La fenêtre Google s'est fermée avant la connexion.") });
    client.requestAccessToken();
  }
  bSync.onclick = () => (valide() ? synchroniser() : connecter());
  bSortir.onclick = () => {
    if (jeton) window.google?.accounts?.oauth2?.revoke(jeton.t, () => {});
    jeton = null; ["spotgarage_google", "spotgarage_profil", "spotgarage_drive_date", "spotgarage_drive_base"].forEach((c) => note(c, null));
    peindre(); dire("Déconnecté. Tes fichiers restent dans ton Drive.");
  };

  /* ---- Appels Drive ---- */
  async function appel(url, options = {}) {
    const r = await fetch(url, { ...options, headers: { ...options.headers, Authorization: "Bearer " + jeton.t } });
    if (r.status === 401) { jeton = null; note("spotgarage_google", null); throw new Error("Session expirée : touche « Se reconnecter »."); }
    if (!r.ok) { let m = ""; try { m = (await r.json()).error.message; } catch (e) {} throw new Error("Drive a répondu " + r.status + (m ? " : " + m : "")); }
    return r;
  }
  const chercher = async (q) => {
    const tout = []; let page = "";
    do { const j = await (await appel(`${API}?pageSize=1000&fields=nextPageToken,files(id,name,appProperties)&q=${encodeURIComponent(q)}${page ? "&pageToken=" + page : ""}`)).json(); tout.push(...j.files); page = j.nextPageToken || ""; } while (page);
    return tout;
  };
  const envoyer = (fiche, contenu, id) => {
    const b = "sg" + Date.now(), corps = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(fiche)}\r\n--${b}\r\nContent-Type: ${contenu.type}\r\n\r\n`, contenu, `\r\n--${b}--`]);
    return appel(`${ENVOI}${id ? "/" + id : ""}?uploadType=multipart`, { method: id ? "PATCH" : "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body: corps });
  };
  const jeter = (id) => appel(`${API}/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: '{"trashed":true}' });
  const enImage = async (src) => (await fetch(src)).blob();
  const recevoir = async (id) => { const b = await (await appel(`${API}/${id}?alt=media`)).blob(); return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^;,]*/, "data:image/jpeg")); r.onerror = ko; r.readAsDataURL(b); }); };
  const empreinte = (s) => { let h = 2166136261; for (let k = 0; k < s.length; k += 31) h = Math.imul(h ^ s.charCodeAt(k), 16777619); return s.length + "-" + (h >>> 0).toString(36); };
  const sansPhoto = ({ photo, ...reste }) => reste;
  const propre = (v) => typeof v === "string" ? v.replace(/[<>"`]/g, "") : Array.isArray(v) ? v.map(propre) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, w]) => [propre(k), propre(w)])) : v;

  /* ---- Synchronisation : rien n'est supprimé sans une suppression faite à la main. ---- */
  async function synchroniser() {
    if (enCours || !valide()) return; enCours = true; bSync.disabled = true;
    try {
      dire("Synchronisation…"); await photosPretes;
      let dossier = (await chercher("name='SpotGarage' and mimeType='application/vnd.google-apps.folder' and trashed=false"))[0]?.id;
      if (!dossier) dossier = (await (await appel(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "SpotGarage", mimeType: "application/vnd.google-apps.folder" }) })).json()).id;
      const fichiers = new Map((await chercher(`'${dossier}' in parents and trashed=false`)).map((f) => [f.name, f]));
      const index = fichiers.get("spotgarage.json"), loin = index ? await (await appel(`${API}/${index.id}?alt=media`)).json() : {};
      const vu = lis("spotgarage_drive_base", {}), suppr = new Set([...(loin.suppr || []), ...lis("spotgarage_suppr", [])]);
      store.items = store.items.filter((i) => !(suppr.has(i.id) && vu[i.id]));
      const ici = new Map(store.items.map((i) => [i.id, i]));
      for (const brut of loin.items || []) {
        if (!brut || !Number.isSafeInteger(brut.id) || typeof brut.marque !== "string" || typeof brut.modele !== "string") continue;
        const r = sansPhoto(propre(brut)), i = ici.get(r.id);
        if (!i) { if (suppr.has(r.id)) continue; const neuf = { ...r, photo: null }; store.items.push(neuf); ici.set(r.id, neuf); }
        else if (vu[r.id] && JSON.stringify(sansPhoto(i)) === vu[r.id].f && JSON.stringify(r) !== vu[r.id].f) Object.assign(i, r);
      }
      const annexes = (await window.SGVitrines.exporter()).photos, base = {};
      let n = 0, envoyees = 0, recues = 0;
      for (const i of store.items) {
        dire(`Synchronisation ${++n}/${store.items.length}…`);
        const avant = vu[i.id] || {}, nom = `s${i.id}.jpg`, f = fichiers.get(nom), h = i.photo ? empreinte(i.photo) : "", hl = f?.appProperties?.k || "";
        if (f && (!i.photo || (h !== hl && h === avant.p))) { i.photo = await recevoir(f.id); recues++; }
        else if (i.photo && h !== hl) { await envoyer(f ? { appProperties: { k: h } } : { name: nom, parents: [dossier], appProperties: { k: h } }, await enImage(i.photo), f?.id); envoyees++; }
        let liste = annexes[i.id] || [];
        const loinListe = []; for (let k = 0; fichiers.has(`s${i.id}-${k}.jpg`); k++) loinListe.push(fichiers.get(`s${i.id}-${k}.jpg`));
        const a = liste.map(empreinte).join(), al = loinListe.map((x) => x.appProperties?.k).join();
        if (a !== al) {
          if (al && (avant.a === undefined ? !a : a === avant.a)) { const recu = []; for (const x of loinListe) recu.push(await recevoir(x.id)); await window.SGVitrines.importer({ photos: { [i.id]: recu } }, [i]); liste = recu; recues += recu.length; }
          else {
            for (let k = 0; k < liste.length; k++) { const x = loinListe[k], e = empreinte(liste[k]); if (x?.appProperties?.k === e) continue; await envoyer(x ? { appProperties: { k: e } } : { name: `s${i.id}-${k}.jpg`, parents: [dossier], appProperties: { k: e } }, await enImage(liste[k]), x?.id); envoyees++; }
            for (const x of loinListe.slice(liste.length)) await jeter(x.id);
          }
        }
        base[i.id] = { f: JSON.stringify(sansPhoto(i)), p: i.photo ? empreinte(i.photo) : "", a: liste.map(empreinte).join() };
      }
      for (const [nom, f] of fichiers) { const m = nom.match(/^s(\d+)(-\d+)?\.jpg$/); if (m && suppr.has(Number(m[1])) && !ici.has(Number(m[1]))) await jeter(f.id); }
      const mesVitrines = (await window.SGVitrines.exporter()).vitrines, vues = new Set(lis("spotgarage_drive_vitrines", []));
      await window.SGVitrines.importer({ vitrines: (loin.vitrines || []).filter((v) => v && (!vues.has(v.id) || mesVitrines.some((x) => x.id === v.id))) }, []);
      save();
      const vitrines = (await window.SGVitrines.exporter()).vitrines, restent = [...suppr].filter((id) => !ici.has(id));
      const contenu = new Blob([JSON.stringify({ app: "SpotGarage", items: store.items.map(sansPhoto), vitrines, suppr: restent })], { type: "application/json" });
      await envoyer(index ? {} : { name: "spotgarage.json", parents: [dossier] }, contenu, index?.id);
      note("spotgarage_drive_base", base); note("spotgarage_drive_vitrines", vitrines.map((v) => v.id)); note("spotgarage_suppr", restent); note("spotgarage_drive_date", Date.now());
      renderGrid(); signalerPhotos("");
      const sans = store.items.filter((i) => !i.photo).length;
      dire(`Synchronisé : ${store.items.length} spot(s), ${envoyees} photo(s) envoyée(s), ${recues} reçue(s)${sans ? `, ${sans} sans photo` : ""}.`);
    } catch (e) { dire(e.message || "La synchronisation a échoué."); }
    finally { enCours = false; bSync.disabled = false; const t = etat.textContent; peindre(); dire(t); }
  }

  /* Après chaque enregistrement, envoi automatique tant que la session est ouverte. */
  const enregistrer = window.save;
  window.save = function () { const ok = enregistrer(); if (!enCours && valide()) { clearTimeout(attente); attente = setTimeout(synchroniser, 4000); } return ok; };
  window.SGDrive = { supprime: (id) => note("spotgarage_suppr", [...new Set([...lis("spotgarage_suppr", []), id])]) };
  peindre(); if (valide()) synchroniser();
})();
