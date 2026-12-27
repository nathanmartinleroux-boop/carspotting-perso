# Ajouter une voiture à la page d'accueil

1. Préparer le modèle (GLB) :
   `node tools/prep.mjs source.glb tmp.glb`
   `npx @gltf-transform/cli optimize tmp.glb models3d/NOM.glb --compress meshopt --texture-compress webp --texture-size 2048 --simplify false --palette false`
2. Dans `tools/scene.src.js`, ajouter une ligne à `VOITURES` : `{ f: "NOM", avant: 1, nom: "Marque Modèle" }` (`avant: -1` si l'avant pointe à l'opposé).
3. Facultatif : `PEINTURE.NOM`, `FEUX.NOM`, `PLANS.NOM`. Sans eux, les réglages par défaut et les plans de la Countach s'appliquent : vérifier alors les cadrages et les feux.
4. Ajouter l'auteur et la licence dans `models3d/CREDITS.md` et dans les crédits des réglages (`index.html`).
5. Reconstruire : `npx esbuild tools/scene.src.js --bundle --minify --format=iife --legal-comments=inline --outfile=voiture3d.js`
   (paquets : three@0.188, esbuild), puis augmenter le numéro de version.

Seules la voiture affichée et la suivante restent en mémoire.

## Ombres de cavité
Après préparation d’un modèle : `node tools/ombrage.mjs models3d/x.glb sortie.glb` (occlusion par sommet, une seule fois par modèle ; `RAYONS=16` si le modèle est très lourd).
