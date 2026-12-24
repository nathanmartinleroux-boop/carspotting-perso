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
/* Profils en traits effilés, avant à gauche, aux cotes approximatives (mm) d'un modèle emblématique par type. */
const SILHOUETTES = (() => {
  /* a, b : axes des roues ; r : rayon ; t : traits [épaisseur, points "x,y" ; "!" marque un angle vif] */
  const P = {
    /* Cullinan */ "SUV": [920, 4215, 400, [[75, "80,520 45,1000! 110,1230! 700,1300 1560,1360! 2200,1800! 2900,1840 4200,1810 4700,1730"], [65, "4520,1820 4850,1500 5080,1300 5300,1150 5320,700 5180,420"], [42, "1700,1370 2250,1740! 3300,1760 4300,1730 4700,1420!"], [26, "1600,1360 2900,1340 4600,1380"], [30, "2950,1750 2950,1360"], [55, "70,1120 340,1100"], [50, "5200,1150 5310,780"]]],
    /* Defender */ "4x4": [870, 3892, 410, [[70, "90,560 55,1130! 230,1240! 1420,1330! 1800,1940! 3000,1975 4600,1955! 4750,700 4700,450"], [40, "1620,1370! 1930,1850! 3300,1860 4520,1850! 4530,1380!"], [28, "900,1300 2500,1340 4700,1340"], [34, "2500,1850 2500,1370"], [34, "3480,1850 3480,1370"], [60, "4820,1420! 4950,1400 4950,800 4820,760!"], [55, "90,1090 320,1100"]]],
    /* 911 GT3 RS */ "Sportive": [1000, 3457, 345, [[70, "60,300 120,560 500,760 1350,870 2100,1270 2700,1310 3400,1100 4000,900 4480,840 4560,620 4470,330"], [40, "1620,890 2150,1210 2700,1240 3280,990"], [24, "1650,880 2600,900 3280,990"], [62, "3550,1430 4100,1420 4620,1370"], [30, "3800,960 3940,1400"], [30, "4060,930 4180,1400"], [60, "230,620 450,720 700,790"], [30, "3150,560 3280,760 3600,880"], [30, "60,250 450,210"]]],
    /* DB12 */ "Coupé": [940, 3745, 360, [[70, "90,280 60,520 280,700 1000,870 1850,910 2500,1250 3000,1300 3600,1180 4200,950 4640,940 4720,700 4620,330"], [38, "2120,930 2650,1220 3150,1220 3900,940"], [24, "2100,920 3000,940 3900,940"], [30, "200,520 900,640 1500,620"], [28, "1900,880 1850,560 2150,330"], [28, "2300,640 3300,760 4650,800"], [55, "150,620 350,720 620,780"]]],
    /* cabriolet GT */ "Cabriolet": [920, 3590, 350, [[70, "90,280 60,520 300,720 1000,860 1900,900! 3000,900 3400,1020 3900,940 4450,900 4580,700 4480,330"], [52, "1820,900! 2450,1270! 2620,1250"], [34, "2900,900 3000,1150 3200,1100"], [30, "3350,1020 3450,1140 3650,1000"], [28, "400,620 2000,760 4450,740"], [28, "1950,860 1900,520 2150,330"], [55, "150,630 350,730 620,790"]]],
    /* Classe S */ "Berline": [880, 3986, 370, [[70, "80,320 40,700 200,900 900,990 1550,1050 2350,1450 3100,1500 3700,1420 4300,1100 4950,1060 5150,950 5180,500 5080,320"], [38, "1800,1070 2450,1410 3200,1440 4000,1080"], [24, "1800,1060 2900,1070 4000,1080"], [32, "2980,1440 2960,1080"], [28, "200,780 1800,900 3500,920 5000,900"], [55, "90,780 300,850 520,880"], [55, "4880,940 5140,920"]]],
    /* RS6 Avant */ "Break": [970, 3900, 385, [[70, "90,300 40,560 150,880 600,940 1500,1030 2300,1430 3100,1480 4200,1420 4850,1360! 4750,1260 4980,900 4990,500 4880,320"], [38, "1760,1050 2350,1370! 3400,1400 4200,1360 4500,1140!"], [24, "1760,1040 3200,1040 4500,1140"], [30, "2860,1390 2850,1040"], [30, "3650,1390 3660,1040"], [30, "450,720 950,860 1500,780"], [30, "3400,770 3900,880 4450,780"], [55, "100,700 350,810 620,860"]]],
    /* Mini */ "Citadine": [750, 3245, 320, [[72, "90,330 40,650 200,880 700,990 1200,1010! 1600,1390 2100,1440 3300,1420 3620,1320 3820,900 3860,500 3780,320"], [40, "1430,1050! 1750,1340! 2600,1340 3450,1310! 3580,1040!"], [26, "1400,1040 2500,1040 3580,1040"], [32, "2550,1330 2550,1050"], [28, "300,700 1400,760 2900,760 3700,720"], [45, "200,640 250,810 420,780 440,620 300,540"], [60, "3790,940 3830,660"]]],
    /* F8 */ "Supercar": [1100, 3700, 355, [[70, "40,220 60,330 500,540 1100,720 1550,760 2150,1140 2700,1190 3400,1020 3900,940 4520,920 4560,650 4420,300"], [40, "1750,790 2300,1110 2800,1100 3150,940"], [24, "1750,780 2500,800 3150,940"], [52, "3450,840 2950,780 2700,500 3050,430 3500,540"], [52, "250,420 650,580 1000,640"], [30, "40,200 500,170"], [28, "1700,700 1620,420 2000,320 2600,330"]]],
    /* Chiron */ "Hypercar": [1000, 3710, 360, [[72, "50,240 30,450 200,660 700,780 1400,830 2000,1140 2600,1220 3300,1120 4000,960 4540,880 4550,600 4420,240"], [95, "2450,1190 3150,1120 3430,800 3220,450 2600,330"], [40, "2600,330 2000,300 1500,330"], [40, "1650,850 2100,1100 2550,1120 2900,960"], [24, "1650,850 2300,830 2900,960"], [55, "250,560 550,690 900,750"], [48, "3900,790 4520,720"]]],
    /* Skyline R34 */ "JDM": [930, 3595, 345, [[70, "70,300 40,520 80,720! 400,820 1500,920! 2200,1320 2700,1360 3150,1280 3700,1010! 4520,1000! 4590,700 4480,310"], [38, "1750,950! 2250,1260 3000,1250 3480,990!"], [24, "1750,940 2600,950 3480,990"], [32, "2800,1240 2800,950"], [62, "3820,1310 4200,1330 4640,1290"], [30, "3920,1010 4010,1290"], [30, "4400,1010 4480,1270"], [28, "200,760 2000,840 4500,800"], [55, "70,660 300,730 560,780"]]],
    /* pick-up pleine taille */ "Pick-up": [950, 4640, 420, [[75, "90,560 50,1250! 250,1360! 1550,1440! 2150,1920! 2900,1975 3750,1950! 3850,1400! 5850,1400! 5900,700 5780,500"], [42, "1800,1470! 2300,1850 3600,1850! 3660,1460!"], [34, "2960,1840 2950,1470"], [30, "3900,1270 4900,1280 5850,1270"], [28, "400,1150 1600,1200 3800,1180"], [60, "70,1180 420,1160"], [55, "5830,1220 5850,850"]]],
    /* fourgon de luxe */ "Monospace": [900, 4020, 360, [[72, "90,340 60,900 350,1090 1100,1240! 2100,1860 2800,1950 4200,1930 4850,1830 4990,1100 4970,340"], [40, "1500,1270! 2250,1800! 3600,1810 4700,1780 4860,1270!"], [26, "1500,1260 3000,1260 4860,1270"], [32, "2550,1790 2550,1280"], [32, "3650,1790 3650,1280"], [28, "300,900 2000,1100 4900,1080"], [55, "80,880 350,990 640,1040"]]]
  };
  const s = .047, f = (n) => +n.toFixed(1);
  /* Courbe lissée passant par les points, épaissie au centre et affinée aux deux bouts. */
  const trait = (w, pts) => {
    const q = pts.split(" ").map((c) => { const vif = c.endsWith("!"), [x, y] = c.replace("!", "").split(",").map(Number); return { x: 5 + x * s, y: 100 - y * s, vif }; });
    const tan = (i) => (q[i].vif ? null : [(q[Math.min(i + 1, q.length - 1)].x - q[Math.max(i - 1, 0)].x) / 2, (q[Math.min(i + 1, q.length - 1)].y - q[Math.max(i - 1, 0)].y) / 2]);
    const l = [];
    for (let i = 0; i < q.length - 1; i++) {
      const A = q[i], B = q[i + 1], m = tan(i) || [(B.x - A.x) / 2, (B.y - A.y) / 2], n = tan(i + 1) || [(B.x - A.x) / 2, (B.y - A.y) / 2];
      for (let k = i ? 1 : 0; k <= 10; k++) {
        const t = k / 10, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
        l.push([h[0] * A.x + h[1] * m[0] + h[2] * B.x + h[3] * n[0], h[0] * A.y + h[1] * m[1] + h[2] * B.y + h[3] * n[1]]);
      }
    }
    const long = [0];
    for (let i = 1; i < l.length; i++) long.push(long[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
    const total = long[long.length - 1] || 1, g = [], d = [];
    l.forEach((p, i) => {
      const a = l[Math.max(i - 1, 0)], b = l[Math.min(i + 1, l.length - 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const e = w * s / 2 * (.12 + .88 * Math.pow(Math.max(0, Math.sin(Math.PI * long[i] / total)), .55)), nx = -(b[1] - a[1]) / n * e, ny = (b[0] - a[0]) / n * e;
      g.push(f(p[0] + nx) + " " + f(p[1] + ny)); d.push(f(p[0] - nx) + " " + f(p[1] - ny));
    });
    return "M" + g.join("L") + "L" + d.reverse().join("L") + "Z";
  };
  /* Passage de roue ouvert et amorce de jante : la roue est suggérée, pas dessinée en entier. */
  const arc = (x, y, R, de, a) => Array.from({ length: 9 }, (_, k) => { const t = (de + (a - de) * k / 8) * Math.PI / 180; return Math.round(x + R * Math.cos(t)) + "," + Math.round(y + R * Math.sin(t)); }).join(" ");
  return Object.fromEntries(Object.entries(P).map(([k, [a, b, r, t]]) => {
    const roues = [a, b].flatMap((x) => [[85, arc(x, r, r + 80, 188, -8)], [34, arc(x, r, r * .66, 150, 30)], [30, arc(x, r, r * .66, 330, 215)]]);
    const bas = [[52, `${a + r + 90},230 ${(a + b) / 2},200 ${b - r - 90},230`], [36, `80,300 ${a - r - 90},220`]];
    return [k, `<svg class="profil" viewBox="0 0 290 104" aria-hidden="true" fill="currentColor"><path d="${[...t, ...roues, ...bas].map(([w, p]) => trait(w, p)).join("")}"/></svg>`];
  }));
})();
