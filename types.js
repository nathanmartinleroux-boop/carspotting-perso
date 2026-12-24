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
/* Profils au trait, avant à gauche, dessinés aux cotes approximatives (mm) d'un modèle emblématique par type. */
const SILHOUETTES = (() => {
  /* a, b : axes des roues ; r : rayon ; n : branches de jante (0 = pleine) ; o : contour du nez à la poupe ; v : vitres ; d : lignes caractéristiques ; y : bas de caisse */
  const P = {
    /* Cullinan */ "SUV": { a: 920, b: 4215, r: 400, n: 0, y: 330, o: "M90 420L55 560L45 1130Q50 1230 180 1245L1560 1345L2150 1775Q2250 1840 2500 1842L4150 1820Q4400 1810 4560 1740L4700 1745L4720 1700L5040 1330Q5260 1310 5300 1180L5340 760L5280 430", v: "M1740 1350L2250 1730Q2320 1765 2500 1765L2880 1765V1345ZM2980 1765H3850V1345H2980ZM3950 1765L4330 1745Q4520 1700 4700 1420L4560 1345H3950Z", d: "M50 1080L260 1090M110 1080V640M1600 1330V560Q1600 480 1700 480M2930 1340V480M4000 1340V900Q4000 700 4200 700M2450 1180H2850M3010 1180H3400M200 1180Q2600 1250 5200 1210M1400 520H3900" },
    /* Defender 110 */ "4x4": { a: 870, b: 3892, r: 410, n: 5, y: 420, o: "M70 520L40 700L50 1130Q60 1220 170 1240L1420 1330L1780 1900Q1840 1975 1980 1975L4560 1960Q4650 1950 4660 1860L4750 640L4720 520", v: "M1620 1370L1930 1850H2450V1370ZM2560 1850H3400V1370H2560ZM3510 1850H4100V1370H3510ZM4350 1370V1850H4560V1370ZM2600 1930H3300M3600 1930H4100", d: "M2505 1340V560M3455 1340V700M70 1100H330M60 980H280M1420 1330H4700M4770 1400H4960V760H4770M1500 620H3300M1900 2040H4500M2000 2040V1975M4400 2040V1960" },
    /* 911 GT3 RS */ "Sportive": { a: 1000, b: 3457, r: 345, n: 5, y: 190, o: "M60 260L30 380Q60 560 260 650Q700 830 1350 870L2000 1240Q2250 1340 2600 1310Q3100 1250 3700 960L4350 880Q4540 850 4560 700L4540 420L4450 300", v: "M1620 890L2100 1200Q2300 1260 2600 1240Q2950 1200 3250 1000L3150 920Z", d: "M3780 930L3950 1420M4000 910L4170 1420M3650 1440L4560 1400L4600 1290M3650 1440V1370M30 300L420 250M600 700Q900 860 1300 800M780 720L860 790M930 740L1010 805M1700 870L1780 380H2900M3150 620Q3300 700 3300 560" },
    /* DB12 */ "Coupé": { a: 940, b: 3745, r: 360, n: 10, y: 200, o: "M80 280L40 420Q40 620 260 690Q900 870 1850 900L2450 1230Q2750 1320 3100 1290Q3600 1210 4150 950L4600 930Q4720 900 4700 700L4640 330", v: "M2120 930L2600 1200Q2800 1250 3050 1230Q3400 1180 3700 990L3450 950Z", d: "M40 480Q200 560 330 520M1450 620H1800M1550 540H1900M1900 880Q1850 500 2100 340M2100 700Q3000 760 3500 700Q4000 880 4600 800M4550 940L4720 990" },
    /* décapotable GT */ "Cabriolet": { a: 920, b: 3590, r: 350, n: 5, y: 200, o: "M80 280L40 450Q60 640 300 700Q900 860 1800 900L3100 900Q3300 1050 3550 1000L3800 950L4420 930Q4560 880 4560 700L4500 330", v: "", d: "M1800 900L2450 1270L2530 1250L2000 910M2900 900V1130Q3050 1180 3180 1080M40 500L380 540M1950 860Q1900 500 2100 350M2100 640Q3200 720 4450 760" },
    /* Classe S */ "Berline": { a: 880, b: 3986, r: 370, n: 10, y: 210, o: "M80 300L40 480L60 800Q100 900 300 930L1550 1040L2300 1440Q2600 1530 3100 1500Q3600 1450 4200 1110L4950 1060Q5140 1040 5150 850L5180 500L5100 320", v: "M1800 1060L2400 1400Q2600 1450 2900 1445V1060ZM2990 1445Q3450 1420 3850 1160L3950 1070L2990 1060Z", d: "M60 780L420 830M4700 960H5150M1650 1040V400M2945 1040V330M4000 1040V650M2400 900H2750M3050 900H3400M200 820Q2600 900 5000 900" },
    /* RS6 Avant */ "Break": { a: 970, b: 3900, r: 385, n: 5, y: 210, o: "M80 280L40 450L80 790Q140 880 320 900L1500 1020L2250 1420Q2500 1490 2900 1475Q4000 1440 4550 1380L4800 1400L4850 1350L4750 1290L4970 900L4990 500L4900 320", v: "M1760 1040L2350 1370Q2500 1400 2800 1400V1040ZM2890 1400H3600V1040H2890ZM3700 1400L4200 1370L4500 1150L4380 1060L3700 1040Z", d: "M50 620L380 660V500M1600 1010V420M2845 1020V350M3650 1020V640M2400 1520H4300M450 740Q900 880 1500 780M3400 760Q3900 900 4400 780M4750 900H4990" },
    /* Mini */ "Citadine": { a: 750, b: 3245, r: 320, n: 5, y: 220, o: "M70 300L30 500Q30 800 220 880Q600 1000 1200 1010L1600 1380Q1700 1430 2000 1440L3400 1420Q3600 1400 3640 1300L3800 950Q3870 700 3820 320", v: "M1430 1040L1750 1340H2500V1040ZM2600 1340H3350Q3480 1320 3520 1200L3560 1040H2600Z", d: "M1200 1010L3800 980M250 830A110 110 0 1 0 470 840M3660 900H3790V700M1350 1010V420M2550 1010V300" },
    /* F8 */ "Supercar": { a: 1100, b: 3700, r: 355, n: 5, y: 170, o: "M50 200L30 300Q300 520 700 600Q1100 760 1550 750L2150 1130Q2450 1220 2800 1170L3800 940L4450 930Q4560 900 4560 750L4480 400L4350 220", v: "M1750 780L2250 1100Q2500 1150 2750 1110Q2950 1070 3100 960L2800 820Z", d: "M3450 830Q2900 800 2700 480Q3100 420 3450 520ZM500 450L900 480M3900 940L4000 1010H4500M1700 700L1650 330H2500M4200 650H4520" },
    /* Chiron */ "Hypercar": { a: 1000, b: 3710, r: 360, n: 5, y: 170, o: "M50 220L30 420Q150 620 500 700Q900 800 1400 820L2000 1140Q2400 1240 2900 1180Q3700 1060 4500 900Q4560 870 4545 700L4500 420L4380 220", v: "M1650 850L2100 1100Q2400 1170 2700 1120L2900 960L2550 870Z", d: "M2500 1195C3450 1150 3500 380 2500 420M2600 1195C3600 1150 3650 380 2600 340H1500M50 520L380 560M4200 940L4400 1000H4560M4150 640H4540" },
    /* Skyline R34 */ "JDM": { a: 930, b: 3595, r: 345, n: 6, y: 200, o: "M70 290L40 480L60 700Q120 780 300 800L1500 920L2150 1320Q2300 1370 2700 1360Q3000 1350 3150 1280L3700 1010L4520 1000Q4590 980 4590 900L4600 420L4500 300", v: "M1750 940L2250 1260H2750V940ZM2850 1260Q3000 1250 3100 1210L3450 990L2850 940Z", d: "M3900 1010L4000 1290M4450 1000L4500 1290M3850 1330H4640V1270H3850ZM40 560H420M80 420H500V330M1620 920V380M2900 920V330M4380 860H4590M200 760Q2500 850 4500 800" },
    /* pick-up pleine taille */ "Pick-up": { a: 950, b: 4640, r: 420, n: 6, y: 440, o: "M80 520L40 700L50 1250Q70 1330 200 1350L1550 1440L2150 1920Q2230 1970 2400 1970L3750 1950Q3850 1940 3850 1850V1400H5850L5900 1300V620L5820 520", v: "M1800 1460L2300 1850H2900V1460ZM3000 1850H3650V1460H3000Z", d: "M50 1180H380V850H50M1650 1440V600M2950 1440V600M3900 1430V600M3900 1280H5850M5750 1250V900M1500 640H3800" },
    /* fourgon de luxe */ "Monospace": { a: 900, b: 4020, r: 360, n: 7, y: 250, o: "M80 330L40 500L70 900Q130 1030 350 1080L1100 1230L2050 1850Q2250 1940 2600 1945L4600 1920Q4850 1900 4900 1700L5000 1000L4980 340", v: "M1500 1270L2250 1800H2500V1270ZM2600 1800H3600V1270H2600ZM3700 1800H4650Q4800 1750 4830 1550L4860 1270H3700Z", d: "M60 850L420 930M2550 1250V380M3650 1250V380M2700 1130H4700M4780 1200H4990" }
  };
  const s = .047, f = (n) => +n.toFixed(1), X = (x) => f(5 + x * s), Y = (y) => f(100 - y * s);
  const tracer = (p) => p.replace(/([MLQCHVAZ])([^MLQCHVAZ]*)/g, (_, c, t) => {
    const n = (t.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    if (c === "Z") return "Z";
    if (c === "H") return "H" + X(n[0]);
    if (c === "V") return "V" + Y(n[0]);
    if (c === "A") return `A${f(n[0] * s)} ${f(n[1] * s)} ${n[2]} ${n[3]} ${n[4]} ${X(n[5])} ${Y(n[6])}`;
    return c + n.map((v, k) => (k % 2 ? Y(v) : X(v))).join(" ");
  });
  const roue = (x, r, n) => {
    const cx = X(x), cy = Y(r), R = r * s;
    let j = "";
    for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n - 1.57; j += `M${f(cx + R * .18 * Math.cos(a))} ${f(cy + R * .18 * Math.sin(a))}L${f(cx + R * .66 * Math.cos(a))} ${f(cy + R * .66 * Math.sin(a))}`; }
    return `<circle cx="${cx}" cy="${cy}" r="${f(R)}"/><circle cx="${cx}" cy="${cy}" r="${f(R * .68)}"/><circle cx="${cx}" cy="${cy}" r="${f(R * .16)}"/>${j ? `<path d="${j}"/>` : ""}`;
  };
  return Object.fromEntries(Object.entries(P).map(([k, { a, b, r, n, y, o, v, d }]) => {
    const R = r + 55, dx = Math.sqrt(R * R - (y - r) * (y - r)), fin = o.match(/-?\d+ -?\d+$|-?\d+$/)[0];
    const bas = `L${fin.includes(" ") ? fin.split(" ")[0] : b + dx} ${y}L${b + dx} ${y}A${R} ${R} 0 1 0 ${b - dx} ${y}L${a + dx} ${y}A${R} ${R} 0 1 0 ${a - dx} ${y}`;
    const debut = o.match(/^M(-?\d+) (-?\d+)/);
    const corps = tracer(o + bas + `L${debut[1]} ${debut[2]}Z`);
    return [k, `<svg class="profil" viewBox="0 0 290 104" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path class="corps" d="${corps}" fill="currentColor" fill-opacity=".07"/>${v ? `<path d="${tracer(v)}" fill="currentColor" fill-opacity=".14"/>` : ""}<path class="detail" d="${tracer(d)}"/>${roue(a, r, n)}${roue(b, r, n)}</svg>`];
  }));
})();
