# Lot A — Sauvegarde et retour arrière (paiements et abonnements)

Date : 15 novembre 2026. Rien n'est publié ; la mise en ligne attend l'accord écrit d'Olivier BEGRO.

## État avant le lot (mesuré)
- 4 entreprises, 1 paiement en attente, 0 paiement confirmé, 53 dossiers, 87 documents.
- 1 200 tests réussis.

## Ce que le lot change
1. Base de données (ajouts seulement) :
   - 0083 : colonne `payments.paid_at` (date de confirmation), tables `feature_switches` et `feature_switch_events` (journal non modifiable).
   - 0084 : fonction `finalize_sankofa_payment` = version 0072 (commissions partenaires) + écriture de `paid_at`.
2. Code : reconnaissance des références JoonaPay par tentative, périodes d'abonnement enchaînées, écran « Mon abonnement », état « inconnu » en cas de coupure, prix lus à un seul endroit, interrupteurs dans le back-office (onglet des services).

## Sauvegarde avant publication
- Exporter les tables `payments`, `businesses`, `memberships`, `partner_commissions`, `referrals` (CSV depuis la vue Base de données du back-end) et noter le nombre de lignes de chacune.
- La restauration d'une sauvegarde hébergée n'a pas pu être essayée avec les outils disponibles : à vérifier avant toute publication.

## Retour arrière, du plus léger au plus complet
1. **Couper le cumul des jours** : back-office → services → « Interrupteurs des nouveautés » → « Renouvellement anticipé sans perte de jours » → Couper (raison obligatoire). Effet sous 30 secondes, aucune donnée touchée.
2. **Revenir au code précédent** : restaurer la version précédente du projet dans l'historique. Les ajouts en base restent sans effet : l'ancien code ignore `paid_at` et les interrupteurs.
3. **Fonction de confirmation** : recréer `finalize_sankofa_payment` depuis `drizzle/migrations/0072_partner_clientele_commissions.sql` (l'ancienne version n'écrit simplement pas `paid_at`).
- Jamais : supprimer la colonne `paid_at` ou les tables du journal (perte de preuves).

## Contrôles après publication
- Un premier paiement réel de test (petit montant, compte d'Olivier) : statut « Payé », date de confirmation remplie, droits ouverts pour la bonne entreprise uniquement.
- Le webhook JoonaPay nécessite encore le secret `JOONAPAY_WEBHOOK_SECRET` et des clés JoonaPay valides (dernier essai : refus 401).
