# Tutoriels et traductions des offres — contrôle en aperçu

## Tutoriels

Deux parcours réalisés dans Chromium : ordinateur 1280 × 1800 et téléphone simulé 507 × 489.

- Départ sur `/pays/ci`, choix réel de refus des cookies, ouverture du menu mobile puis clic sur Tutoriels. Arrivée sur `/tutoriels?country=CI`, pays conservé.
- Téléchargement par le bouton Word : 2 520 285 octets, archive DOCX valide, document XML présent et empreinte identique au fichier servi.
- Aucun téléchargement MP4 avant la première lecture.
- Lecture, pause stable, reprise, recherche à 26, 90 et 172 secondes, retour au début puis lecture intégrale de 179 secondes à vitesse normale et relecture.
- Téléchargement par le bouton vidéo : 18 356 331 octets.
- Rechargement de la page réussi ; aucune erreur JavaScript, aucune erreur du lecteur ni débordement horizontal.

Captures et script temporaires : `/tmp/browser/tutorial-complete/`.

## Offres

Le libellé « Nos offres » et de nombreux textes nouveaux n’avaient pas de traduction disponible à l’ouverture. Un catalogue de traductions EN/PT/ES/AR est désormais chargé par le menu commun et la page des offres, sans attendre une traduction du texte après affichage. Aucun tarif ni droit d’accès changé.

Dix parcours réussis : CI (français), NG (anglais), AO (portugais), GQ (espagnol), EG (arabe), chacun sur ordinateur et téléphone. Clic depuis le menu pays, titre et textes traduits, passage mois/année, rechargement avec langue conservée ; aucune erreur JavaScript ni débordement horizontal. Captures inspectées, dont anglais ordinateur et arabe téléphone. Dix-sept tests existants de langues et redirections réussis ; compilation de l’aperçu réussie.

## Limites

Essais sur l’aperçu seulement ; rien publié. Les dimensions mobiles sont simulées dans Chromium, pas un essai sur iPhone/Android physique. Le Word est vérifié comme fichier DOCX valide, pas ouvert dans Microsoft Word sur chaque appareil. La vidéo et le guide restent en français. Aucun paiement ou message externe envoyé.