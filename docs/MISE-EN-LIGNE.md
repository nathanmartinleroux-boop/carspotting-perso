# Paddock : mise en ligne de la partie communautaire

État : l'application fonctionne seule sur GitHub Pages. Le serveur est **préparé, pas branché**.

## Ce que tu dois faire
1. Créer un compte Supabase (formule Free, sans carte bancaire), un projet en région Europe.
2. Coller `supabase/schema.sql` dans SQL Editor, puis Run.
3. Authentication > Providers : activer Google.
4. Envoyer l'**URL du projet** et la clé **publique** (`anon` / publishable). Jamais `service_role`.
5. Plus tard, pour l'IA partagée : un compte Cloudflare (Workers, gratuit).

## Ce qui reste à développer ensuite
Connexion, publication d'un spot (vignette floutée, zone d'environ 1 km), fil et classements, clubs, modération, Worker pour l'IA et son quota.

## Limites des offres gratuites (vérifiées en décembre 2026, à revérifier)
- Supabase : 500 Mo de base, 1 Go de fichiers, 5 Go de trafic, 50 000 utilisateurs actifs par mois ; projet en pause après une semaine sans activité. Sans carte, pas de facture.
- GitHub Pages : 100 Go par mois (limite souple) ; pas fait pour un service commercial. Les modèles 3D pèsent lourd : environ 3 000 premières visites par mois.
- OpenFreeMap (carte) : sans clé ni limite annoncée, sans garantie de service.
- Nominatim (lieux) : 1 requête par seconde **pour tous les utilisateurs réunis**. À remplacer si l'appli grandit.
- Gemini : les conditions imposent les services **payants** pour les utilisateurs de l'Espace économique européen, et interdisent les applis susceptibles d'être utilisées par des moins de 18 ans. À régler avant d'ouvrir l'IA à d'autres (https://ai.google.dev/gemini-api/terms).

## Avant toute ouverture au public
- Licences 3D : Bentley et R8 sans auteur ni licence connus (à retrouver ou retirer). Countach, F1, Alfa, Diablo, W14 sont « NC » : interdits dès qu'il y a un paiement.
- Mentions légales, politique de confidentialité, conditions d'utilisation, contact pour les signalements.
- Âge : moins de 15 ans, accord parental nécessaire en France pour les données. Au plus simple : 15 ans et plus.
- Plaques et visages floutés avant publication.
- Paiement : rien n'est installé. La colonne `formule` est prête ; il faudra un prestataire et un statut légal.
