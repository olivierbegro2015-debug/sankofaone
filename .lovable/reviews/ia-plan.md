# Cahier IA (CDC-SKO-AI-FINOPS-1.0) — plan proposé, rien n'est modifié

## Ce qui existe déjà
- Plafonds de sécurité journaliers par compte (Djeli 60 messages/jour, lecture de pièces 15, revue de contrat 10, traductions…).
- Contrôle du code de connexion avant tout appel IA, réservation en base avant l'appel.
- L'IA explique seulement : elle ne signe, ne paie, ne dépose et ne valide rien.

## Ce qui manque par rapport au cahier
- Pas de droits par **offre** : découverte (3 questions), dossier payé (25 questions / 5 pièces / 5 min de voix / 5 traductions), TPE (40 / mois), PME (120 / mois).
- Les droits appartiennent au compte, pas à l'**entreprise** ni au **dossier**.
- Pas de remise à zéro à la date d'abonnement payée, pas de règle pour la grâce de 3 jours, l'upgrade ou le downgrade.
- Pas de suivi des coûts (estimé / inconnu / facturé), pas d'alertes 70-85-95-100 %, pas d'onglet « Pilotage IA et coûts ».
- Pas de compteur visible pour le client ni de message clair quand ses droits sont épuisés.

## Lots proposés (un accord écrit par lot)
| Lot | Travail | Comment on vérifie |
|---|---|---|
| 0 | Inventaire de tous les appels IA et sauvegarde (commit de départ) | Aucun changement visible |
| 1 | Moteur de droits par dossier / entreprise, réservation unique par demande, **mode observation** : il compte mais ne bloque personne | Tests : 3 questions non renouvelables, dossier PENDING sans droits, PAID avec droits, deux demandes identiques = un seul débit, réponse en cache = gratuite |
| 2 | Choix du modèle selon la tâche, cache, suivi des coûts | Tests de coût, réponses non dégradées |
| 3 | Back-office « Pilotage IA et coûts » : quotas, budgets, historique daté, retour arrière | Admin pays limité à son pays |
| 4 | Côté client : compteur discret, message quand c'est épuisé (brouillons et pages toujours accessibles) | Même apparence, seulement un petit compteur ajouté |
| 5 | Activation pays par pays par interrupteur, suivi 7 / 30 jours | Retour arrière testé |

## Retour arrière
Chaque lot est un interrupteur coupé par défaut ; le couper rend l'ancien fonctionnement. Aucune donnée supprimée, aucun prix modifié.

## Décisions qui t'appartiennent
- Valider ou changer les quotas du tableau ci-dessus (ce sont des propositions du cahier).
- Désigner les fournisseurs IA / voix autorisés et leurs vrais coûts.
- Choisir la marge minimale par dossier, TPE et PME.
