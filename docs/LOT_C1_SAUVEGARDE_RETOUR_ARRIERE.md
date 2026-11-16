# Lot C1 — Modifications d'entreprise : sauvegarde et retour arrière

## Ce qui est ajouté (rien d'existant n'est effacé)
- Migration 0087 : tables `corporate_change_requests` et `corporate_events`, fonctions `prepare_corporate_change_payment` et `apply_corporate_change`, nouvelle version de `prepare_sankofa_payment` (ajout du produit `MODIFICATION` à 20 000 FCFA ; les trois prix existants sont identiques).
- Interrupteur `corporate_changes`, coupé par défaut : les dirigeants ne voient rien ; seuls les administrateurs voient l'écran, et l'envoi est refusé par le serveur.
- Écran « Modifier mon entreprise » (Mes dossiers) et onglet « Modifications » (back-office › Au quotidien).

## Retour arrière sans perte
1. Couper l'interrupteur « Modifications d'entreprise en ligne » (back-office › Réglages › Connexions & API) : plus aucune nouvelle demande ni nouveau paiement.
2. Les demandes et l'historique restent en base (jamais effacés, protégés par la base).
3. Si besoin, remettre l'ancienne `prepare_sankofa_payment` (migration 0036) par une nouvelle migration : les paiements `MODIFICATION` déjà enregistrés restent lisibles.

## Essais faits (16 nov. 2026, dans des transactions annulées, rien gardé)
Refusés par la base : saut d'étape, effacement, changement du prix, doublon ouvert, frais du tribunal changés après coup, dépôt sans référence, paiement avant devis, annulation après paiement, fiche sans paiement confirmé, preuve = décision signée, auto-vérification par le demandeur, modification de l'historique ou d'une demande close.
Accepté : devis → paiement 20 000 FCFA (un second clic réutilise le même paiement) → décision → dépôt → preuve vérifiée → fiche (ville) et historique mis à jour.

## 2e type : changement de gérant (16 nov. 2026)
- Aucun changement de base : le type `GERANT` existait déjà dans la table ; seules les règles (corporateChange.ts), le serveur et les écrans sont étendus.
- Le gérant n'est pas une colonne de la fiche : il est inscrit dans l'historique (`manager` ou `co_manager`), la ville n'est pas touchée.
- Retour arrière : retirer `GERANT` de `OPEN_TYPES` ; les demandes déjà faites restent lisibles et suivies jusqu'au bout.
- Essai annulé (rien gardé) : demande → devis → paiement 20 000 FCFA → décision → dépôt → refus sans paiement confirmé, refus d'auto-vérification → fiche (historique « Koffi Yao → Awa TRAORÉ », ville inchangée) ; historique impossible à modifier.

## 3e type : augmentation de capital + actes automatiques (16 nov. 2026)
- Migration 0088 : colonnes `acts_document_ids`, `acts_basis`, `acts_generated_at`, `acts_claimed_at` (ajouts seulement) et nouvelle version du garde-fou : actes seulement après paiement PAYÉ, du même coffre, figés ensuite ; un projet ne peut pas servir de décision signée ni de preuve.
- Actes (corporateActs.ts, version `SANKOFA-ACTES-MODIF-OHADA-2026-11 v1`) : procès-verbal ou décision de l'associé unique, statuts mis à jour, bulletins et liste des souscripteurs (argent), description des apports (biens), acceptation du gérant, lettre de démission. Articles AUSCGIE relus sur le texte : 1, 27, 311, 311-1, 323 à 328, 357 à 365.
- Interrupteur `corporate_changes` ouvert le 16 nov. 2026 sur accord écrit d'Olivier (note dans l'historique des interrupteurs).
- Retour arrière : couper l'interrupteur ; retirer `CAPITAL` de `OPEN_TYPES` ; remettre le garde-fou de 0087 par une nouvelle migration (les colonnes restent, rien n'est effacé).
- Essai annulé (rien gardé) : actes sans paiement refusés, actes d'une autre entreprise refusés, statut « Actes en projet » sans actes refusé, actes changés après coup refusés, projet joint comme décision signée refusé ; après paiement PAYÉ, actes acceptés puis décision signée acceptée.
