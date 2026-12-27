/* Préparateurs et petits constructeurs : ce qui permet de les reconnaître sur une photo.
   [nom, voitures de base, signes visibles, constructeur à part entière] */
const SIGNES_PREPA = [
  ["Brabus", "Mercedes, smart, Porsche, Rolls-Royce, Bentley", "B à double barre au centre de la calandre et des jantes, inscription BRABUS, jantes Monoblock, carbone apparent, échappements siglés"],
  ["Mansory", "toutes marques de luxe", "carbone forgé marbré très visible, logo M, capot et kit larges ajourés, noms Venatus, Venom, Gronos"],
  ["Manhart", "BMW, Mercedes-AMG, Audi RS, Porsche", "filets dorés ou de couleur sur fond noir, inscription MANHART, noms MH"],
  ["ABT Sportsline", "Audi, VW, Cupra", "logo ABT à la place ou à côté des anneaux, noms RS6-R, RSQ8-R"],
  ["Novitec", "Ferrari, Lamborghini, McLaren, Maserati, Rolls-Royce", "inscription NOVITEC, ailes élargies N-Largo, jantes Vossen siglées"],
  ["G-Power", "BMW, Mercedes-AMG", "inscription G-POWER, capot à prises d'air, noms G5M, G8M"],
  ["AC Schnitzer", "BMW, Mini", "inscription AC SCHNITZER, jantes à branches AC1 ou AC3"],
  ["Hamann", "BMW et luxe", "écusson Hamann, kit large"],
  ["TechArt", "Porsche", "inscription TECHART, noms GTstreet, jantes Formula"],
  ["Gemballa", "Porsche, Ferrari, McLaren", "inscription GEMBALLA, noms Avalanche, Mirage, Marsien"],
  ["Manthey", "Porsche GT3 et GT2 RS", "sigle MR, disques aérodynamiques sur les roues arrière, grand aileron modifié"],
  ["Liberty Walk", "toutes marques", "extensions d'ailes rivetées à vis apparentes, assise très basse, autocollants LBWK"],
  ["RWB", "Porsche 911 à refroidissement par air", "ailes très larges vissées, grand aileron, bandeau Rauh-Welt sur le pare-brise, chaque voiture a un prénom"],
  ["Shelby", "Ford Mustang", "cobra, bandes longitudinales, inscription SHELBY, GT350, GT500, Super Snake"],
  ["Hennessey", "Ford, Chevrolet, Dodge", "H, noms Venom, Mammoth, VelociRaptor"],
  ["Startech", "Land Rover, Jeep, Tesla, Aston Martin", "inscription STARTECH"],
  ["Lorinser", "Mercedes", "inscription LORINSER, jantes à cinq branches épaisses"],
  ["Carlsson", "Mercedes", "inscription CARLSSON"],
  ["Urban Automotive", "Land Rover Defender, Range Rover, VW", "inscription URBAN, kit large sur Defender"],
  ["Overfinch", "Range Rover", "inscription OVERFINCH sur le capot"],
  ["Alpina", "BMW", "jantes à vingt fines branches, filets décoratifs sur les flancs, inscriptions ALPINA, B3, B5, XB7", true],
  ["RUF", "Porsche", "inscription RUF, logo à l'aigle, jantes à cinq branches, CTR jaune dit Yellowbird", true],
  ["Singer", "Porsche 911 964", "carrosserie carbone à l'allure des années 70, mention Reimagined by Singer, finitions bijou", true],
  ["Gunther Werks", "Porsche 911 993", "ailes très larges en carbone, double bossage sur le toit", true],
  ["Kimera", "base Lancia 037", "silhouette de Lancia 037 en carbone, inscription KIMERA EVO37", true]
];
