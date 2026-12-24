/* SpotGarage - types de carrosserie, déduits du nom du modèle, et silhouettes de profil. */
const TYPES = ["Citadine", "Sportive", "Coupé", "Cabriolet", "Berline", "Break", "SUV", "4x4", "Pick-up", "Monospace", "Supercar", "Hypercar", "JDM"];
function typeDe(mq, mod, c = {}) {
  const n = String(mod), ch = +c.puissance || 0, prix = +c.prixCourant || 0, an = +c.annee || 0, est = (r) => r.test(n);
  if (est(/F-?150|Raptor|Ranger\b|Hilux|Amarok|Cybertruck|Silverado|Navara|L200|Gladiator|Syclone|Pick.?up/i) || mq === "RAM") return "Pick-up";
  if (est(/Defender|Wrangler|Classe G|^G ?(55|63|65|500|350|Wagon)|Land Cruiser|Patrol|Jimny|Bronco|Grenadier|Niva|Samurai|Pajero|^CJ|^H[123]\b|Series I/i) || mq === "Hummer" || (mq.startsWith("Mercedes") && est(/\bG ?(55|63|65)\b/))) return "4x4";
  if (est(/Cayenne|Macan|Urus|Purosangue|Bentayga|Cullinan|DBX|Levante|Grecale|Stelvio|Tonale|GL[ABCES]\b|GL[ABCES] |Range Rover|Evoque|Velar|Discovery|[EF]-Pace|Tucson|Santa Fe|Qashqai|Juke|^[2-5]008|Captur|Kadjar|Austral|Arkana|Duster|Tiguan|Touareg|T-Roc|T-Cross|RAV4|CR-V|HR-V|CX-\d|Sportage|Sorento|Kuga|Model [XY]|XC\d0|Ateca|Karoq|Kodiaq|Formentor|Aircross|Yaris Cross|Countryman|\bSUV\b/i) || (mq === "BMW" && est(/^X[1-7M]/)) || (mq === "Audi" && est(/^(RS ?|S)?Q\d/)) || (mq === "Lexus" && est(/^(UX|NX|RX|LX|GX)\b/))) return "SUV";
  if (est(/Scenic|Scénic|Espace|Zafira|Touran|Sharan|Picasso|Multipla|Classe V|Alphard|Transporter|Combi|Type 2|Berlingo|Kangoo/i)) return "Monospace";
  if (((prix >= 9e5 || ch >= 900) && an >= 1990) || est(/Chiron|Veyron|LaFerrari|^P1\b|^918/)) return "Hypercar";
  if (mq === "Porsche" && est(/\bGT[234]\b/) && !est(/Spyder/)) return "Sportive";
  if (est(/Cabrio|Spider|Spyder|Roadster|Convertible|Volante|Targa|Barchetta|Speedster|MX-5|Boxster|Droptail|^Z[1348]\b|SLK|^SL\b|Elise|Aperta/i)) return "Cabriolet";
  if (est(/Avant\b|Touring|Break|\bSW\b|Shooting|Estate|Sport Turismo|Variant|Wagon/i)) return "Break";
  if (/^(Ferrari|Lamborghini|McLaren|Pagani|Koenigsegg|Bugatti|Gordon Murray)$/.test(mq) || est(/^R8\b|NSX|AMG GT\b|SLS|SLR|^GT ?\((2005|2017)\)|Carrera GT/i)) return "Supercar";
  if (/^(Nissan|Toyota|Honda|Mazda|Subaru|Mitsubishi|Datsun|Acura|Lexus)$/.test(mq) && est(/Skyline|GT-?R|Supra|RX-?[78]|Impreza|WRX|Lancer Evo|Type R|S2000|Silvia|[23]\d0 ?(Z|SX|ZX)|Fairlady|AE86|MR2|Celica|Integra|GR86|GT86|BRZ|LFA|2000 ?GT/i)) return "JDM";
  if (est(/GTI\b|Type R|Cupra|OPC|\bST\b|\bR\.?S\.?\b|Abarth|Rallye|Turbo 2|\bR26|Trophy/i) && !/^(Porsche|Audi)$/.test(mq)) return "Sportive";
  if (/^(Aixam|Smart|Mini|Abarth)$/.test(mq) || est(/Twingo|Clio|^20[5-8]\b|^10[678]\b|^C[123]\b|Polo|^up|Fiesta|^Ka\b|Corsa|Adam|Yaris|Aygo|^500|Panda|^A1\b|Ibiza|Sandero|Swift|Micra|^i[12]0|Picanto|^Rio|^AX|Saxo|^R?5\b|^4L|2 ?CV|^Ami|Zoe|Goggo|Isetta/i)) return "Citadine";
  if (est(/Berline|Classe [SEC]\b|^[SEC] ?\d{2,3}|Série [357]|^[357]\d\d|^M[35]\b|^(S|RS ?)?[468]\b|^A[34568]\b|Panamera|Taycan|Ghost|Phantom|Flying Spur|Mulsanne|Quattroporte|Ghibli|Giulia|Model [S3]|Passat|508|Talisman|^LS\b|Octavia|Superb|Mondeo|Laguna|Sedan/i)) return "Berline";
  if (est(/911|Cayman|Coup[ée]|Supra|Mustang|Camaro|Corvette|Vantage|DB\d|Continental|Wraith|^TT|M[24]\b|RC ?F|GT\b|F-Type|Alpine|A110/i) || ch >= 250) return "Coupé";
  return c.catBase === "Sportive" ? "Sportive" : "Berline";
}
/* Profils latéraux dessinés pour l'application (avant à gauche), aux proportions de modèles emblématiques. */
const SILHOUETTES = (() => {
  /* [haut de caisse, x roue avant, x roue arrière, rayon, vitres, lignes et appendices, bas de caisse] */
  const P = {
    "Citadine": ["M31 53C29 47 29 41 33 37Q39 33 55 30L74 29C83 20 91 15 103 14Q132 12 150 16C160 20 166 30 169 38Q172 46 170 56", 56, 147, 12.5, "M80 30C87 22 93 18 104 17.5L116 17.4V31ZM120 17.4Q138 17 148 20Q156 25 159 31H120Z", "M34 39l11-2M164 36l5 6M70 40Q115 36 165 38", 57],
    "Sportive": ["M11 55L13 47Q17 42 34 39L70 33C84 23 98 18 117 18Q137 19 155 28L176 33Q186 36 188 43L187 56", 45, 152, 14, "M78 33C89 25 100 21.5 116 21.5Q131 22.5 144 31L104 33Z", "M156 28L160 15L192 13L191 20L181 34M164 29L167 16M13 50l20-1M128 39h14l-3 9h-9M50 45Q100 40 180 40", 57],
    "Coupé": ["M9 55Q8 47 16 44Q35 37 72 35C90 24 104 19 120 20C142 22 160 31 176 36Q189 37 191 42L189 55", 42, 154, 13.5, "M83 35C96 26 106 23 119 23.5Q136 25 150 33L120 35Z", "M12 47l13-4M178 40h12M62 45Q110 41 170 41", 56],
    "Cabriolet": ["M10 55Q9 47 17 44Q36 37 76 36L90 36H128Q132 30 140 31L144 36Q166 36 184 39Q191 42 189 55", 43, 153, 13.5, "", "M77 36L97 19L101 20L87 36M120 36V30Q124 27 128 30M13 47l13-4M60 45Q110 42 176 42", 56],
    "Berline": ["M8 55Q7 46 14 43Q34 37 62 35C78 24 92 19 110 19Q128 19 140 24L158 34L184 36Q192 39 192 47L190 55", 40, 156, 13, "M72 35C84 26 94 22.5 108 22.5V35ZM113 22.5Q126 23 136 27L148 35H113Z", "M10 47l13-3M180 40h11M54 44H178", 56],
    "Break": ["M8 55Q7 46 14 43Q34 37 62 35C76 24 88 19 108 18Q140 17 164 20Q176 24 184 34Q192 38 191 46L189 55", 40, 154, 13.5, "M72 35C83 26 92 22 106 22V34ZM111 22H134V34H111ZM139 22Q155 22 165 24L176 34H139Z", "M108 14H160M162 16l10 3M10 47l13-3M55 44Q120 40 182 40", 56],
    "SUV": ["M14 56L13 38Q13 32 20 31L66 28L79 12Q81 9 87 9H166Q173 9 176 15L184 30Q188 33 188 40L187 56", 45, 152, 15.5, "M74 28L84 13.5H109V28ZM114 13.5H139V28H114ZM144 13.5H164Q169 14 171 18L175 28H144Z", "M13 36H20M13 40H20M112 30V55M70 39H176M181 34v9", 56],
    "4x4": ["M20 52V34Q21 30 26 30L62 28L70 9Q71 7 75 7H171Q175 7 175 11V52", 46, 148, 15.5, "M72 26L77.5 12H101V26ZM106 12H132V26H106ZM137 12H155V26H137ZM160 12H170V26H160Z", "M20 36H29M62 28H175M103 28V52M134 28V52M74 4H150M82 4v3M140 4v3M175 24h9v24h-9M66 33h8", 52],
    "Pick-up": ["M12 54V39Q13 33 22 32L56 29L73 11Q75 9 80 9H117Q121 9 121 13V30H190V54", 40, 156, 14.5, "M67 28L80 13H97V28ZM102 13H116V28H102Z", "M121 34H190M99 30V53M12 40h9M188 34v10", 54],
    "Monospace": ["M13 55Q12 44 20 41L48 34L83 14Q88 11 98 11H165Q179 12 183 22L188 40L186 55", 43, 153, 13, "M58 34L85 17.5Q89 15 98 15H106V34ZM111 15H141V34H111ZM146 15H164Q175 16 178 24L180 34H146Z", "M14 46l11-3M108 36V54M184 34v10", 55],
    "Supercar": ["M7 55L8 51Q22 43 64 39L70 37C86 25 99 21 115 22Q134 24 148 29L184 32Q192 35 192 43L188 55", 42, 153, 14, "M80 37C91 28 101 25 114 25.5Q126 27 134 32L112 37Z", "M142 37Q128 39 126 49L150 40ZM176 32l2-4h15M12 52h14M170 39h20M60 45L124 49", 56],
    "Hypercar": ["M6 55L7 50Q20 41 58 38L68 36C85 23 99 19 114 20Q146 22 172 33Q190 34 193 40L190 55", 43, 152, 14.5, "M78 36C90 26 101 23 113 23.5Q124 25 132 31L108 36Z", "M121 23C152 30 152 52 118 53M172 33l6-6h16M10 52h16M180 42h11", 56],
    "JDM": ["M10 56V46Q12 42 22 41L68 35L88 19Q92 16 100 16H128Q136 17 142 23L156 34L188 36Q192 38 192 44V56", 41, 154, 13.5, "M77 35L92 22Q95 19.5 101 19.5H112V35ZM117 19.5H127Q134 20 138 24L149 35H117Z", "M164 35L166 22H194V26H166M184 26l-1 10M10 48h16M10 52l20 0M188 42h4M60 45H180", 57]
  };
  const f = (n) => +n.toFixed(1);
  const roue = (x, r) => {
    let j = "";
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4 - 1.57; j += `M${f(x + 2.6 * Math.cos(a))} ${f(52 + 2.6 * Math.sin(a))}L${f(x + r * .68 * Math.cos(a))} ${f(52 + r * .68 * Math.sin(a))}`; }
    return `<circle cx="${x}" cy="52" r="${r}" fill="#050505" stroke="currentColor" stroke-width="1.5"/><circle cx="${x}" cy="52" r="${f(r * .7)}" fill="none" stroke="currentColor" stroke-width="1"/><path d="${j}" stroke="currentColor" stroke-width="1" fill="none"/><circle cx="${x}" cy="52" r="2.6" fill="currentColor"/>`;
  };
  return Object.fromEntries(Object.entries(P).map(([k, [haut, a, b, r, vitres, traits, bas]]) => {
    const R = r + 2.4, y = bas, dx = f(Math.sqrt(R * R - (y - 52) * (y - 52))), depart = haut.slice(1).match(/^[\d.]+/)[0];
    const corps = `${haut}V${y}H${f(b + dx)}A${R} ${R} 0 0 0 ${f(b - dx)} ${y}H${f(a + dx)}A${R} ${R} 0 0 0 ${f(a - dx)} ${y}H${depart}Z`;
    return [k, `<svg class="profil" viewBox="0 0 200 70" aria-hidden="true"><path d="${corps}" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${vitres ? `<path d="${vitres}" fill="#050505" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>` : ""}<path d="${traits}" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>${roue(a, r)}${roue(b, r)}</svg>`];
  }));
})();
