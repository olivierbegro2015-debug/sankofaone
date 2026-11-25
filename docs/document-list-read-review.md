# Coffre documentaire — reprise des lectures

25 novembre 2026.

## Défaut et correction

Les lectures des partages et demandes de signature signalaient une panne à la bannière générale, mais vidaient et masquaient la liste concernée sans possibilité locale de réessayer. Une réponse ancienne pouvait aussi remplacer une lecture plus récente.

Les deux listes distinguent maintenant chargement, panne et absence réelle de données. Le bouton Réessayer relit la même liste, sans écriture. Les réponses et erreurs d’une lecture remplacée sont ignorées. Une liste réellement vide reste masquée après une lecture réussie.

La date d’un signataire marqué signé ne repose plus sur une assertion non nulle : une date absente est affichée « — », jamais fabriquée.

## Vérifications

- 18 tests réussis : six nouveaux cas de panne/récupération et réponse/erreur tardive, plus les tests existants abonnements, partage et signature.
- Aperçu local : compte réel, écran Documents, ordinateur 1280×1800 et petit écran 635×529.
- Pannes maintenues jusqu’au clic sur Réessayer, puis récupération de chaque liste ; captures vérifiées après centrage du panneau.
- Données de partages/signatures simulées uniquement dans les réponses du navigateur ; toutes les écritures métier bloquées pendant l’essai, aucune transmise.
- Aucune erreur JavaScript ; aperçu compilé sans erreur.

## Limites

Les données de ces listes étaient simulées : aucun partage ni signature réelle créé, retiré ou annulé. Aucune modification de la base du site en ligne, aucune publication.