/* SpotGarage - reconnaissance : Gemini (principal), Google Vision (secours). */
const GEM_KEY = () => (localStorage.getItem("spotgarage_gemini_key") || "").replace(/["'`\s]/g, "");
/* Flash-Lite d'abord (le plus rapide) ; Flash, réflexion réduite, en renfort. */
const LITE = { id: "gemini-3.5-flash-lite", ms: 9000 }, LAST = { id: "gemini-flash-lite-latest", ms: 9000 }, FLASH = { id: "gemini-flash-latest", think: { thinkingLevel: "low" } };
const GEM_PHOTO = [LITE, LAST, FLASH], GEM_TEXT = [LITE, FLASH, LAST];
let aiSuggestion = null, aiSpec = null, scanId = 0;

async function fetchJson(url, opts, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal }), j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error("HTTP " + r.status + " " + String((j.error && j.error.message) || "").slice(0, 160)); e.status = r.status; throw e; }
    return j;
  } catch (e) { if (e.name === "AbortError") throw new Error("délai dépassé"); throw e; }
  finally { clearTimeout(t); }
}
const photoB64 = (src, max) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => { const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85).split(",")[1]); };
  im.onerror = () => rej(new Error("photo illisible"));
  im.src = src;
});
async function unModele(m, parts, key, liste, delai) {
  const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models/" + m.id + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", ...(m.think ? { thinkingConfig: m.think } : {}) } }) }, delai);
  const text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
  const o = JSON.parse(text.replace(/```(json)?/g, "").trim());
  return Array.isArray(o) && !liste ? o[0] : o;
}
async function askGemini(parts, key, models = GEM_PHOTO, liste = false) {
  const delai = (m) => m.ms || (models === GEM_TEXT ? (liste ? 90000 : 30000) : 12000);
  let last, reste = models;
  /* Photo : si le premier modèle n'a pas répondu en 3,5 s (ou a échoué), le second part sans attendre. */
  if (models === GEM_PHOTO) {
    let lancer; const relais = new Promise((ok) => { lancer = ok; }), minuteur = setTimeout(lancer, 3500);
    let gagne = false;
    const premier = unModele(models[0], parts, key, liste, delai(models[0])).then((r) => { gagne = true; return r; }, (e) => { lancer(); throw e; });
    const second = relais.then(() => { if (gagne) throw new Error("inutile"); return unModele(models[1], parts, key, liste, delai(models[1])); });
    try { return await Promise.any([premier, second]); }
    catch (e) { last = e.errors?.[0] || e; if (/API key|HTTP 40[13]/i.test(last.message)) throw last; reste = models.slice(2); }
    finally { clearTimeout(minuteur); }
  }
  for (const m of reste) {
    try { return await unModele(m, parts, key, liste, delai(m)); }
    catch (e) { last = e; if (e.status === 401 || e.status === 403 || /API key/i.test(e.message)) break; }
  }
  throw last;
}
const CONSIGNE_PREPA = SIGNES_PREPA.map(([n, b, s, c]) => `- ${n}${c ? " (constructeur)" : ""}, sur ${b} : ${s}`).join("\n");
const PROMPT = `Identifie précisément la voiture principale visible. Procède par indices : badges et inscriptions, plaque ou numéro de série, livrée, phares, feux arrière, boucliers, jantes, proportions.
Détermine toujours la génération, sans te fier à la seule silhouette :
- Porsche 911 : G (1974-1989, pare-chocs à soufflets) ; 964 (1989-1994, boucliers lisses, phares dressés) ; 993 (1994-1998, phares ovales très inclinés, ailes arrière larges) ; 996 (1998-2005, phares « œuf au plat ») ; 997 (2004-2012, phares ovales, clignotants séparés) ; 991 (2012-2019, plus longue, feux arrière fins et séparés) ; 992 (2019 et après, bandeau lumineux arrière, poignées affleurantes).
- Bentley Continental GT : I (2003-2011, flancs ronds et lisses) ; II (2011-2018, arête de hanche arrière très marquée) ; III (2018-2024, phares taillés comme du cristal, feux arrière ovales) ; IV (2024 et après, un seul phare par côté).
Vérifie toujours si la voiture est préparée, avant de nommer la version d'usine :
${CONSIGNE_PREPA}
Si un de ces signes est visible : "preparer" = le préparateur, "brand" = la marque de la voiture de base (sauf pour les constructeurs indiqués, où "brand" est leur nom), "model" = le modèle de base, "edition" = le nom du kit ou de la version du préparateur. Un kit large ou une peinture inhabituelle seuls ne suffisent pas : sans signe identifiable, laisse "preparer" vide.
Cherche les séries très limitées, exemplaires uniques, collaborations et préparations : Singer (base 964, « Reimagined by Singer »), Porsche Sonderwunsch, McLaren MSO, Bugatti sur mesure (Solitaire, Sur Mesure), Ferrari Special Projects, Lamborghini Ad Personam, Rolls-Royce Coachbuild, Bentley Mulliner, Brabus, Mansory, Manthey, RUF, livrées de marques de luxe. N'annonce une série, un préparateur ou une collaboration que si un indice visible le prouve ; sinon laisse "edition" vide.
Réponds uniquement en JSON valide, sans Markdown : {"brand":"marque","model":"nom commercial sans la marque","generation":"code ou chiffre de génération","variant":"version ou finition","preparer":"","edition":"série spéciale, exemplaire unique, collaboration ou préparation prouvée, sinon vide","clue":"indice visible décisif, en moins de 12 mots","year":0,"power":0,"production":0,"price_eur":0,"category":"","plate":"","confidence":0.0,"alternatives":[{"brand":"","model":"","variant":""}]}. year, power (ch), production (exemplaires) et price_eur : 0 si tu n'es pas sûr. plate : la plaque d'immatriculation de cette voiture, recopiée telle quelle, uniquement si chaque caractère est lisible, sinon vide. confidence entre 0 et 1, basse en cas de doute.`;
/* La première réponse s'affiche tout de suite. Le modèle plus précis ne repasse qu'en cas de doute réel, sans faire attendre. */
async function identifier(parts, key, affiner) {
  const r = await askGemini(parts, key);
  const doute = !r || !r.brand || (Number(r.confidence) || 0) < 0.8 || r.preparer || r.edition;
  if (doute) {
    const avis = askGemini(parts, key, [{ ...FLASH, ms: 25000 }]).then((s) => (s && s.brand && s.model ? s : null), () => null);
    if (!r || !r.brand || !r.model) return (await avis) || r;
    if (!affiner) return (await avis) || r; /* import en série : on attend le second avis */
    avis.then((s) => s && affiner(s));
  }
  return r;
}
/* Fiche technique demandée après coup, en texte seul : la reconnaissance n'attend pas. */
const SPECS_IA = [["moteur", "Moteur"], ["puissance", "Puissance"], ["couple", "Couple"], ["transmission", "Transmission"], ["boite", "Boîte"], ["zero_cent", "0 à 100 km/h"], ["vmax", "Vitesse maxi"], ["poids", "Poids"], ["carrosserie", "Carrosserie"], ["annees", "Années"], ["production", "Production"]];
async function detailler(r, key) {
  const nom = [r.preparer, r.brand, r.model, r.generation, r.variant, r.edition, r.year || ""].filter(Boolean).join(" ");
  const o = await askGemini([{ text: `Fiche technique de cette voiture : ${nom}. JSON seul, valeurs en français avec unités, chaîne vide si tu n'es pas sûr : {${SPECS_IA.map(([k]) => `"${k}":""`).join(",")},"signes":["deux ou trois détails visibles qui la distinguent des versions proches"]}` }], key, GEM_TEXT);
  const fiche = {}; SPECS_IA.forEach(([k]) => { if (typeof o[k] === "string" || typeof o[k] === "number") { const v = String(o[k]).trim().slice(0, 60); if (v && v !== "0") fiche[k] = v; } });
  const signes = (Array.isArray(o.signes) ? o.signes : []).filter((x) => typeof x === "string").slice(0, 3).map((x) => x.slice(0, 140));
  return { fiche, signes };
}
const grilleSpecs = (d) => `<div class="specs">${SPECS_IA.filter(([k]) => d.fiche[k]).map(([k, t]) => `<div class="spec"><span>${t}</span><b>${esc(d.fiche[k])}</b></div>`).join("")}</div>${d.signes.length ? `<ul class="signes">${d.signes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<p class="src-line">Valeurs estimées par l'IA, à vérifier.</p>`;
let specsIA = null;
function chargerSpecs(r, key, id) {
  const zone = $("ai-specs"); specsIA = null; zone.innerHTML = '<p class="src-line chargement">Fiche technique en cours</p>';
  const ticket = ++chargerSpecs.n;
  detailler(r, key).then((d) => { if (id !== scanId || ticket !== chargerSpecs.n) return; specsIA = { pour: r.brand, ...d }; zone.innerHTML = grilleSpecs(d); },
    () => { if (id === scanId && ticket === chargerSpecs.n) zone.innerHTML = ""; });
}
chargerSpecs.n = 0;

/* Une série spéciale absente de la fiche trouvée garde son nom complet. */
const couvre = (car, r) => r.preparer ? mots(car.marque + " " + car.modele).includes(mots(r.preparer)[0]) && mots(r.edition).every((w) => mots(car.marque + " " + car.modele).includes(w)) : !r.edition || mots(r.edition).filter((w) => !mots(car.marque).includes(w)).every((w) => mots(car.modele).includes(w));
const nomComplet = (r) => [...new Set([r.preparer && !flat(r.brand).includes(flat(r.preparer)) ? r.preparer : "", r.model, r.generation, r.variant, r.edition].filter(Boolean).join(" ").split(/\s+/))].join(" ");
const flat = (s) => norm(s).replace(/[^a-z0-9]+/g, "");
const BRAND_ALIAS = { vw: "volkswagen", chevy: "chevrolet", mercedes: "mercedesbenz", mercedesamg: "mercedesbenz", alfa: "alfaromeo", delorean: "dmc", bmwm: "bmw" };
const brandKey = (b) => BRAND_ALIAS[flat(b)] || flat(b);
/* Correspondance stricte : tous les mots du nom de la fiche doivent figurer dans la réponse ; la fiche la plus précise gagne. */
const TUNERS = [...SIGNES_PREPA.map((p) => flat(p[0].replace(/ (sportsline|automotive)$/i, ""))), "prior"];
const mots = (v) => norm(String(v || "")).match(/[a-z0-9]+/g) || [];
function rankCars(r) {
  /* Une voiture préparée se cherche d'abord sous le nom du préparateur ; à défaut, rien plutôt que la version d'usine. */
  if (r.preparer && !brandKey(r.brand).includes(flat(r.preparer))) {
    const p = flat(r.preparer), marque = CAR_BRANDS.find((m) => flat(m).includes(p) || p.includes(flat(m)));
    if (!marque) return [];
    const vus = new Set(mots([r.brand, r.model, r.generation, r.variant, r.edition].join(" ")));
    /* Tous les mots de la fiche doivent avoir été lus (hors noms de marques de base) : mieux vaut aucune fiche qu'une mauvaise. */
    const libres = new Set([...mots(marque), "mercedes", "benz", "amg", "bmw", "audi", "porsche", "lamborghini", "ferrari", "mclaren", "land", "rover"]);
    return CARS_DB.filter((c) => c.marque === marque).map((c) => ({ car: c, w: mots(c.modele).filter((x) => !libres.has(x)) }))
      .filter((x) => x.w.length && x.w.every((m) => vus.has(m))).map((x) => ({ car: x.car, score: x.w.length })).sort((a, b) => b.score - a.score).slice(0, 4);
  }
  const bk = brandKey(r.brand); if (!bk) return [];
  const vus = new Set(mots([r.model, r.generation, r.variant].filter(Boolean).join(" ")));
  const colle = flat([r.model, r.variant].filter(Boolean).join(""));
  if (!vus.size) return [];
  return CARS_DB.filter((c) => brandKey(c.marque) === bk && (!TUNERS.some((t) => flat(c.marque).includes(t)) || TUNERS.some((t) => flat(r.brand).includes(t)))).map((c) => {
    const nom = String(c.modele).replace(/\([^)]*\)/g, " "), need = [...new Set(mots(nom))].filter((w) => !mots(c.marque).includes(w));
    const gen = (String(c.modele).match(/\(([^)]*)\)/) || [])[1];
    const code = (v) => (String(v || "").toLowerCase().match(/\b(\d{3}|[a-z]\d{2,3})\b/g) || []), ici = code(gen), lu = code(r.generation);
    const contraire = ici.length && lu.length && !ici.some((x) => lu.includes(x));
    const ok = !contraire && need.length && (need.every((w) => vus.has(w)) || flat(nom) === colle);
    let score = need.length * 10;
    if (gen && vus.has(flat(gen))) score += 5;
    if (r.year && c.annee) score -= Math.min(6, Math.abs(r.year - c.annee) / 3);
    return ok ? { car: c, score, full: true, any: true } : null;
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 6);
}
/* La plaque reste sur le téléphone et dans ta sauvegarde : ni classement, ni carte partagée, ni lien ami. */
const lirePlaques = () => localStorage.getItem("paddock_plaques") !== "non";
const plaqueDe = (r) => { const p = String(r?.plate || "").toUpperCase().replace(/\s+/g, " ").trim(); return lirePlaques() && /^[A-Z0-9][A-Z0-9 .-]{2,11}$/.test(p) && /\d/.test(p) ? p : ""; };
const plaqueCle = (p) => String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
function applyUnknown(r) {
  /* Préparation sans fiche : la marque affichée est celle du préparateur, suivie de sa version et du modèle de base. */
  const p = flat(r.preparer), prep = p ? CAR_BRANDS.find((m) => flat(m).includes(p)) : "";
  $("marque").value = String(prep || r.brand).slice(0, 40);
  $("modele").value = (prep && !brandKey(r.brand).includes(p) ? [...new Set([r.edition, r.model, r.generation].filter(Boolean).join(" ").split(/\s+/))].filter((w) => flat(w) !== p).join(" ") : nomComplet(r)).slice(0, 60);
  updateBrandLogo(); showModelCard();
  aiSpec = { annee: +r.year || null, puissance: +r.power || null, prod: +r.production ? r.production + " ex." : "", prixCourant: +r.price_eur || null, prepa: r.preparer || "", serie: r.edition || "" };
  if (aiSpec.prixCourant) $("prix-perso").value = aiSpec.prixCourant;
  if (CATS.includes(r.category)) $("categorie").value = r.category;
  showRarity(noteRarete(aiSpec));
}
function showResult(r, source) {
  const plaque = plaqueDe(r), champ = $("immat");
  if (!champ.value.trim() || champ.value === champ.dataset.auto) { champ.value = plaque; champ.dataset.auto = plaque; }
  const ranked = rankCars(r), best = ranked[0]?.car && couvre(ranked[0].car, r) ? ranked[0].car : null;
  const conf = Number(r.confidence) || 0, name = best ? best.marque + " " + best.modele : r.brand + " " + nomComplet(r);
  aiSuggestion = { car: best || { marque: r.brand, modele: r.model }, src: [source] };
  if (best) { applyCandidate(best); aiSpec = null; }
  else if (source === "Gemini") applyUnknown(r);
  else { $("marque").value = String(r.brand || "").slice(0, 40); $("modele").value = ""; updateBrandLogo(); showModelCard(); }
  const unresolved = !best && source !== "Gemini";
  $("ai-text").innerHTML = `${unresolved ? "Aucun modèle précis reconnu" : `Véhicule identifié : <b>${esc(name)}</b>`}${conf ? `<div class="src-line">Confiance : ${Math.round(Math.min(1, conf) * 100)} %</div>` : ""}${r.clue ? `<div class="src-line">Indice : ${esc(String(r.clue).slice(0, 120))}</div>` : ""}${!best && !unresolved ? `<div class="src-line">Pas encore de fiche pour ce modèle : le formulaire est rempli avec une estimation, à vérifier.</div>` : ""}<div class="sugg-list"></div>`;
  const list = $("ai-text").querySelector(".sugg-list");
  const suggestions = ranked.map((x) => ({ car: x.car, label: x.car.marque + " " + x.car.modele }));
  (r.alternatives || []).filter((a) => a && a.brand && a.model).forEach((a) => {
    const match = rankCars(a)[0];
    if (match && !suggestions.some((x) => x.car === match.car)) suggestions.push({ car: match.car, label: match.car.marque + " " + match.car.modele });
  });
  if (suggestions.length) list.insertAdjacentHTML("beforebegin", `<div class="src-line">Propositions ${esc(source)}</div>`);
  const chip = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = label; b.onclick = fn; list.appendChild(b); };
  suggestions.slice(0, 3).forEach((x) => chip((source === "Gemini" ? "Gemini · " : "") + x.label, () => { aiSpec = null; aiSuggestion = { car: x.car, src: [source] }; applyCandidate(x.car); }));
}
/* Secours Google Vision : on lit les libellés web et on cherche la fiche dont le nom y figure. */
async function askVision(b64) {
  const j = await fetchJson("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(GV_KEY()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests: [{ image: { content: b64 }, features: [{ type: "WEB_DETECTION", maxResults: 20 }, { type: "LOGO_DETECTION", maxResults: 3 }] }] }) }, 15000);
  const x = (j.responses || [])[0] || {}, w = x.webDetection || {};
  if (x.error) throw new Error(x.error.message);
  const texts = [...(w.bestGuessLabels || []).map((l) => l.label), ...(w.webEntities || []).map((e) => e.description), ...(x.logoAnnotations || []).map((l) => l.description)].filter(Boolean);
  const all = " " + norm(texts.join(" ")).replace(/[^a-z0-9]+/g, " ") + " ";
  const has = (s) => all.includes(" " + norm(s).replace(/[^a-z0-9]+/g, " ").trim() + " ");
  const brand = CAR_BRANDS.filter(has).sort((a, b) => b.length - a.length)[0];
  if (!brand) throw new Error("aucune marque lue (" + (texts.slice(0, 4).join(", ") || "rien") + ")");
  const car = CARS_DB.filter((c) => c.marque === brand && has(c.modele.replace(/\([^)]*\)/g, ""))).sort((a, b) => b.modele.length - a.modele.length)[0];
  const guess = (texts.find((t) => norm(t).startsWith(norm(brand) + " ")) || "").slice(brand.length).trim();
  return { brand, model: car ? car.modele : guess, year: car ? car.annee : 0 };
}
/* Cinq identifications par IA et par jour ; la saisie à la main reste illimitée.
   Compté sur l'appareil : le serveur communautaire devra l'imposer de son côté. */
const SGScans = window.SGScans = (() => {
  const MAX = 5, CLE = "paddock_scans", jour = () => new Date().toLocaleDateString("fr-CA");
  const lire = () => { try { const v = JSON.parse(localStorage.getItem(CLE)); if (v?.d === jour()) return v; } catch (e) {} return { d: jour(), n: 0 }; };
  const ecrire = (n) => { try { localStorage.setItem(CLE, JSON.stringify({ d: jour(), n })); } catch (e) {} };
  return {
    MAX, reste: () => Math.max(0, MAX - lire().n),
    prendre: () => { const n = lire().n; if (n >= MAX) return false; ecrire(n + 1); return true; },
    rendre: () => ecrire(Math.max(0, lire().n - 1))
  };
})();
const QUOTA = "Tes 5 scans IA du jour sont utilisés. Saisis la marque et le modèle : c'est illimité.";

async function analyzePhoto() {
  const id = ++scanId, src = $("preview").src; aiSuggestion = null; aiSpec = null;
  $("ai-result").classList.add("hidden"); $("ai-specs").innerHTML = ""; specsIA = null; if (!src) return;
  const status = $("ai-status"), say = (t) => { status.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + t; status.classList.remove("hidden"); };
  const errors = []; let done = false;
  let pris = false;
  try {
    let gem = GEM_KEY(), gv = GV_KEY();
    if (!gem && !gv) errors.push("Aucune clé enregistrée : ouvre les Réglages (⚙) et ajoute une clé Gemini.");
    if (gem || gv) { pris = SGScans.prendre(); if (!pris) { errors.push(QUOTA); gem = gv = ""; } }
    if (gem) try {
      say("Identification avec Gemini…");
      const parts = [{ text: PROMPT }, { inline_data: { mime_type: "image/jpeg", data: await photoB64(src, 960) } }];
      let affiche = null;
      const saisie = () => $("marque").value + "|" + $("modele").value;
      let r = await identifier(parts, gem, (s) => {
        /* Le second avis ne remplace que ce que l'IA a écrit elle-même. */
        if (id !== scanId || affiche === null || saisie() !== affiche) return;
        const avant = affiche; showResult(s, "Gemini"); affiche = saisie();
        if (affiche !== avant) { $("ai-text").insertAdjacentHTML("afterbegin", '<div class="affine">Identification affinée</div>'); chargerSpecs(s, gem, id); }
      });
      if (id !== scanId) return;
      if (r && r.brand && r.model) { showResult(r, "Gemini"); done = true; affiche = saisie(); chargerSpecs(r, gem, id); } else errors.push("Gemini ne voit pas de voiture identifiable.");
    } catch (e) { errors.push("Gemini : " + e.message); }
    if (!done && gv) try {
      say("Recherche avec Google Vision…");
      const r = await askVision(await photoB64(src, 1280));
      if (id !== scanId) return;
      if (r.model) showResult(r, "Google Vision");
      else { $("marque").value = r.brand; $("modele").value = ""; updateBrandLogo(); showModelCard(); $("ai-text").innerHTML = `Marque détectée : <b>${esc(r.brand)}</b>. Choisis le modèle.`; }
      done = true;
    } catch (e) { errors.push("Google Vision : " + e.message); }
  } catch (e) { errors.push(e.message); }
  if (pris && !done) SGScans.rendre();
  if (id !== scanId) return;
  status.classList.add("hidden");
  if (!done) $("ai-text").innerHTML = "Véhicule non identifié. Saisis la marque et le modèle." + errors.map((e) => `<div class="src-line">${esc(e)}</div>`).join("");
  else if (errors.length) $("ai-text").insertAdjacentHTML("beforeend", errors.map((e) => `<div class="src-line">${esc(e)}</div>`).join(""));
  $("ai-result").classList.remove("hidden");
}
/* Réglages Gemini */
const gemState = () => { $("gemini-state").textContent = GEM_KEY() ? "Clé Gemini enregistrée (fin : …" + GEM_KEY().slice(-4) + ")." : "Aucune clé Gemini enregistrée."; };
$("gemini-save").onclick = () => { const k = $("gemini-key").value.trim(); if (k) localStorage.setItem("spotgarage_gemini_key", k); $("gemini-key").value = ""; gemState(); };
$("gemini-clear").onclick = () => { localStorage.removeItem("spotgarage_gemini_key"); gemState(); };
$("gemini-test").onclick = async () => { $("gemini-state").textContent = "Test en cours…"; try { await askGemini([{ text: 'Réponds {"ok":true}' }], $("gemini-key").value.trim() || GEM_KEY()); $("gemini-state").textContent = "Clé Gemini valide."; } catch (e) { $("gemini-state").textContent = "Erreur : " + e.message; } };
$("btn-settings").addEventListener("click", gemState);
