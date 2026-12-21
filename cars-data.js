const APP_VERSION = "1.0";
const CARS_DB_VERSION = "2026.12";

/* Base de données de voitures.
   price_history = prix moyen en € (marché de l'occasion/collection, estimations indicatives).
   anecdotes / history : textes libres de droits rédigés pour l'appli. */
const CARS_DB = [
  {
    marque: "Porsche", modele: "911 GT3 RS (992)", annee: 2022,
    pays: "Allemagne", moteur: "4.0 L flat-6 atmosphérique", puissance: 525,
    catBase: "Sportive", prod: "Production limitée (~1 800/an)",
    priceHistory: {"2019":219000,"2020":225000,"2021":242000,"2022":260000,"2023":275000,"2024":285000,"2025":292000,"2026":298000},
    history: "Successeure de la légendaire 911 GT3 RS 991.2, la 992 GT3 RS pousse la logique aérodynamique à l'extrême : elle est devenue la 911 de route la plus performante jamais produite autour du Nürburgring à sa sortie.",
    anecdotes: ["Son aileron est si efficace qu'il produit plus d'appui que le poids de la voiture elle-même à haute vitesse.","Le flat-6 4.0 de 525 ch provient directement du développement de la 911 GT3 R de course."]
  },
  {
    marque: "Porsche", modele: "911 (993)", annee: 1994,
    pays: "Allemagne", moteur: "3.6 L flat-6", puissance: 272,
    catBase: "Classique", prod: "~68 000 exemplaires (toutes versions)",
    priceHistory: {"2015":60000,"2017":72000,"2019":95000,"2021":130000,"2023":155000,"2024":168000,"2025":175000,"2026":182000},
    history: "Dernière 911 refroidie par air, la 993 est souvent considérée par les puristes comme la plus belle et la dernière « vraie » 911 classique. Elle clôt 30 ans d'évolution du concept d'origine.",
    anecdotes: ["Ferry Porsche disait : « La 993 est assez belle pour que je l'emmène en ville, et assez rapide pour que j'y aille en courant. »","C'est la première 911 à recevoir une transmission intégrale sous le nom de Carrera 4."]
  },
  {
    marque: "Ferrari", modele: "488 GTB", annee: 2015,
    pays: "Italie", moteur: "V8 3.9 L biturbo", puissance: 670,
    catBase: "Sportive", prod: "Production série (berlinette)",
    priceHistory: {"2016":245000,"2018":215000,"2020":195000,"2022":225000,"2024":245000,"2025":252000,"2026":255000},
    history: "Première Ferrari de route dotée d'un V8 biturbo après la F40, la 488 GTB a marqué le retour du turbo chez Maranello pour les berlinettes, remplaçant la 458 Italia atmosphérique.",
    anecdotes: ["Son nom « 488 » correspond à la cylindrée unitaire : 488 cm³ par cylindre.","Elle a été élue « Voiture de sport de l'année 2016 » par plusieurs magazines spécialisés."]
  },
  {
    marque: "Ferrari", modele: "F40", annee: 1987,
    pays: "Italie", moteur: "V8 2.9 L biturbo", puissance: 478,
    catBase: "Rarissime", prod: "1 315 exemplaires",
    priceHistory: {"2010":350000,"2015":700000,"2018":850000,"2020":1000000,"2022":1800000,"2023":2400000,"2024":2800000,"2025":3000000,"2026":3100000},
    history: "Dernière voiture validée par Enzo Ferrari lui-même, la F40 a été créée pour célébrer les 40 ans de la marque. C'est la première voiture de série à dépasser officiellement les 320 km/h.",
    anecdotes: ["Elle n'avait ni moquette, ni poignées de porte : tout était allégé, même la peinture.","Une F40 en état de collection s'est vendue en 2023 pour plus de 2,5 M€ aux enchères."]
  },
  {
    marque: "Lamborghini", modele: "Huracán", annee: 2014,
    pays: "Italie", moteur: "V10 5.2 L atmosphérique", puissance: 610,
    catBase: "Sportive", prod: "Production série (~20 000 ex.)",
    priceHistory: {"2015":205000,"2018":185000,"2020":175000,"2022":200000,"2024":215000,"2025":220000,"2026":224000},
    history: "Remplaçante de la Gallardo, la Huracán a ouvert une nouvelle ère de fiabilité et de modernité chez Lamborghini, avec plus de 20 000 exemplaires produits : c'est le modèle le plus vendu de la marque.",
    anecdotes: ["« Huracán » est le nom d'un taureau de combat espagnol de 1874 réputé pour sa fureur.","Sa version GT3 domine les courses de grands tourismes depuis 2015."]
  },
  {
    marque: "McLaren", modele: "720S", annee: 2017,
    pays: "Royaume-Uni", moteur: "V8 4.0 L biturbo", puissance: 720,
    catBase: "Sportive", prod: "Production série",
    priceHistory: {"2018":290000,"2020":230000,"2022":240000,"2024":255000,"2025":260000,"2026":262000},
    history: "Le Monocage II et sa structure en fibre de carbone font de la 720S l'une des supercars les plus légères et rigides de sa catégorie, directement issue de l'expérience en Formule 1 de Woking.",
    anecdotes: ["En 2018, un magazine a fait décoller la 720S en drag race contre une Porsche 911 Turbo S : le gouffre était impressionnant.","Ses portières papillon s'ouvrent vers le haut pour faciliter l'accès, un signature McLaren."]
  },
  {
    marque: "Bugatti", modele: "Chiron", annee: 2016,
    pays: "France", moteur: "W16 8.0 L quadriturbo", puissance: 1500,
    catBase: "Rarissime", prod: "500 exemplaires (prévu)",
    priceHistory: {"2017":2500000,"2019":2800000,"2021":3200000,"2023":3600000,"2024":3750000,"2025":3850000,"2026":3900000},
    history: "Héritière de la Veyron, la Chiron est la première voiture de série à franchir les 1 500 ch. Sa cousine de course, la Chiron Super Sport 300+, a dépassé les 490 km/h en 2019.",
    anecdotes: ["Elle consomme tellement d'air que son radiateur pourrait pomper une piscine en 20 minutes.","À vitesse maximale, ses pneus Michelin développés sur mesure ne tiennent que 15 minutes avant surchauffe — heureusement, le réservoir se vide plus vite."]
  },
  {
    marque: "Mercedes-Benz", modele: "AMG GT", annee: 2015,
    pays: "Allemagne", moteur: "V8 4.0 L biturbo", puissance: 510,
    catBase: "Sportive", prod: "Production série",
    priceHistory: {"2016":135000,"2019":105000,"2021":98000,"2023":108000,"2025":115000,"2026":117000},
    history: "Première berlinette 100 % développée par AMG, la GT à moteur avant central et transmission arrière a été pensée pour contrer la Porsche 911 sur son propre terrain.",
    anecdotes: ["Son moteur « hot inside V » place les turbos au sommet du V pour compacter l'ensemble.","Elle sert de Safety Car officielle de la Formule 1 depuis 2015."]
  },
  {
    marque: "Toyota", modele: "Supra MK4", annee: 1993,
    pays: "Japon", moteur: "L6 3.0 L biturbo (2JZ-GTE)", puissance: 330,
    catBase: "Classique", prod: "~19 000 exemplaires (version turbo Europe)",
    priceHistory: {"2015":25000,"2018":45000,"2020":65000,"2022":90000,"2024":98000,"2025":100000,"2026":102000},
    history: "La Supra MK4 est devenue une icône mondiale du tuning grâce à son légendaire bloc 2JZ capable d'absorber des préparations de plus de 1 000 ch, et à son rôle dans les films de courses-poursuites cultes.",
    anecdotes: ["Le 2JZ est si solide qu'il serait à l'origine de records au-delà de 2 000 ch en dragster.","Sa cote a été multipliée par 4 en dix ans, portée par la nostalgie des années 90."]
  },
  {
    marque: "Nissan", modele: "Skyline GT-R R34", annee: 1999,
    pays: "Japon", moteur: "L6 2.6 L biturbo (RB26DETT)", puissance: 280,
    catBase: "Rarissime", prod: "~6 400 exemplaires GT-R",
    priceHistory: {"2015":60000,"2018":100000,"2020":150000,"2022":220000,"2024":260000,"2025":275000,"2026":285000},
    history: "« Godzilla » est surnommée ainsi après avoir humilié des voitures bien plus puissantes sur circuit. La R34, dernière des GT-R Skyline, est la plus convoitée des collectionneurs.",
    anecdotes: ["Son écran central affichait la pression de turbo et le couple réparti — unique à l'époque.","Une R34 V-Spec II avec 10 km s'est vendue plus de 500 000 € aux enchères."]
  },
  {
    marque: "Aston Martin", modele: "Vantage", annee: 2018,
    pays: "Royaume-Uni", moteur: "V8 4.0 L biturbo (Mercedes-AMG)", puissance: 510,
    catBase: "Luxe", prod: "Production série",
    priceHistory: {"2019":160000,"2021":130000,"2023":135000,"2025":140000,"2026":142000},
    history: "Nouvelle ère pour Aston Martin : la Vantage 2018 est le premier modèle d'une gamme entière conçue pour sauver financièrement la marque, avec un châssis en aluminium entièrement nouveau.",
    anecdotes: ["James Bond l'a conduit dans plusieurs films récents, en version Vantage et DB Superleggera.","Son V8 provient directement de l'usine Mercedes-AMG de Affalterbach."]
  },
  {
    marque: "Tesla", modele: "Model S Plaid", annee: 2021,
    pays: "États-Unis", moteur: "Tri-moteur électrique", puissance: 1020,
    catBase: "Sportive", prod: "Production série",
    priceHistory: {"2022":140000,"2023":125000,"2024":110000,"2025":105000,"2026":102000},
    history: "Première berline électrique à dépasser les 1 000 ch, la Plaid a battu de nombreux records d'accélération sur circuits connus et réécrit les codes de la performance électrique.",
    anecdotes: ["0-100 km/h en 2,1 s : plus rapide qu'une Bugatti Veyron jusqu'à 100 km/h.","Son écran horizontal 17 pouces est l'un des plus grands jamais intégrés en série."]
  }
];
