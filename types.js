/* SpotGarage - types de carrosserie, déduits du nom du modèle, et silhouettes de profil. */
const TYPES = ["Citadine", "Sportive", "Coupé", "Cabriolet", "Berline", "Break", "SUV", "4x4", "Pick-up", "Monospace", "Supercar", "Hypercar", "JDM"];
function typeDe(mq, mod, c = {}) {
  const n = String(mod), ch = +c.puissance || 0, prix = +c.prixCourant || 0, an = +c.annee || 0, est = (r) => r.test(n);
  if (est(/F-?150|Raptor|Ranger\b|Hilux|Amarok|Cybertruck|Silverado|Navara|L200|Gladiator|Syclone|Pick.?up/i) || mq === "RAM") return "Pick-up";
  if (est(/Defender|Wrangler|Classe G|^G ?(55|63|65|500|350|Wagon)|Land Cruiser|Patrol|Jimny|Bronco|Grenadier|Niva|Samurai|Pajero|^CJ|^H[123]\b|Series I/i) || mq === "Hummer" || (/^(Mercedes|Brabus|Mansory)/.test(mq) && est(/\bG ?(55|63|65|800|900)\b|Widestar/))) return "4x4";
  if (est(/Cayenne|Macan|Urus|Purosangue|Bentayga|Cullinan|DBX|Levante|Grecale|Stelvio|Tonale|GL[ABCES]\b|GL[ABCES] |Range Rover|Evoque|Velar|Discovery|[EF]-Pace|Tucson|Santa Fe|Qashqai|Juke|^[2-5]008|Captur|Kadjar|Austral|Arkana|Duster|Tiguan|Touareg|T-Roc|T-Cross|RAV4|CR-V|HR-V|CX-\d|Sportage|Sorento|Kuga|Model [XY]|XC\d0|Ateca|Karoq|Kodiaq|Formentor|Aircross|Yaris Cross|Countryman|\bSUV\b/i) || (mq === "BMW" && est(/^X[1-7M]/)) || (mq === "Audi" && est(/^(RS ?|S)?Q\d/)) || (mq === "Lexus" && est(/^(UX|NX|RX|LX|GX)\b/))) return "SUV";
  if (est(/Scenic|Scénic|Espace|Zafira|Touran|Sharan|Picasso|Multipla|Classe V|Alphard|Transporter|Combi|Type 2|Berlingo|Kangoo/i)) return "Monospace";
  if (((prix >= 9e5 || ch >= 900) && an >= 1990) || est(/Chiron|Veyron|LaFerrari|^P1\b|^918/)) return "Hypercar";
  if (mq === "Porsche" && est(/\bGT[234]\b/) && !est(/Spyder/)) return "Supercar";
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
/* Silhouette du type d'un spot ou d'un modèle, à la place des initiales quand la photo manque. */
const silhouetteDe = (i) => SILHOUETTES[typeDe(i.marque, i.modele, findCar(i.marque, i.modele) || i.db || {})] || "";
/* Profils découpés dans la planche validée (un modèle emblématique par type). */
const SILHOUETTES = Object.fromEntries(TYPES.map((t) => [t, `<img class="profil" alt="" width="600" height="195" src="types/${t.toLowerCase().replace("é", "e").replace("-", "")}.png?v=59">`]));
