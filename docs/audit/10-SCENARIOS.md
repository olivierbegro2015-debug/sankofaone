# Scénarios de l'audit (XXIV) — commencé le 29 décembre 2026

Vérifications faites avec des données fictives et des essais automatiques : aucun paiement, envoi ou dépôt réel.

## Scénario 1 — commerçante : vente, dépense, situation

- Prérequis : compte, entreprise.
- Étapes : noter une vente, une dépense, consulter la caisse (site ou WhatsApp « CARNET »).
- Attendu : la commerçante suit son argent dès son inscription.
- Obtenu : possible seulement après immatriculation enregistrée **et** abonnement TPE ou PME (décision antérieure : carnet réservé aux abonnés). Pour une abonnée, les opérations et la caisse sont correctes.
- Anomalie : écart entre le scénario et la décision commerciale (A-17).
- Correction : aucune sans décision d'Olivier.
- Preuve : essais `carnet*.test.ts`, `whatsapp-webhook.test.ts` (conversation carnet).

## Scénario 6 — PME : devis, facture, paiement partiel puis solde

- Prérequis : entreprise immatriculée, abonnement.
- Étapes : devis, transformation en facture, validation, écriture au carnet avec un acompte, règlement du reste.
- Attendu : après le solde, la facture n'est plus à encaisser ni à relancer.
- Obtenu avant correction : la facture restait « à encaisser », puis « à relancer », même soldée (A-16).
- Correction : le reste dû lu dans le carnet accompagne la facture ; acompte = seul le reste est compté.
- Nouveau résultat : conforme.
- Preuve : `sales-chain.test.ts` (acompte, solde, annulation), `whatsapp-webhook.test.ts` (devis → facture → validation).
- Reste à faire : vérification à l'écran après publication ; règlement d'un client qui a plusieurs ventes (le carnet solde d'abord la plus ancienne).

## Scénario 10 — commencer sur WhatsApp, poursuivre sur le site

- Prérequis : numéro relié au compte.
- Étapes : préparer un devis ou une facture sur WhatsApp, répondre COMPTE, confirmer dans le compte.
- Attendu : le document apparaît sur le site, une seule fois.
- Obtenu : conforme en essai.
- Preuve : `whatsapp-native-engine.test.ts`, `whatsapp-webhook.test.ts`.
- Reste à faire : essai avec un vrai message après publication.

## Scénarios 2 à 5, 7 à 9 et 11 à 25

Pas encore vérifiés dans cet audit.
