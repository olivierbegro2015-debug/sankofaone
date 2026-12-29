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

## Scénarios 2 à 5, 7 à 9 et 11 à 25 — passe du 29 décembre (essais automatiques et lecture du code, sans essai à l’écran)

| N° | Parcours | Résultat | Reste à faire |
|---|---|---|---|
| 2 | Formalisation interrompue puis reprise | Conforme en essai (brouillon à révisions, moteur complet) | Écran |
| 3 | SARLU : pièces, paiement de test, suivi | Partiel : pièces et suivi conformes en essai | Paiement réel non exercé (A-03) |
| 4 | SARL à trois associés | Conforme en essai (répartition et écart de capital) | Écran |
| 5 | Transfert de siège | Conforme en essai (actes OHADA et hors OHADA) | Écran |
| 7 | Vente avec diminution du stock | Corrigé : article et quantité choisis, baisse automatique ; dépassement enregistré avec alerte, annulation sans double restitution | PostgreSQL local et écran testés ; WhatsApp réel après publication |
| 8 | Obligations fiscales et notification | Partiel : calendrier conforme en essai | Envoi réel de notification non testé |
| 9 | Dossier de financement | Conforme en essai | Réponse d’une banque réelle |
| 11 | Connexion instable et synchronisation | Conforme (essais et écran du 29 décembre) | Téléphone réel |
| 12 | Abonnement, renouvellement, expiration | Conforme en essai | Paiement réel (A-03) |
| 13 | Offre Carte Jeunes | Conforme en essai | Carte réelle |
| 14 | Partenaire et ses bénéficiaires | Conforme par lecture : requêtes limitées au partenaire connecté | Partenaire réel (A-04) |
| 15 | Administrateur traite et clôture | Conforme en essai (file, motifs, dépôt, preuve) | Écran |
| 16 | Application en anglais | Conforme en essai | Relecture par un locuteur |
| 17 | Changement de téléphone, récupération | Partiel : mot de passe, clés d’accès présents | Essai réel |
| 18 | Paiement confirmé deux fois | Conforme par lecture : paiement verrouillé, « payé » définitif | Notification réelle |
| 19 | Service externe indisponible | Partiel : réponses WhatsApp gardées et reprises, IA coupée proprement | Coupure simulée de bout en bout |
| 20 | Budget IA atteint | Conforme en essai (quotas ; fonctions essentielles sans IA) | — |
| 21 | Plusieurs entreprises | Conforme par lecture : appartenance vérifiée à chaque demande | Écran |
| 22 | Pièce incomplète puis régularisée | Conforme en essai | Écran |
| 23 | Annulation d’une opération | Conforme en essai (motif, ligne conservée) | — |
| 24 | Export des données et documents | Corrigé : le carnet et les données de gestion manquaient (A-21) | Écran |
| 25 | Fermeture du compte | Corrigé : code secret, calculs, recensement et photo de carte restaient (A-22) | Essai sur un compte d’essai |
