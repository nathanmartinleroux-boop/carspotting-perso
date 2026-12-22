/* SpotGarage — identification Gemini, extension non intrusive après app.js */
(() => {
  "use strict";
  const KEY = "spotgarage_gemini_key";
  const MODEL_CACHE_KEY = "spotgarage_gemini_models_v1";
  const MODEL_CACHE_TTL = 24 * 60 * 60 * 1000;
  const MAX_MODELS = 2;
  const MAX_ATTEMPTS = 2;
  const cleanKey = (value) => String(value || "").trim().replace(/^[\s"'`]+|[\s"'`]+$/g, "").replace(/\s+/g, "");
  const gemKey = () => cleanKey(localStorage.getItem(KEY));
  const settings = document.getElementById("settings");
  if (settings) {
    const box = document.createElement("section");
    box.id = "gemini-settings";
    box.innerHTML = '<h3>Identification Gemini (recommandée)</h3><p class="help">Gemini analyse directement la photo pour proposer marque et modèle. La clé reste stockée uniquement sur cet appareil.</p><input type="password" id="gemini-key" autocomplete="off" placeholder="Clé API Gemini"> <button type="button" class="mini-btn" id="gemini-save">Enregistrer la clé Gemini</button> <button type="button" class="mini-btn ghost" id="gemini-clear">Supprimer</button><button type="button" class="mini-btn" id="gemini-test">Tester la clé Gemini</button><p id="gemini-state" class="help" role="status" aria-live="polite"></p>';
    const firstHeading = settings.querySelector("h3");
    (firstHeading || settings.querySelector(".modal-content") || settings).insertAdjacentElement(firstHeading ? "beforebegin" : "afterbegin", box);
    const keyInput = document.getElementById("gemini-key"), state = document.getElementById("gemini-state");
    const showKeyState = () => { state.textContent = gemKey() ? "Clé Gemini enregistrée sur cet appareil (fin : …" + gemKey().slice(-4) + ")." : "Aucune clé Gemini enregistrée."; };
    document.getElementById("gemini-save").addEventListener("click", () => {
      const key = cleanKey(keyInput.value);
      if (!key) { localStorage.removeItem(KEY); clearModelCache(); keyInput.value = ""; showKeyState(); return; }
      if (gemKey() !== key) clearModelCache();
      localStorage.setItem(KEY, key); keyInput.value = ""; showKeyState();
    });
    document.getElementById("gemini-clear").addEventListener("click", () => { localStorage.removeItem(KEY); clearModelCache(); keyInput.value = ""; showKeyState(); });
    document.getElementById("gemini-test").addEventListener("click", async () => {
      const key = cleanKey(keyInput.value) || gemKey();
      if (!key) { state.textContent = "Erreur : ajoute une clé Gemini avant de la tester."; return; }
      const button = document.getElementById("gemini-test"); button.disabled = true; state.textContent = "Test de la clé Gemini en cours…";
      try {
        const r = await geminiRequest(key, "Réponds uniquement par : Clé Gemini valide.");
        state.textContent = `Clé valide — modèle utilisé : ${r.model}. Réponse : ${r.text}`;
      } catch (e) { state.textContent = "Erreur Gemini : " + frenchError(e.message || e) + " Détail exact : " + (e.message || String(e)); }
      finally { button.disabled = false; }
    });
    const settingsButton = document.getElementById("btn-settings");
    if (settingsButton) settingsButton.addEventListener("click", showKeyState);
    showKeyState();
  }

  function clearModelCache() {
    try { localStorage.removeItem(MODEL_CACHE_KEY); } catch (_) {}
  }
  function keyFingerprint(key) {
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) { hash ^= key.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return (hash >>> 0).toString(16);
  }
  function extractMessage(payload, fallback) {
    const msg = payload && payload.error && payload.error.message;
    return msg ? `${fallback} — ${msg}` : fallback;
  }
  function modelVersion(name) {
    const match = String(name).match(/gemini-(\d+(?:\.\d+)?)/i);
    return match ? match[1].split(".").map(Number) : [0];
  }
  function compareVersions(a, b) {
    const x = modelVersion(a), y = modelVersion(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const diff = (y[i] || 0) - (x[i] || 0);
      if (diff) return diff;
    }
    return 0;
  }
  const saturatedModels = new Map();
  const SATURATION_COOLDOWN = 10 * 60 * 1000;
  function noteSaturated(model) { saturatedModels.set(model, Date.now() + SATURATION_COOLDOWN); }
  function rankModels(models) {
    const eligible = (models || []).filter((item) => {
      const name = String(item && item.name || "").replace(/^models\//, "");
      const methods = item && item.supportedGenerationMethods || [];
      return methods.includes("generateContent") && /flash/i.test(name) &&
        !/(?:image|tts|live|embedding|thinking-exp)/i.test(name);
    }).map((item) => String(item.name).replace(/^models\//, ""));
    return [...new Set(eligible)]
      .sort((a, b) => Number(/(?:lite|preview|experimental)/i.test(a)) - Number(/(?:lite|preview|experimental)/i.test(b)) || compareVersions(a, b));
  }
  function prioritizeModels(models) {
    const now = Date.now();
    for (const [model, expiresAt] of saturatedModels) if (expiresAt <= now) saturatedModels.delete(model);
    return models.slice().sort((a, b) => Number((saturatedModels.get(a) || 0) > now) - Number((saturatedModels.get(b) || 0) > now));
  }
  async function availableModels(key) {
    const fingerprint = keyFingerprint(key);
    try {
      const saved = JSON.parse(localStorage.getItem(MODEL_CACHE_KEY) || "null");
      if (saved && saved.keyFingerprint !== fingerprint) clearModelCache();
      else if (saved && saved.expiresAt > Date.now() && Array.isArray(saved.models) && saved.models.length) return saved.models;
    } catch (_) { clearModelCache(); }
    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
        method: "GET", headers: { "x-goog-api-key": key }
      });
      let payload = {}; try { payload = await response.json(); } catch (_) {}
      if (!response.ok) throw new Error(extractMessage(payload, `HTTP ${response.status}`));
      const models = rankModels(payload.models || []);
      if (!models.length) throw new Error("Aucun modèle Gemini Flash compatible trouvé dans la liste API.");
      try { localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify({ keyFingerprint: fingerprint, expiresAt: Date.now() + MODEL_CACHE_TTL, models })); } catch (_) {}
      return models;
    } catch (_) {
      return ["gemini-flash-latest", "gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"];
    }
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function isOverload(error) {
    return [429, 500, 503].includes(Number(error && error.status)) || /high demand|currently experiencing high demand|saturat/i.test(String(error && error.message || error));
  }
  async function geminiRequest(key, prompt, imageBase64) {
    const discovered = await availableModels(key);
    const models = prioritizeModels([...new Set([
      ...discovered,
      "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite",
      ...discovered.filter((name) => /flash-lite/i.test(name))
    ])]).slice(0, MAX_MODELS);
    let lastError, allOverloaded = true, overloadCount = 0;
    const body = { contents: [{ parts: [{ text: prompt }, ...(imageBase64 ? [{ inline_data: { mime_type: "image/jpeg", data: imageBase64 } }] : [])] }], generationConfig: { temperature: 0.1, ...(imageBase64 ? { responseMimeType: "application/json" } : {}) } };
    for (const model of models) {
      let attempt = 0;
      while (true) {
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          let payload = {}; try { payload = await response.json(); } catch (_) {}
          if (!response.ok) {
            const error = new Error(extractMessage(payload, `HTTP ${response.status}`));
            error.status = response.status;
            throw error;
          }
          const text = (payload.candidates || []).flatMap((c) => c.content?.parts || []).map((part) => part.text || "").join("\n").trim();
          if (!text) throw new Error("Réponse Gemini vide.");
          return { text, model };
        } catch (error) {
          lastError = error;
          const modelRelated403 = error.status === 403 && /model|modèle|not found|unavailable|unsupported/i.test(error.message);
          if (error.status === 404) clearModelCache();
          if (isOverload(error)) {
            overloadCount++;
            noteSaturated(model);
            if (attempt < MAX_ATTEMPTS - 1) { await sleep(1000); attempt++; continue; }
            break;
          }
          allOverloaded = false;
          if (error.status === 404 || error.status === 400 || error.status === 403 || modelRelated403) break;
          throw error;
        }
      }
    }
    if (allOverloaded && overloadCount > 0) {
      const error = new Error("Les serveurs Gemini sont saturés, réessaie dans quelques minutes");
      error.allOverloaded = true;
      throw error;
    }
    throw new Error(lastError ? lastError.message : "Connexion à Gemini impossible.");
  }

  function frenchError(message) {
    const text = String(message || "").toLowerCase();
    if (/serveurs gemini sont satur(?:es|és)|high demand|currently experiencing high demand/.test(text)) return "Les serveurs Gemini sont saturés, réessaie dans quelques minutes";
    if (/failed to fetch|network|connexion|connection/.test(text)) return "Connexion à Gemini impossible.";
    if (/api key|api_key|invalid key|unauthorized/.test(text)) return "Clé API Gemini invalide ou non autorisée.";
    if (/permission|forbidden|403/.test(text)) return "Accès Gemini refusé ; vérifie la clé et les autorisations du projet.";
    if (/quota|resource exhausted|429/.test(text)) return "Quota Gemini dépassé.";
    if (/not found|model.*(not|unavailable)|404/.test(text)) return "Modèle Gemini indisponible.";
    if (/400/.test(text)) return "Requête refusée par Gemini (HTTP 400).";
    return "Erreur du service Gemini.";
  }
  const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const tokens = (s) => normalize(s).split(/\s+/).filter(Boolean);
  const editSimilarity = (a, b) => {
    if (!a || !b) return 0;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let diagonal = prev[0]; prev[0] = i;
      for (let j = 1; j <= b.length; j++) { const old = prev[j]; prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)); diagonal = old; }
    }
    return 1 - prev[b.length] / Math.max(a.length, b.length);
  };
  function similarity(a, b) {
    const x = tokens(a), y = tokens(b);
    if (!x.length || !y.length) return 0;
    const joined = (u, v) => u.filter((t) => v.includes(t)).length / Math.max(u.length, v.length);
    return Math.max(joined(x, y), editSimilarity(x.join(" "), y.join(" ")));
  }
  function parseCar(text) {
    const cleaned = String(text || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed[0] : parsed;
  }
  function rankCars(result) {
    const cars = window.CARS_DATA || window.cars || [];
    const brand = String(result.brand || "").trim(), model = String(result.model || "").trim();
    if (!brand || !model) return [];
    return cars.map((car) => {
      const brandScore = similarity(brand, car.marque);
      const variants = [car.modele, `${car.modele} ${car.generation || ""}`, `${car.modele} ${car.moteur || ""}`];
      const modelScore = Math.max(...variants.map((name) => similarity(model + " " + (result.generation || "") + " " + (result.variant || ""), name)));
      return { car, score: brandScore * 0.48 + modelScore * 0.52, brandScore, modelScore };
    }).filter((x) => x.brandScore >= 0.62 && x.modelScore >= 0.28)
      .sort((a, b) => b.score - a.score).slice(0, 6);
  }
  async function imageBase64(src) {
    const img = document.getElementById("preview");
    if (!img || !img.complete || !img.naturalWidth) throw new Error("Photo illisible.");
    const max = 1200, scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    if (!w || !h) throw new Error("Photo illisible.");
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
  }
  const originalAnalyze = window.analyzePhoto;
  window.analyzePhoto = async function () {
    const src = document.getElementById("preview")?.src;
    if (!src) return;
    const key = gemKey();
    let candidates = window.candidates || [];
    let aiSuggestion = window.aiSuggestion;
    const statusLine = window.statusLine || (() => {});
    const applyCandidate = window.applyCandidate;
    const originalAnalyze = window.analyzePhotoOriginal || window.analyzePhoto;
    if (!key) {
      statusLine("Clé Gemini absente : Gemini non utilisé. Analyse de secours existante (Google Vision / IA locale).", true);
      if (typeof originalAnalyze === "function") await originalAnalyze();
      statusLine("Clé Gemini absente : Gemini non utilisé. Configure-la dans Réglages pour une identification par photo.");
      return;
    }
    statusLine("Identification de la voiture avec Gemini…", true);
    try {
      const b64 = await imageBase64(src);
      const prompt = 'Identifie uniquement la voiture principale visible. Réponds avec un objet JSON valide et aucune prose, selon ce schéma exact : {"brand":"marque","model":"nom du modèle","generation":"génération si identifiable, sinon chaîne vide","variant":"version/finition si identifiable, sinon chaîne vide","confidence":0.0}. Ne devine pas si le véhicule est trop peu visible : marque et modèle vides. La confiance est un nombre entre 0 et 1.';
      const answer = await geminiRequest(key, prompt, b64);
      const identification = parseCar(answer.text);
      const ranked = rankCars(identification);
      if (!ranked.length) throw new Error("Gemini n'a pas identifié de modèle correspondant à l'encyclopédie locale.");
      candidates = ranked.map((item) => ({ car: item.car, local: 0, google: 0, gemini: item.score }));
      const best = ranked[0], conf = Number(identification.confidence);
      aiSuggestion = { car: best.car, src: ["Gemini"] };
      const escText = (s) => typeof window.esc === "function" ? window.esc(String(s)) : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
      const detail = [identification.generation, identification.variant].filter(Boolean).join(" · ");
      const container = document.getElementById("ai-text");
      container.innerHTML = `Proposition (Gemini) : <b>${escText(best.car.marque)} ${escText(best.car.modele)}</b>${detail ? `<div class="src-line">${escText(detail)}</div>` : ""}${Number.isFinite(conf) ? `<div class="src-line">Confiance estimée : ${Math.round(Math.max(0, Math.min(1, conf)) * 100)} %</div>` : ""}<div class="sugg-list">${ranked.slice(0, 6).map((item, i) => `<button type="button" class="chip" data-gemini-choice="${i}">${escText(item.car.marque)} ${escText(item.car.modele)}<small>${Math.round(item.score * 100)} % correspondance</small></button>`).join("")}</div><div class="src-line">Choisis une proposition si nécessaire.</div>`;
      container.querySelectorAll("[data-gemini-choice]").forEach((button) => button.addEventListener("click", () => {
        const item = ranked[Number(button.dataset.geminiChoice)]; if (!item) return;
        aiSuggestion = { car: item.car, src: ["Gemini"] };
        if (typeof applyCandidate === "function") applyCandidate(item.car);
      }));
      document.getElementById("ai-result")?.classList.remove("hidden");
      if (typeof applyCandidate === "function") applyCandidate(best.car);
      statusLine(`Gemini (${answer.model}) a identifié : ${best.car.marque} ${best.car.modele}${detail ? " — " + detail : ""}.`);
    } catch (error) {
      const reason = String(error && error.message || error);
      statusLine(`Gemini indisponible (${reason}). Bascule vers l'analyse de secours Google Vision / IA locale.`, true);
      if (typeof originalAnalyze === "function") await originalAnalyze();
      statusLine(`${frenchError(reason)} ${reason} — analyse de secours effectuée (Google Vision / IA locale).`);
    }
  };
  window.GEMINI_KEY = gemKey;
})();