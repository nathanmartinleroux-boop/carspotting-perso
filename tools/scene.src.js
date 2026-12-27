/* Accueil : voitures 3D en studio noir (three.js). Source de voiture3d.js :
   esbuild tools/scene.src.js --bundle --minify --format=iife --outfile=voiture3d.js
   Modèles préparés par tools/prep.mjs puis « gltf-transform optimize --compress meshopt --texture-compress webp --texture-size 1024 ». */
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";

window.voiture3d = (toile, pret) => {
  let rendu;
  try { rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: "high-performance" }); } catch (e) { return false; }
  rendu.setClearColor(0x000000, 1); rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = .95;
  rendu.setPixelRatio(Math.min(2.25, Math.max(1.6, devicePixelRatio || 1)));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap;
  RectAreaLightUniformsLib.init();
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .03, 40);
  /* Reflets : un studio noir avec des boîtes à lumière. */
  const studio = new T.Scene(); studio.background = new T.Color(0x010102);
  /* Boîtes à lumière à bords doux. */
  const douce = document.createElement("canvas"); douce.width = douce.height = 128;
  { const x = douce.getContext("2d"), px = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const f = (v) => Math.min(1, Math.min(v, 127 - v) / 40), a = f(i) * f(j), c = Math.round(255 * a * a * (3 - 2 * a)); px.data.set([c, c, c, 255], (j * 128 + i) * 4); }
    x.putImageData(px, 0, 0); }
  const plaque = new T.CanvasTexture(douce);
  const boite = (w, h, force, x, y, z) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: plaque, color: new T.Color(force, force, force * 1.05), side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending })); b.position.set(x, y, z); b.lookAt(0, 0, 0); studio.add(b); };
  boite(7, 2.4, .26, 0, 4.5, 0);
  boite(9, .26, 14, 0, 1.25, 4.5); boite(9, .12, 10, 0, 2.3, 4.2); boite(9, .22, 11, 0, 1.3, -4.5);
  boite(.26, 4, 11, 5, 1.6, 1.8); boite(.18, 4, 8, -5, 1.6, -1.6); boite(.13, 3, 6, 3.2, 2, -3.6); boite(7, .15, 11, 0, 4.2, 1.7); boite(7, .11, 8, 0, 4.2, -1.9);
  const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(studio, 0, .1, 100, { size: 512 }).texture; pm.dispose();
  const bande = new T.RectAreaLight(0xffffff, 6, .3, 1.6); scene.add(bande);
  const contre = new T.DirectionalLight(0xaebcdd, .8); contre.position.set(-1.5, 1.4, -2); scene.add(contre);
  /* Lumière principale avec ombres portées. */
  const principale = new T.DirectionalLight(0xffffff, 1.6); principale.castShadow = true;
  principale.shadow.mapSize.set(2048, 2048); principale.shadow.bias = -.00025; principale.shadow.normalBias = .014; principale.shadow.radius = 5;
  Object.assign(principale.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .1, far: 8 }); scene.add(principale, principale.target);
  /* Ruban au-dessus de la voiture : la traînée blanche glisse sur le capot et le toit. */
  const ruban = new T.RectAreaLight(0xf2f6ff, 8, 2.8, .07); scene.add(ruban);
  /* Halo sélectif : seules les optiques diffusent, en suivant leur forme exacte. */
  const flou = new EffectComposer(rendu); flou.renderToScreen = false;
  const eclat = new UnrealBloomPass(new T.Vector2(256, 256), .2, .12, 0);
  flou.addPass(new RenderPass(scene, camera)); flou.addPass(eclat);
  const image = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 4 });
  const finale = new FullScreenQuad(new T.ShaderMaterial({ uniforms: { tImage: { value: image.texture }, tEclat: { value: flou.renderTarget2.texture }, px: { value: new T.Vector2() }, graine: { value: 0 } },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D tImage,tEclat;uniform float graine;uniform vec2 px;varying vec2 vUv;
      void main(){vec3 c=texture2D(tImage,vUv).rgb;
      vec3 v=(texture2D(tImage,vUv+vec2(px.x,0.)).rgb+texture2D(tImage,vUv-vec2(px.x,0.)).rgb+texture2D(tImage,vUv+vec2(0.,px.y)).rgb+texture2D(tImage,vUv-vec2(0.,px.y)).rgb)*.25;
      c=max(c+clamp(c-v,-.12,.12)*.45,0.);
      gl_FragColor=vec4(c+texture2D(tEclat,vUv).rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+graine,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;}` }));
  /* Une optique n'est pas un aplat : cœur plus vif, bords plus denses, segments de LED. */
  const optique = (mat, blanc) => { mat.customProgramCacheKey = () => "optique" + !!blanc; mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOpt;").replace("#include <project_vertex>", "#include <project_vertex>\nvOpt=(modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOpt;")
      .replace("#include <lights_physical_fragment>", "float face=abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance*=.3+.62*pow(face,3.);\n" + (blanc ? "vec2 q=fract(vEmissiveMapUv);float chaud=max(step(.72,q.y),step(.56,q.y)*step(q.x,.44))*step(0.,vOpt.x);totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(.9,.96,1.08)*totalEmissiveRadiance.r*1.5,chaud);\n" : "") + "#include <lights_physical_fragment>");
  }; };
  const NOIR = new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide });
  /* Paillettes métalliques : la couche de base est grenée, le vernis reste lisse. */
  const pailleter = (mat) => { mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGrain;").replace("#include <project_vertex>", "#include <project_vertex>\nvGrain=(modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGrain;vec3 hasard(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nvec3 cellule=floor(vGrain*2400.);vec3 alea=hasard(cellule)-.5;float net=1.-smoothstep(.35,1.3,length(fwidth(vGrain*2400.)));normal=normalize(normal+alea*.22*net);")
      .replace("#include <opaque_fragment>", "float eclatGrain=step(.965,hasard(cellule+17.).x)*net;outgoingLight+=eclatGrain*min(outgoingLight,vec3(1.))*.6;\n#include <opaque_fragment>");
  }; };
  /* Signatures lumineuses d'après photos : dessinées sur les lentilles du modèle, repérées dans la boîte de chaque optique
     (u vers l'extérieur de la voiture, v vers le haut). */
  const retouche = (mat, cle, boite, code) => { const avantC = mat.onBeforeCompile, avantK = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => avantK.call(mat) + cle;
    mat.onBeforeCompile = (sh, rd) => { avantC.call(mat, sh, rd); sh.uniforms.uB = boite; sh.uniforms.uH = { value: boite.haut || new Float32Array(24) }; sh.uniforms.uBas = { value: boite.bas || new Float32Array(24) };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW2;").replace("#include <project_vertex>", "#include <project_vertex>\nvW2=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW2;uniform vec4 uB;uniform float uH[24],uBas[24];float bande(float d,float l){float f=fwidth(d)+1e-5;return 1.-smoothstep(l-f,l+f,abs(d));}")
        .replace("#include <lights_physical_fragment>", "{float za=abs(vW2.z);float u=(za-uB.x)/(uB.z-uB.x),v=(vW2.y-uB.y)/(uB.w-uB.y);\n" + code + "}\n#include <lights_physical_fragment>"); };
    mat.needsUpdate = true; };
  const DESSINS = {
    /* Audi R8 : tracé relevé sur une photo du feu (u depuis le bord extérieur, v depuis le bas) :
       deux jambages verticaux arrondis qui rejoignent une seule ligne basse. Le reste du boîtier reste rouge sombre. */
    r8AR: `if(vW2.y<uB.w+.02){float o=1.-clamp(u,0.,1.);float x=clamp(u,0.,1.)*23.;int i=int(x);int j=min(i+1,23);
      float hh=mix(uH[i],uH[j],fract(x)),bb=mix(uBas[i],uBas[j],fract(x));vec2 P=vec2(o*4.8,(vW2.y-bb)/max(hh-bb,1e-4));
      float d=9.;
      #define S(a,b,c,e) {vec2 A=vec2(a*4.8,b),B=vec2(c*4.8,e)-A;d=min(d,length(P-A-B*clamp(dot(P-A,B)/dot(B,B),0.,1.)));}
      S(.034,.95,.043,.677) S(.043,.677,.05,.448) S(.05,.448,.065,.273) S(.065,.273,.098,.163) S(.098,.163,.173,.144)
      S(.173,.144,.311,.129) S(.311,.129,.557,.146) S(.557,.146,.804,.166) S(.804,.166,.975,.157)
      S(.271,.89,.276,.596) S(.276,.596,.28,.323) S(.28,.323,.297,.2) S(.297,.2,.346,.163)
      float l=1.-smoothstep(.055,.095,d);totalEmissiveRadiance*=.028+1.6*l+.12*exp(-d*d*30.);totalEmissiveRadiance+=vec3(.85,.2,.05)*l;diffuseColor.rgb*=.3;}`,
    /* Bentley : lame en nid d'abeilles, filet supérieur vif. */
    bacalarAR: `vec2 q=vec2(za,vW2.y)/((uB.w-uB.y)*.23)*vec2(.62,1.);vec2 pas=vec2(1.,1.732);
      vec2 a1=mod(q,pas)-pas*.5,a2=mod(q-pas*.5,pas)-pas*.5;vec2 h=dot(a1,a1)<dot(a2,a2)?a1:a2;h=abs(h);
      float bord=max(h.x,dot(h,vec2(.5,.866)));float paroi=smoothstep(.34,.42,bord);
      float filet=bande(v-.86,.07);float k=mix(1.35-.6*v,.22,paroi)+1.6*filet;
      totalEmissiveRadiance*=k;totalEmissiveRadiance+=vec3(.55,.13,0.)*(1.-paroi)*(1.-v);diffuseColor.rgb*=.4;`,
    /* Bentley avant : seuls la lame extérieure et le point intérieur éclairent, le bloc central reste en verre sombre. */
    bacalarAV: `float lame=smoothstep(.56,.62,u)*bande(v-.52,.2);float point=1.-smoothstep(.06,.13,length(vec2((u-.2)*1.6,v-.5)));
      float l=max(lame,point);totalEmissiveRadiance*=.02+1.5*l;diffuseColor.rgb*=mix(.45,1.,l);`,
    /* Verre de phare Bentley : couronne guillochée en losanges, centre fumé. */
    bacalarVerre: `vec2 e=vec2(u,v)*2.-1.;float ray=length(e),ang=atan(e.y,e.x);
      float cour=smoothstep(.74,.78,ray)*(1.-smoothstep(.99,1.03,ray));
      float los=max(bande(fract(ang*9.+ray*4.)-.5,.09),bande(fract(ang*9.-ray*4.)-.5,.09));
      float lis=bande(ray-.76,.012);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.73,.78),max(los,lis)*cour);
      diffuseColor.a=mix(.1,mix(.55,.95,max(los,lis)),cour);metalnessFactor=cour;roughnessFactor=.14;`,
    /* Logement du phare Bentley : noir, comme sur la voiture (et non peint). */
    bacalarCuve: `vec2 e=vec2(u,v)*2.-1.;float dans=(1.-smoothstep(.98,1.02,length(e)))*step(.55,vW2.x);
      diffuseColor.rgb*=1.-.97*dans;metalnessFactor*=1.-.6*dans;`
  };
  /* [matière, limité à la zone arrière basse] */
  const ECHAPPEMENTS = { countach: [/^Material\.003$/, true], r8: [/^(metal_1|metal_2)$/, true], diablo: [/GrilleNoAlpha8A/, true], alfa: [/^echappement$/], f1: [/^exhaust_metal_circles$/] };
  const PLAQUES = { countach: /^Material\.029$/, diablo: /ManufacturerPlate/, f1: /^plate_/, alfa: /^forMayaAOnumber$/ };
  /* [matières à retoucher, dessin, matières qui donnent la boîte] */
  const SIGNATURES = { r8: [[/^taillight_/, "r8AR", /^taillight_3$/]],
    bentley: [[/^taillight$/, "bacalarAR", /^taillight$/], [/^optique_anneau$/, "bacalarAV", /^optique_anneau$/], [/^headlightglass$/, "bacalarVerre", /^headlightglass$/], [/^carpaint_metalic/, "bacalarCuve", /^headlightglass$/]] };
  /* Halo autour des optiques : [force, étalement]. */
  const HALO = { w14: [1.5, .62], bentley: [.34, .5] }, HALO_DEFAUT = [.3, .4];
  /* Peinture vernie et feux, repérés par le nom des matières de chaque modèle. */
  const PEINTURE = { countach: [/^Material\.012$/, 0x8a9099], f1: [/^McLaren_F1_1993/, 0xc4c9d1], diablo: [/Paint_Material/, 0x4a5e7c], porsche: [/^Doorlf(g|ok)/, null, .15], bentley: [/^carpaint_metalic/i, 0x0d3a28], r8: [/^body_color$/, 0x2b3038], alfa: [/^paint_/, null, .85], bmw: [/paint_bodywork/, null, .15], w14: [/^BODY$/, null, .62] };
  const FEUX = { countach: [[/^Material\.005$/, 0xe4eeff, 3.4], [/^Material\.009$/, 0xff0500, 2.6]], f1: [[/^headlight_[12]$/, 0xeef4ff, 1.9], [/^front_turn_signal$/, 0xfff0d8, 1.6], [/^(brakelight|rear_lamp|rear_turn_signal)$/, 0xff0800, 2.3]], diablo: [[/LightA_Material/, 0xffffff, 2.2]], porsche: [[/^headlight$/, 0xeef4ff, 1.5], [/^taillight$/, 0xff0600, 2.2]], bentley: [[/^optique_led$/, 0xf2f6ff, 2.4], [/^optique_anneau$/, 0xf2f6ff, 2.6], [/^taillight$/, 0xff1a02, 1.9]], r8: [[/^headlight_/, 0xeef4ff, 1.7], [/^taillight_/, 0xff0600, 2.4]], bmw: [[/__VehicleBasic_Trans$/, 0xffffff, 1.3], [/_lights_vehicles/, 0xfff0d6, .8], [/^FRONT_LIGHTS_REFLECTOR$/, 0xffe2b0, 1.1]], w14: [[/^baked_REAR_LIGHT$/, 0xff0600, 5.5]], alfa: [[/^phare$/, 0xffe6bd, 1.2], [/^headlight$/, 0xffe6bd, 1.3], [/^taillight$/, 0xff1a04, 1.3], [/^clignotant$/, 0xffa030, .5]] };
  /* Réglages par défaut d'un nouveau modèle (matières reconnues à leur nom). */
  const PEINTURE_DEFAUT = [/paint|carpaint|body_?color/i, null];
  const FEUX_DEFAUT = [[/head_?light(?!.*glass)|drl|led_?front/i, 0xeef4ff, 2], [/(tail|brake|rear)_?(light|lamp)(?!.*glass)/i, 0xff0600, 2.4]];
  /* Vitres posées devant les optiques : presque invisibles pour laisser passer la lumière. */
  const VERRES = /^(headlightglass|Light_glass|Red_glass|Orange_Glass|Material\.008)$/;
  /* Sol ciré : reflet qui se floute en s'éloignant, ombre de contact sous la voiture. */
  const sol = new Reflector(new T.PlaneGeometry(9, 9), { textureWidth: 512, textureHeight: 512, multisample: 0, shader: {
    name: "sol", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNet: { value: null }, tLarge: { value: null }, lueur: { value: 1 } },
    vertexShader: "uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vP;void main(){vUv=textureMatrix*vec4(position,1.);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform sampler2D tDiffuse,tNet,tLarge;uniform float lueur;uniform vec3 color;varying vec4 vUv;varying vec3 vP;
      void main(){vec2 uv=vUv.xy/vUv.w;float d=length(vP.xz*vec2(.62,1.15));float r=.0025+.014*smoothstep(.1,1.4,d);vec3 s=vec3(0.);
      for(int i=0;i<14;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/14.);s+=texture2D(tDiffuse,uv+vec2(cos(a),sin(a)*1.8)*q*r).rgb;}
      vec2 o=vP.xz/3.+.5;float contact=texture2D(tNet,o).r,ambiante=texture2D(tLarge,o).g;
      float ombre=(1.-.92*smoothstep(.02,.85,contact))*(1.-.62*ambiante);
      vec3 reflet=s/14.*.36*(1.-smoothstep(.35,2.1,d));
      vec3 nappe=vec3(.0085,.0095,.0115)*exp(-d*d*1.5)*lueur;
      gl_FragColor=vec4((reflet+nappe)*ombre+color*0.,1.);}` } });
  sol.rotation.x = -Math.PI / 2; sol.position.y = -.002; scene.add(sol);

  /* Ombres au sol calculées depuis la voiture : contact (parties basses, net) et ombre ambiante (silhouette, douce). */
  const TAILLE = 512, cibleOmbre = () => new T.WebGLRenderTarget(TAILLE, TAILLE, { depthBuffer: true });
  const projeter = new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: "varying float h;void main(){vec4 w=modelMatrix*vec4(position,1.);h=w.y;gl_Position=vec4(w.x/1.5,w.z/1.5,w.y-.9,1.);}",
    fragmentShader: "varying float h;void main(){gl_FragColor=vec4(exp(-max(h,0.)/.065),1.,0.,1.);}" });
  const etale = new FullScreenQuad(new T.ShaderMaterial({ uniforms: { t: { value: null }, pas: { value: new T.Vector2() } },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "uniform sampler2D t;uniform vec2 pas;varying vec2 vUv;void main(){vec2 s=vec2(0.);float n=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/24.);s+=texture2D(t,vUv+pas*float(i)).rg*w;n+=w;}gl_FragColor=vec4(s/n,0.,1.);}" }));
  const ombrer = (m) => {
    const brut = cibleOmbre(), a = cibleOmbre(), net = cibleOmbre(), large = cibleOmbre();
    const s = new T.Scene(), copie = m.groupe.clone(); const retirer = [];
    copie.traverse((o) => { if (o.isMesh && (o.material.transparent || !o.visible)) retirer.push(o); }); retirer.forEach((o) => o.removeFromParent());
    s.add(copie); s.overrideMaterial = projeter; s.matrixWorldAutoUpdate = true;
    rendu.setClearColor(0x000000, 1); rendu.setRenderTarget(brut); rendu.render(s, camera);
    const passe = (src, dst, x, y) => { etale.material.uniforms.t.value = src.texture; etale.material.uniforms.pas.value.set(x / TAILLE, y / TAILLE); rendu.setRenderTarget(dst); etale.render(rendu); };
    passe(brut, a, .9, 0); passe(a, net, 0, .9);
    passe(net, a, 3.4, 0); passe(a, large, 0, 3.4); passe(large, a, 2.2, 0); passe(a, large, 0, 2.2);
    rendu.setRenderTarget(null); brut.dispose(); a.dispose();
    m.ombre = [net, large];
  };
  projeter.depthTest = true;

  const VOITURES = [
    { f: "countach", avant: -1, nom: "Lamborghini Countach LPI 800-4" },
    { f: "f1", avant: 1, nom: "McLaren F1" },
    { f: "diablo", avant: 1, nom: "Lamborghini Diablo GT" },
    { f: "porsche", avant: 1, nom: "Porsche Mission R" },
    { f: "bentley", avant: 1, nom: "Bentley Mulliner Bacalar" },
    { f: "r8", avant: 1, nom: "Audi R8 V10" },
    { f: "alfa", avant: 1, nom: "Alfa Romeo 33 Stradale" },
    { f: "bmw", avant: 1, nom: "BMW M1 Procar" },
    { f: "w14", avant: 1, nom: "Mercedes-AMG W14" }
  ];
  const chargeur = new GLTFLoader(); chargeur.setMeshoptDecoder(MeshoptDecoder);
  const charges = {};
  const charger = (k) => charges[k] || (charges[k] = (async () => {
    const v = VOITURES[k], gltf = await chargeur.loadAsync("models3d/" + v.f + ".glb?v=96");
    const auto = gltf.scene, pose = new T.Group(); pose.add(auto);
    let boiteAuto = new T.Box3().setFromObject(auto), t = boiteAuto.getSize(new T.Vector3());
    if (t.z > t.x) pose.rotation.y = Math.PI / 2;
    const tour = new T.Group(); tour.add(pose); if (v.avant < 0) tour.rotation.y = Math.PI;
    const groupe = new T.Group(); groupe.add(tour);
    boiteAuto = new T.Box3().setFromObject(groupe); t = boiteAuto.getSize(new T.Vector3());
    const e = 2 / Math.max(t.x, t.z), c = boiteAuto.getCenter(new T.Vector3());
    groupe.scale.setScalar(e); groupe.position.set(-c.x * e, -boiteAuto.min.y * e, -c.z * e);
    const reflets = new Map(), feux = [], boites = new Map(), refs = new Map(), refaites = new Map(), aniso = rendu.capabilities.getMaxAnisotropy();
    const matiere = (m0) => {
      if (refaites.has(m0)) return refaites.get(m0);
      let mat = m0; const [motif, teinte, metal = .82] = (PEINTURE[v.f] || PEINTURE_DEFAUT);
      if (motif.test(m0.name)) mat = new T.MeshPhysicalMaterial({ name: m0.name, color: teinte ?? m0.color, map: m0.map, metalness: metal, roughness: .33, clearcoat: 1, clearcoatRoughness: .015, side: m0.side, vertexColors: m0.vertexColors }); if (motif.test(m0.name) && metal > .5) pailleter(mat);
      else { if (mat.transmission > 0) mat.transmission = 0; if (mat.transparent && mat.opacity < .6 && mat.opacity > .05) { mat.color.set(0x020305); mat.opacity = .78; mat.roughness = 0; mat.metalness = 0; mat.depthWrite = false; } }
      if (VERRES.test(m0.name)) { mat.transparent = true; mat.opacity = .12; mat.metalness = 0; mat.roughness = 0; mat.depthWrite = false; }
      if (v.f === "porsche" && /^(Glass|Doorlfg1)/.test(m0.name)) { mat.transparent = true; mat.color.set(0x020305); mat.map = null; mat.opacity = .8; mat.roughness = 0; mat.metalness = 0; mat.depthWrite = false; }
      mat.envMapIntensity = motif.test(m0.name) ? 1.9 : 1.25;
      if (motif.test(m0.name) && (v.f === "alfa" || v.f === "w14")) { mat.roughness = .24; mat.envMapIntensity = v.f === "w14" ? 3.2 : 2.4; }
      /* Countach : hexagones en anneaux, l'intérieur reste un verre sombre. */
      if (v.f === "countach" && m0.name === "Material.010") { mat.map = null; mat.color.set(0x1a0202); mat.roughness = .1; mat.metalness = .2; }
      if (/^(tire|tyre)/i.test(m0.name)) { mat.roughness = .92; mat.metalness = 0; mat.envMapIntensity = .35; }
      for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) if (mat[k]) mat[k].anisotropy = aniso;
      const f = (FEUX[v.f] || FEUX_DEFAUT).find(([r]) => r.test(m0.name));
      if (f) { mat.emissive = new T.Color(f[1]); if (v.f !== "diablo") mat.emissiveMap = v.f === "porsche" ? null : mat.map; mat.emissiveIntensity = f[2]; optique(mat, v.f === "diablo"); mat.needsUpdate = true; feux.push([mat, f[2]]); }
      else if (mat.emissive) mat.emissiveIntensity = Math.min(mat.emissiveIntensity, .15);
      for (const [r, dessin, ref] of SIGNATURES[v.f] || []) if (r.test(m0.name)) { retouche(mat, dessin, boites.get(ref.source) || boites.set(ref.source, { value: new T.Vector4(1e9, 1e9, -1e9, -1e9), haut: new Float32Array(24), bas: new Float32Array(24) }).get(ref.source), DESSINS[dessin]); refs.set(ref.source, ref); }
      /* Faces intérieures visibles (habitacle) : plus de jour à travers la carrosserie. */
      if (!mat.transparent) mat.side = T.DoubleSide;
      if (v.f === "r8" && m0.name === "glass") { mat.color.set(0x010203); mat.opacity = .9; }
      /* Échappements en titane bruni plutôt qu'en plastique. */
      const ech = ECHAPPEMENTS[v.f];
      if (ech && ech[0].test(m0.name)) { if (ech[1]) retouche(mat, "titane", { value: new T.Vector4() }, `if(vW2.x<-.78&&vW2.y<.25&&abs(vW2.z)<.34){diffuseColor.rgb=vec3(.2,.17,.14);metalnessFactor=1.;roughnessFactor=.27;}`);
        else { mat.map = null; mat.color.set(0x5a5149); mat.metalness = 1; mat.roughness = .27; } }
      mat.envMap = scene.environment; reflets.set(mat, mat.envMapIntensity);
      refaites.set(m0, mat); return mat;
    };
    auto.traverse((o) => { if (!o.isMesh) return; const nom = o.material.name, [motif] = (PEINTURE[v.f] || PEINTURE_DEFAUT);
      /* Normales recalculées sur la peinture : les reflets coulent sans cassures. */
      if (motif.test(nom)) o.geometry = toCreasedNormals(o.geometry, 38 * Math.PI / 180);
      o.userData.feu = (FEUX[v.f] || FEUX_DEFAUT).some(([r]) => r.test(nom));
      if (PLAQUES[v.f] && PLAQUES[v.f].test(nom)) o.visible = false;
      o.material = matiere(o.material); o.castShadow = !o.material.transparent; o.receiveShadow = true; });
    const pieces = []; auto.traverse((o) => { if (o.isMesh) pieces.push(o); });
    groupe.updateMatrixWorld(true);
    for (const [cle, ref] of refs) { const b = boites.get(cle).value, q = new T.Vector3();
      for (const o of pieces) if (ref.test(o.material.name)) { const a = o.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const z = Math.abs(q.z); b.set(Math.min(b.x, z), Math.min(b.y, q.y), Math.max(b.z, z), Math.max(b.w, q.y)); } }
      /* Profil haut/bas de l'optique, pour que le tracé suive sa forme. */
      const fiche = boites.get(cle), haut = new Float32Array(24).fill(-1e9), bas = new Float32Array(24).fill(1e9), A = new T.Vector3(), B = new T.Vector3();
      for (const o of pieces) if (ref.test(o.material.name)) { const a = o.geometry.attributes.position, ix = o.geometry.index, c = ix ? ix.count : a.count;
        for (let i = 0; i + 2 < c; i += 3) for (let k = 0; k < 3; k++) { A.fromBufferAttribute(a, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(a, ix ? ix.getX(i + (k + 1) % 3) : i + (k + 1) % 3).applyMatrix4(o.matrixWorld);
          for (let n = 0; n <= 16; n++) { const z = Math.abs(A.z + (B.z - A.z) * n / 16), y = A.y + (B.y - A.y) * n / 16, j = Math.max(0, Math.min(23, Math.round((z - b.x) / (b.z - b.x) * 23))); haut[j] = Math.max(haut[j], y); bas[j] = Math.min(bas[j], y); } } }
      for (let j = 0; j < 24; j++) if (haut[j] < -1e8) { haut[j] = j ? haut[j - 1] : b.w; bas[j] = j ? bas[j - 1] : b.y; }
      if (fiche.haut) { fiche.haut.set(haut); fiche.bas.set(bas); } else { fiche.haut = haut; fiche.bas = bas; } }
    /* Plaque avant de la R8 : retirer les faces planes de la plaque. */
    if (v.f === "r8") for (const o of pieces) if (o.material.name === "black_matt") { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes.position, garde = [], q = [new T.Vector3(), new T.Vector3(), new T.Vector3()], t3 = new T.Triangle(), nn = new T.Vector3();
      for (let i = 0; i + 2 < a.count; i += 3) { q.forEach((x, k) => x.fromBufferAttribute(a, i + k).applyMatrix4(o.matrixWorld)); t3.set(...q).getNormal(nn);
        if (!q.every((x) => x.x > .84 && Math.abs(x.z) < .19 && x.y > .07 && x.y < .2)) garde.push(i, i + 1, i + 2); }
      g.setIndex(garde); o.geometry = g; }
    return { groupe, pieces, feux, reflets, halo: HALO[v.f] || HALO_DEFAUT, h: t.y * e };
  })().catch((e) => { delete charges[k]; throw e; }));

  const calme = () => document.body.classList.contains("sans-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = () => !document.hidden && document.getElementById("ajout").classList.contains("active") && !document.getElementById("ajout").classList.contains("compose");
  const doux = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const mix = (a, b, u) => a + (b - a) * u;
  const PLANS = {
    countach: [
      { d: 2.6, f: 100, cible: [[-.9, .62, .16], [-.86, .6, .3]], az: [-72, -62], el: [6, 5], W: [.6, .54], axe: [0, 1, 0], lum: [.42, .05], larg: .07, feu: 1 },
      { d: 2.8, f: 85, cible: [[-.45, .6, .4], [-.15, .6, .4]], az: [-38, -18], el: [9, 11], W: [1, .95], axe: [1, 0, 0], lum: [-.9, .35], larg: .16 },
      { d: 2.4, f: 70, cible: [[.78, .4, .3], [.62, .36, .42]], az: [68, 40], el: [8, 6], W: [.7, .76], axe: [1, 0, 0], lum: [.3, 1], larg: .13 },
      { d: 4, f: 50, cible: [[0, .45, 0], [0, .45, 0]], az: [0, -24], el: [5, 9], W: [2.05, 2.3], axe: [1, 0, 0], lum: [1.2, -1.2], larg: .4, plein: 1 }
    ],
    f1: [
      { d: 2.4, f: 85, cible: [[-.3, .95, 0], [0, .95, 0]], az: [34, 52], el: [30, 26], W: [1, .9], axe: [1, 0, 0], lum: [-.8, .4], larg: .13 },
      { d: 2.6, f: 100, cible: [[.86, .5, .2], [.86, .42, .22]], az: [72, 60], el: [20, 8], W: [.8, .62], axe: [0, 0, 1], lum: [-.4, .5], larg: .09 },
      { d: 2.6, f: 65, cible: [[.3, .45, .42], [-.35, .45, .42]], az: [12, -12], el: [7, 7], W: [1.05, 1.05], axe: [1, 0, 0], lum: [.75, -.6], larg: .15 },
      { d: 4, f: 50, cible: [[-.1, .48, 0], [-.6, .5, 0]], az: [-35, -78], el: [12, 7], W: [2.15, 1.3], axe: [1, 0, 0], lum: [-1.3, .9], larg: .35, plein: .8, feu: 1 }
    ],
    diablo: [
      { d: 2.4, f: 100, cible: [[.6, .3, .42], [.6, .3, .42]], az: [6, -10], el: [2, 4], W: [.46, .62], axe: [0, 1, 0], lum: [.02, .36], larg: .09 },
      { d: 2.6, f: 40, cible: [[.92, .25, -.1], [.9, .25, .15]], az: [78, 50], el: [2, 4], W: [1, 1.1], axe: [0, 0, 1], lum: [-.55, .55], larg: .13 },
      { d: 2.6, f: 75, cible: [[-.7, .72, 0], [-.55, .85, 0]], az: [-52, -66], el: [7, 30], W: [1.2, 1.1], axe: [1, 0, 0], lum: [-.2, -1.05], larg: .17 },
      { d: 4.2, f: 45, cible: [[0, .45, 0], [0, .45, 0]], az: [-28, -58], el: [6, 8], W: [2.05, 2.4], axe: [1, 0, 0], lum: [-1.2, 1.2], larg: .45, plein: 1, feu: 1, extinction: true }
    ]
  };
  const serie = (h) => [
    { d: 2.6, f: 85, cible: [[.82, h, .28], [.8, h, .34]], az: [66, 50], el: [9, 7], W: [.85, .72], axe: [0, 0, 1], lum: [-.4, .5], larg: .1 },
    { d: 2.6, f: 75, cible: [[.3, .5, .4], [-.3, .5, .4]], az: [14, -14], el: [9, 9], W: [1.15, 1.15], axe: [1, 0, 0], lum: [.75, -.6], larg: .15 },
    { d: 2.6, f: 85, cible: [[-.82, h + .08, .2], [-.8, h + .06, .28]], az: [-70, -55], el: [10, 8], W: [.95, .8], axe: [0, 1, 0], lum: [.5, .1], larg: .08, feu: 1 },
    { d: 4, f: 50, cible: [[0, .45, 0], [0, .45, 0]], az: [28, 54], el: [9, 7], W: [2.15, 2.35], axe: [1, 0, 0], lum: [-1.2, 1.2], larg: .42, plein: 1 }
  ];
  PLANS.porsche = serie(.46); PLANS.bentley = serie(.52); PLANS.bmw = serie(.44); PLANS.r8 = serie(.46); PLANS.alfa = serie(.46); PLANS.w14 = serie(.36);
  /* Ordre tiré au sort à chaque ouverture. */
  for (let i = VOITURES.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [VOITURES[i], VOITURES[j]] = [VOITURES[j], VOITURES[i]]; }
  /* Plans plus lents ; les gros plans sont resserrés (le dernier garde la voiture entière). */
  Object.values(PLANS).forEach((l) => l.forEach((q, i) => { q.d *= 1.8; if (i < l.length - 1) q.W = q.W.map((w) => w * .84); }));
  const credit = document.createElement("p"); credit.className = "credit3d"; toile.after(credit);
  let n = 0, p = 0, m = null, plans = null, t = 0, avant = null, decal = 0, elan = 0, doigt = null, numero = 0;
  async function montrer() {
    if (m) scene.remove(m.groupe);
    m = null;
    const k = ((n % VOITURES.length) + VOITURES.length) % VOITURES.length, v = VOITURES[k], moi = ++numero;
    let mm; try { mm = await charger(k); } catch (e) { console.error(e); pret(); return; }
    if (moi !== numero) return;
    m = mm; if (!m.ombre) ombrer(m); scene.add(m.groupe); sol.material.uniforms.tNet.value = m.ombre[0].texture; sol.material.uniforms.tLarge.value = m.ombre[1].texture; plans = PLANS[v.f] || PLANS.countach; p = 0; t = 0; decal = 0; credit.textContent = v.nom;
    pret();
    const suivante = (k + 1) % VOITURES.length;
    Object.keys(charges).forEach((c) => { if (+c === k || +c === suivante) return; const vieux = charges[c]; delete charges[c]; vieux.then((o) => { (o.ombre || []).forEach((x) => x.dispose()); o.pieces.forEach((q) => { q.geometry.dispose(); Object.values(q.material).forEach((x) => x && x.isTexture && x.dispose()); q.material.dispose(); }); }).catch(() => {}); });
    charger(suivante).catch(() => {});
  }
  function dessiner() {
    const L = toile.clientWidth, H = toile.clientHeight;
    if (!L || !H) return;
    const ech = rendu.getPixelRatio();
    if (toile.width !== Math.floor(L * ech) || toile.height !== Math.floor(H * ech)) { rendu.setSize(L, H, false); image.setSize(Math.floor(L * ech), Math.floor(H * ech)); finale.material.uniforms.px.value.set(1 / Math.floor(L * ech), 1 / Math.floor(H * ech)); flou.setPixelRatio(.8); flou.setSize(L, H); }
    const P = plans[p], u = Math.min(1, t / P.d), e = doux(u) * .65 + u * .35, asp = L / H, dernier = p === plans.length - 1;
    const cible = new T.Vector3(...[0, 1, 2].map((i) => mix(P.cible[0][i], P.cible[1][i], e))); cible.y *= m.h;
    const az = (mix(P.az[0], P.az[1], e) + decal) * Math.PI / 180, el = mix(P.el[0], P.el[1], e) * Math.PI / 180;
    /* La focale règle la perspective, la distance garde la largeur cadrée. */
    const fx = P.f / 18, fy = fx * asp, large = mix(P.W[0], P.W[1], e), dist = fx * large / 2 * Math.max(1, asp / 1.5);
    const vers = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    /* Raccord : filé latéral à la fin et au début de chaque voiture. */
    const file = dernier ? Math.pow(Math.max(0, (t - (P.d - 1.1)) / 1.1), 3) : p === 0 ? -Math.pow(Math.max(0, 1 - t / 1.2), 3) : 0;
    cible.addScaledVector(new T.Vector3(Math.cos(az), 0, -Math.sin(az)), file * large * .8);
    camera.fov = 2 * Math.atan(1 / fy) * 180 / Math.PI; camera.aspect = asp; camera.updateProjectionMatrix();
    camera.position.copy(cible).addScaledVector(vers, dist); camera.lookAt(cible);
    /* Balayage : la bande lumineuse glisse, les reflets du studio tournent avec elle. */
    const pos = mix(P.lum[0], P.lum[1], doux(u)), cote = vers.z < 0 ? -1 : 1;
    const noir = P.extinction ? doux((t - (P.d - 2.2)) / 1.5) : 0;
    const plein = (P.plein || 0) * doux((u - .1) / .55) * (1 - noir);
    bande.width = P.larg * 1.6; bande.height = 1.3;
    if (P.axe[0]) { bande.position.set(pos, 1.05, cote * .85); bande.lookAt(pos, .25, 0); }
    else if (P.axe[1]) { bande.position.copy(cible).addScaledVector(vers, .9); bande.position.y = pos + .15; bande.width = 1.4; bande.height = .1; bande.lookAt(cible.x, pos, cible.z); }
    else { bande.position.set(cible.x + vers.x * .9, .85, pos); bande.lookAt(cible); }
    bande.intensity = (4 + 3 * plein) * (1 - noir);
    ruban.position.set(mix(-.5, .5, u) * (P.axe[2] ? .4 : 1), 1.15, mix(-.55, .55, doux(u))); ruban.lookAt(ruban.position.x, 0, ruban.position.z * .3); ruban.intensity = (10 + 3 * plein) * (1 - noir);
    principale.position.set(cible.x + pos * .6, 2.2, cote * 1.4); principale.target.position.set(cible.x, .2, 0);
    principale.intensity = (.08 + 1.05 * plein) * (1 - noir);
    scene.environmentIntensity = (.5 + .42 * plein) * (1 - .9 * noir);
    scene.environmentRotation.y = (P.axe[0] ? pos * .9 : 0) + (u - .5) * .7;
    m.reflets.forEach((base, mat) => { mat.envMapIntensity = base * scene.environmentIntensity; mat.envMapRotation.y = scene.environmentRotation.y; });
    sol.material.uniforms.lueur.value = (.45 + .75 * plein) * (1 - noir);
    contre.intensity = 1.5 * (1 - noir) + .25;
    const feu = (.8 + .2 * doux(u / .4)) * (P.extinction ? 1 - .8 * doux((t - (P.d - 1)) / 1) : 1);
    m.feux.forEach(([mat, base]) => { mat.emissiveIntensity = base * feu; });
    toile.style.opacity = Math.min(doux(t / .9), P.extinction ? 1 - doux((t - (P.d - .7)) / .7) : doux((P.d - t) / .7));
    /* 1) les optiques seules sur fond noir, floutées ; 2) l'image complète, plus ce halo. */
    const avantMat = m.pieces.map((o) => [o.material, o.visible]);
    m.pieces.forEach((o) => { if (!o.userData.feu) { if (o.material.transparent) o.visible = false; else o.material = NOIR; } });
    [eclat.strength, eclat.radius] = m.halo;
    sol.visible = false; flou.render(); sol.visible = true;
    m.pieces.forEach((o, i) => { [o.material, o.visible] = avantMat[i]; });
    const reglages = finale.material.uniforms; reglages.graine.value = (t * 61) % 97;
    rendu.setRenderTarget(image); rendu.render(scene, camera); rendu.setRenderTarget(null); finale.render(rendu);
  }
  function pas(maintenant) {
    requestAnimationFrame(pas);
    const dt = Math.min(.05, (maintenant - (avant ?? maintenant)) / 1000); avant = maintenant;
    if (!m || !visible()) return;
    if (calme()) { p = plans.length - 1; t = plans[p].d * .6; dessiner(); return; }
    if (doigt) { if (!doigt.fige) dessiner(); return; }
    t += dt; decal += elan; elan *= .93;
    if (t >= plans[p].d) { if (p < plans.length - 1) { p++; t = 0; decal = 0; } else { n++; montrer(); return; } }
    dessiner();
  }
  toile.aller = async (voiture, plan, u) => { n = typeof voiture === "string" ? VOITURES.findIndex((v) => v.f === voiture) : voiture; await montrer(); p = plan; t = u * plans[p].d; doigt = { x: 0, d: 9, fige: true }; dessiner(); };
  /* Glisser pour tourner autour, toucher pour passer à la voiture suivante. */
  toile.addEventListener("pointerdown", (e) => { doigt = { x: e.clientX, d: 0 }; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener("pointermove", (e) => { if (!doigt) return; const d = e.clientX - doigt.x; doigt.x = e.clientX; doigt.d += Math.abs(d); elan = -d * .35; decal += elan; });
  const lacher = () => { if (doigt && doigt.d < 6) { n++; montrer(); } doigt = null; };
  toile.addEventListener("pointerup", lacher); toile.addEventListener("pointercancel", () => { doigt = null; });
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); m = null; });
  toile.addEventListener("webglcontextrestored", () => location.reload());
  montrer(); requestAnimationFrame(pas);
  return true;
};
