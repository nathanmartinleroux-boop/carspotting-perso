/* Accueil : voitures en 3D (WebGL2, sans bibliothèque). Les arêtes se tracent, puis la carrosserie apparaît et tourne. */
window.voiture3d = (toile, pret) => {
  const gl = toile.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return false;
  const VOITURES = [
    { f: "countach", nom: "Lamborghini Countach LPI 800-4", par: "Lexyc16", lic: "CC BY-NC 4.0" },
    { f: "f1", nom: "McLaren F1", par: "Alex.Ka.", lic: "CC BY-NC 4.0" },
    { f: "diablo", nom: "Lamborghini Diablo GT", par: "Ddiaz Design", lic: "CC BY-NC-SA 4.0" }
  ];
  const programme = (vs, fs) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s); gl.compileShader(o); gl.attachShader(p, o); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return { p, u: (n) => gl.getUniformLocation(p, n) };
  };
  const corps = programme(
    "layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 M,V;out vec3 N,W;void main(){vec4 w=M*vec4(p/16000.,1.);W=w.xyz;N=mat3(M)*n;gl_Position=V*w;}",
    `in vec3 N,W;uniform float a;uniform vec3 oeil;out vec4 c;void main(){vec3 n=normalize(N),v=normalize(oeil-W);if(dot(n,v)<0.)n=-n;vec3 r=reflect(-v,n);
    float bord=pow(1.-max(dot(n,v),0.),3.);
    float haut=smoothstep(.45,.75,r.y)*(1.-smoothstep(.85,1.,r.y)),ligne=smoothstep(.05,.11,r.y)*(1.-smoothstep(.13,.24,r.y)),cote=smoothstep(.55,.95,abs(r.z))*smoothstep(-.1,.4,r.y);
    vec3 k=vec3(.012,.013,.016)+vec3(.34,.36,.40)*haut+vec3(.55,.57,.62)*ligne+vec3(.10)*cote+vec3(.42,.46,.55)*bord;
    k*=smoothstep(-.02,.22,W.y)*.85+.15;c=vec4(k*a,1.);}`);
  const traits = programme(
    "layout(location=0) in vec4 p;uniform mat4 M,V;out float t,x;void main(){t=p.w/32000.;x=p.x/16000.;gl_Position=V*M*vec4(p.xyz/16000.,1.);}",
    "in float t,x;uniform float av,fort;out vec4 c;void main(){if(t>av)discard;float tete=av<1.?exp(-(av-t)*38.):0.;vec3 k=mix(vec3(.86,.89,.95),vec3(1.),tete);c=vec4(k,1.)*min(1.,fort+tete);}");
  if (!corps || !traits) return false;

  const charges = {};
  const charger = (k) => charges[k] || (charges[k] = (async () => {
    const r = await fetch("models3d/" + VOITURES[k].f + ".bin?v=83"); if (!r.ok) throw new Error("modèle");
    const b = await r.arrayBuffer(), [ns, ni, nl, h] = new Uint32Array(b, 0, 4);
    const pos = new Int16Array(b, 16, ns * 3), lig = new Int16Array(b, 16 + ns * 6, nl * 4);
    const idx = new Uint32Array(b, Math.ceil((16 + ns * 6 + nl * 8) / 4) * 4, ni);
    const nor = new Float32Array(ns * 3);
    for (let i = 0; i < ni; i += 3) {
      const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3;
      const ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2], vx = pos[C] - pos[A], vy = pos[C + 1] - pos[A + 1], vz = pos[C + 2] - pos[A + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const s of [A, B, C]) { nor[s] += x; nor[s + 1] += y; nor[s + 2] += z; }
    }
    const tampon = (d, cible = gl.ARRAY_BUFFER) => { const o = gl.createBuffer(); gl.bindBuffer(cible, o); gl.bufferData(cible, d, gl.STATIC_DRAW); return o; };
    const vc = gl.createVertexArray(); gl.bindVertexArray(vc);
    tampon(pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
    tampon(nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    tampon(idx, gl.ELEMENT_ARRAY_BUFFER);
    const vl = gl.createVertexArray(); gl.bindVertexArray(vl);
    tampon(lig); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vc, vl, ni, nl, h: h / 16000 };
  })().catch((e) => { delete charges[k]; throw e; }));

  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = () => !document.hidden && document.getElementById("ajout").classList.contains("active") && !document.getElementById("ajout").classList.contains("compose");
  const doux = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const TRACE = 3.4, FIN = 13, SORTIE = 1;
  const credit = document.createElement("p"); credit.className = "credit3d"; toile.after(credit);
  let n = 0, m = null, t = 0, avant = null, angle = 0, elan = 0, doigt = null;
  async function montrer() {
    m = null;
    const k = ((n % VOITURES.length) + VOITURES.length) % VOITURES.length, v = VOITURES[k];
    try { m = await charger(k); } catch (e) { pret(); return; }
    t = 0; angle = -.75; credit.textContent = v.nom + " · modèle 3D " + v.par + " (" + v.lic + ")";
    pret(); charger((k + 1) % VOITURES.length).catch(() => {});
  }
  /* matrices en colonnes */
  const fois = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return r; };
  function dessiner() {
    const ech = Math.min(2, devicePixelRatio || 1), L = Math.round(toile.clientWidth * ech), H = Math.round(toile.clientHeight * ech);
    if (!L || !H) return;
    if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
    const asp = L / H, elev = .2, loin = 5.2, f = loin / Math.max(1.02, .72 * asp); /* la longueur tient dans la largeur à tout angle */
    const fx = f, fy = f * asp, cy = Math.cos(elev), sy = Math.sin(elev), yc = m.h / 2;
    const vue = new Float32Array([1, 0, 0, 0, 0, cy, sy, 0, 0, -sy, cy, 0, 0, -yc * cy, -yc * sy - loin, 1]);
    const proj = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, -1.6, -1, 0, 0, -6, 0]);
    const c = Math.cos(angle), s = Math.sin(angle), M = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
    const V = fois(proj, vue), a = doux((t - TRACE * .8) / 1.8), sortie = 1 - doux((t - FIN) / SORTIE);
    toile.style.opacity = sortie;
    gl.viewport(0, 0, L, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    /* La carrosserie (noire au début) masque les lignes de l'autre côté. */
    gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(corps.p); gl.uniformMatrix4fv(corps.u("M"), false, M); gl.uniformMatrix4fv(corps.u("V"), false, V);
    gl.uniform1f(corps.u("a"), a); gl.uniform3f(corps.u("oeil"), 0, yc + loin * sy, loin * cy);
    gl.bindVertexArray(m.vc); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(traits.p); gl.uniformMatrix4fv(traits.u("M"), false, M); gl.uniformMatrix4fv(traits.u("V"), false, V);
    gl.uniform1f(traits.u("av"), t < TRACE ? doux(t / TRACE) * .6 + (t / TRACE) * .4 : 1); gl.uniform1f(traits.u("fort"), .85 - .63 * a);
    gl.bindVertexArray(m.vl); gl.drawArrays(gl.LINES, 0, m.nl); gl.bindVertexArray(null);
  }
  function pas(maintenant) {
    requestAnimationFrame(pas);
    const dt = Math.min(.05, (maintenant - (avant ?? maintenant)) / 1000); avant = maintenant;
    if (!m || !visible()) return;
    if (calme()) { t = 6; } else if (!doigt) { t += dt; angle += dt * .22 + elan; elan *= .93; }
    dessiner();
    if (t > FIN + SORTIE) { n++; montrer(); }
  }
  /* Glisser pour faire tourner, toucher pour passer à la suivante. */
  toile.addEventListener("pointerdown", (e) => { doigt = { x: e.clientX, d: 0 }; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener("pointermove", (e) => { if (!doigt) return; const d = e.clientX - doigt.x; doigt.x = e.clientX; doigt.d += Math.abs(d); elan = d * .008; angle += elan; });
  const lacher = () => { if (doigt && doigt.d < 6) { n++; montrer(); } doigt = null; };
  toile.addEventListener("pointerup", lacher); toile.addEventListener("pointercancel", () => { doigt = null; });
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); m = null; });
  toile.addEventListener("webglcontextrestored", () => location.reload());
  montrer(); requestAnimationFrame(pas);
  return true;
};
