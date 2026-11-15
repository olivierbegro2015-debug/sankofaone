# Lot C0 — sûreté des documents et des signatures : retour arrière

Ajouts seulement : aucune table, colonne, ligne ni fichier n'a été supprimé.

## Ce qui a été ajouté en base (migration 0085)
- `signature_signers.expires_at`, `revoked_at`, `claimed_at` (les demandes en attente ont reçu une date d'expiration d'au moins 7 jours).
- `etrib_transmissions.send_claimed_at`.
- Table `signature_review_exceptions` (serveur seulement, lignes non modifiables).
- Fonction `document_storage_self_check()` (lecture seule, serveur seulement).

## Couper sans rien effacer
- Signature après relecture : interrupteur `signature_requires_review` (Réglages › Connexions & API), coupé par défaut.
- Liens de signature : un lien expiré se renouvelle avec « Nouveau lien » ; mettre `expires_at` à NULL rend à un lien son ancien fonctionnement.
- Relecture à deux : revenir à la version précédente de `reviewError`/`approvalStatus` (code) ; les relectures enregistrées restent valables.

## Revenir en arrière dans le code
Restaurer la version précédente du projet depuis l'historique ; les colonnes et la table ajoutées peuvent rester (elles ne sont plus lues).
