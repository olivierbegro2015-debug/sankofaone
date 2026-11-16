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
