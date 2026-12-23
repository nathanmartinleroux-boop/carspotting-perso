/* SpotGarage - types de carrosserie, déduits du nom du modèle, et silhouettes de profil. */
const TYPES = ["Citadine", "Sportive", "Coupé", "Cabriolet", "Berline", "Break", "SUV", "4x4", "Pick-up", "Monospace", "Supercar", "Hypercar", "JDM"];
function typeDe(mq, mod, c = {}) {
  const n = String(mod), ch = +c.puissance || 0, prix = +c.prixCourant || 0, an = +c.annee || 0, est = (r) => r.test(n);
  if (est(/F-?150|Raptor|Ranger\b|Hilux|Amarok|Cybertruck|Silverado|Navara|L200|Gladiator|Syclone|Pick.?up/i) || mq === "RAM") return "Pick-up";
  if (est(/Defender|Wrangler|Classe G|^G ?(55|63|65|500|350|Wagon)|Land Cruiser|Patrol|Jimny|Bronco|Grenadier|Niva|Samurai|Pajero|^CJ|^H[123]\b|Series I/i) || mq === "Hummer" || (mq.startsWith("Mercedes") && est(/\bG ?(55|63|65)\b/))) return "4x4";
  if (est(/Cayenne|Macan|Urus|Purosangue|Bentayga|Cullinan|DBX|Levante|Grecale|Stelvio|Tonale|GL[ABCES]\b|GL[ABCES] |Range Rover|Evoque|Velar|Discovery|[EF]-Pace|Tucson|Santa Fe|Qashqai|Juke|^[2-5]008|Captur|Kadjar|Austral|Arkana|Duster|Tiguan|Touareg|T-Roc|T-Cross|RAV4|CR-V|HR-V|CX-\d|Sportage|Sorento|Kuga|Model [XY]|XC\d0|Ateca|Karoq|Kodiaq|Formentor|Aircross|Yaris Cross|Countryman|\bSUV\b/i) || (mq === "BMW" && est(/^X[1-7M]/)) || (mq === "Audi" && est(/^(RS ?|S)?Q\d/)) || (mq === "Lexus" && est(/^(UX|NX|RX|LX|GX)\b/))) return "SUV";
  if (est(/Scenic|Scénic|Espace|Zafira|Touran|Sharan|Picasso|Multipla|Classe V|Alphard|Transporter|Combi|Type 2|Berlingo|Kangoo/i)) return "Monospace";
  if (((prix >= 9e5 || ch >= 900) && an >= 1990) || est(/Chiron|Veyron|LaFerrari|^P1\b|^918/)) return "Hypercar";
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
/* Profils simplifiés dessinés pour l'application. */
const SILHOUETTES = (() => {
  const P = {
    "Citadine": "M10 20V15Q10 12 15 11L22 5Q23 4 26 4H40Q44 4 46 7L52 13V20",
    "Sportive": "M7 20V15Q8 12 13 11L24 6Q26 5 30 5H42Q45 5 49 9L56 12Q58 13 57 20M46 8L53 7",
    "Coupé": "M3 20V16Q4 14 9 13L18 12Q27 6 36 6Q46 7 52 12L60 14Q61 15 61 20",
    "Cabriolet": "M3 20V16Q4 14 10 13L22 12L28 7M28 12H45Q46 9 49 10V12L60 14Q61 15 61 20",
    "Berline": "M3 20V15Q4 13 9 12L17 11L24 6Q25 5 29 5H39Q42 5 48 11L58 13Q61 14 61 20",
    "Break": "M3 20V15Q4 13 9 12L17 11L24 6Q25 5 29 5H53Q56 5 58 11Q60 13 60 20",
    "SUV": "M4 20V13Q5 11 10 10L17 9L23 3Q24 2 28 2H52Q56 2 58 8Q60 10 60 20",
    "4x4": "M5 20V11H17L19 3H54V11L57 12V20M19 11H54M59 9V15",
    "Pick-up": "M4 20V13L14 11L19 4H35V12H60V20",
    "Monospace": "M4 20V15Q5 13 9 12L24 4Q26 3 30 3H52Q57 3 59 11V20",
    "Supercar": "M2 20L4 17L20 13Q28 6 37 7L48 10L60 11Q62 12 61 20M40 11H50",
    "Hypercar": "M2 20L3 18L19 14Q27 7 35 7Q44 8 52 13L62 13V20M50 13L54 7H63",
    "JDM": "M3 20V15L17 12L25 6H40L49 12H59V20M52 12V8H62M3 17H9"
  };
  const roue = (x) => `<circle cx="${x}" cy="20" r="4.6" fill="#000"/><circle cx="${x}" cy="20" r="1.6"/>`;
  return Object.fromEntries(Object.entries(P).map(([k, d]) => [k, `<svg class="profil" viewBox="0 0 66 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${roue(16)}${roue(48)}</svg>`]));
})();
