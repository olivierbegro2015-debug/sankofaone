# Guichet numérique V6.1 : GUDE-PME et agences PME des autres pays

Le guichet actuel reste en place, avec ses agents, ses dossiers, ses paiements et ses liens de remise. Rien n'est effacé. Les nouveautés s'ajoutent par-dessus, en 3 étapes. Chaque étape est testée avant de passer à la suivante. Tout reste dans l'aperçu jusqu'à ton accord pour publier.

Le même guichet sert dans les autres pays (agences PME). L'administration compétente du pays y prend la place du CEPICI. On n'y affiche jamais de règle ivoirienne.

## Ce qui ne change pas
- Seule l'administration délivre les actes officiels. Un dossier ne devient « immatriculé » qu'avec la preuve officielle, par le contrôle existant (lecture automatique revérifiée, ou équipe).
- L'IA explique et propose. Elle ne donne jamais de statut juridique et ne valide aucun dossier.
- Les agents du guichet restent limités au guichet.

## Étape 1 — L'essentiel pour le pilote (priorité P0)

1. **Organisation et rôles**
   - Arborescence : direction nationale, régions, antennes et guichets, campagnes, agents.
   - 9 rôles : direction nationale, responsable régional, responsable de site, superviseur terrain, agent d'accueil, contrôleur juridique, agent financier, auditeur, entrepreneur.
   - Le responsable actuel devient la direction nationale. Il donne les rôles avec le parcours d'invitation qui existe déjà.
   - Chacun voit seulement son périmètre. Le serveur le vérifie à chaque fois.
   - Un agent retiré perd tout de suite ses accès.
2. **Bouton « + Recenser un entrepreneur »** : 3 écrans courts.
   - Identifier : nom, téléphone facultatif, commune et quartier, langue, canal.
   - Comprendre l'activité : métier, secteur, depuis quand, nombre de personnes, RCCM ou DFE éventuel, besoin principal.
   - Consentement et orientation : information donnée, mandat signé sur papier, accusé avec une référence unique.
   - Aucun RCCM, aucun paiement demandé, et aucune entreprise créée à ce stade.
3. **Orientation automatique (5 situations)**
   - Projet, activité informelle, entreprenant, entreprise déjà immatriculée, activité qui demande un agrément.
   - Le guichet propose les formes possibles avec les démarches, les pièces, les délais et les coûts indicatifs. L'agent choisit.
   - L'orientation suit des règles fixes : le même cas donne toujours la même réponse.
4. **Suivi du dossier en 16 étapes**
   - De « Recensé » à « Accompagnement actif ».
   - Chaque passage est daté et noté dans un journal que personne ne peut modifier.
   - Seul le serveur fait avancer les étapes, d'après les faits enregistrés.
   - On peut reprendre après un refus, une erreur ou une coupure.
5. **Contrôle juridique par un agent du GUDE**
   - Un agent qui a le rôle de contrôleur juridique vérifie le dossier avant les actes à signer.
   - Ce ne peut pas être l'agent qui a préparé le dossier.
   - Trois choses restent bien séparées : le contrôle automatique, le contrôle du GUDE et la décision officielle.
6. **Doublons** : le même téléphone, ou un nom proche dans la même commune, est signalé. Rien n'est jamais fusionné automatiquement.
7. **Recherche dans tous les dossiers autorisés** (plus de limite aux 500 derniers) : filtres, pages et export en tableau selon le rôle.
8. **Attribution et réattribution** des dossiers par les responsables, avec une trace dans le journal.
9. **Frais selon la convention**
   - 4 façons de payer : l'entrepreneur, le GUDE, un financement mixte ou la gratuité.
   - Le GUDE propose sa grille de prix. Toi, tu la valides dans le back-office. Rien ne s'applique sans ta validation.
   - Les frais officiels, les honoraires, les documents et les subventions sont séparés.
   - Un même frais ne peut pas être payé deux fois.
   - Un paiement au guichet s'enregistre seulement avec un reçu, par une personne qui a le droit de le faire.
10. **Tableau de bord national** : recensés, dossiers par étape, taux de transformation, délais, retards, régions, secteurs, campagnes, activité par agent, montants, abandons, doublons. Les chiffres sont calculés avec une seule règle commune et exportés sans données personnelles inutiles.

## Étape 2 — Le travail de terrain (priorité P1)
- **Campagnes de formalisation**
  - Import CSV ou Excel jusqu'à 10 000 lignes, avec correspondance des colonnes et aperçu avant l'ajout.
  - Le guichet signale les lignes invalides et les doublons probables.
  - L'envoi se fait par petits lots, avec un journal, et un import erroné peut être annulé.
- **Mode agent mobile hors connexion**
  - Brouillons chiffrés sur l'appareil.
  - Avant l'envoi, l'agent voit un aperçu, puis vérifie les doublons. Une coupure ne crée jamais deux dossiers.
  - Hors connexion, jamais de paiement, de signature ni de dépôt.
- **Accompagnement sur 12 mois après la création** (J+7, J+30, J+60, J+90, puis par trimestre) : rendez-vous, alertes et attestations. Aucun abonnement sans le choix de l'entrepreneur.
- **Relances** par e-mail, et par WhatsApp une fois WhatsApp Business connecté.
- **Carte et statistiques par territoire.**

## Étape 3 — Optimisation (priorité P2)
- Alerte sur les dossiers qui risquent d'être abandonnés ou en retard, avec des règles fixes et expliquées.

## Comment je vérifie
- **Tests automatiques sur les critères de recette du cahier :**
  - recensement sans RCCM et sans paiement ;
  - un responsable régional limité à sa région ;
  - pas de double paiement ;
  - « immatriculé » seulement avec la preuve officielle ;
  - un agent retiré sans accès ;
  - pas de doublon après une coupure ;
  - des tableaux de bord qui concordent avec les données.
- **Parcours complet essayé dans l'aperçu** avec le mode test agence. Aucune vraie candidature, aucune vraie donnée.

## Détails techniques
- Nouvelles tables additives, toutes en lecture seule depuis le navigateur. Toutes les écritures passent par le moteur.
  - Organisation : `desk_units` (régions, sites, campagnes) et `desk_roles` (rôle + périmètre).
  - Recensement : `desk_census` (recensement + référence) et `desk_dossier_events` (journal qu'on ne peut que compléter).
  - Frais : `desk_tariffs` (proposition du GUDE puis validation par un administrateur global) et `desk_charges` (un seul frais par dossier et par type).
- `desk_dossiers` reçoit, en ajout, le lien vers le recensement, le site, la campagne et le mode de paiement. Les paiements déjà enregistrés restent figés comme aujourd'hui.
- Les règles communes au navigateur et au moteur vont dans `agencyDesk.ts`, découpé en petits modules si besoin. Elles ne contiennent que des calculs :
  - orientation ;
  - étapes ;
  - doublons ;
  - indicateurs ;
  - contrôle des périmètres.
- La règle actuelle « validation des dossiers par l'équipe seulement » est modifiée pour les dossiers du guichet : le contrôleur juridique du GUDE valide, et les contrôles au hasard de Legalis Africa restent. Je mets à jour la note de règles du projet.
