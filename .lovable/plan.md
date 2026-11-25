# Simulateur universel 360° — plan par lots

Aucune refonte : on part du simulateur actuel (5 questions, Côte d'Ivoire) et de la boussole. Tarifs, logos, paiements, droits et données restent inchangés. Rien n'est publié avant ta validation.

## Lot 1 — Moteur d'orientation (sans IA)
- Première question : « Quelle est ta situation ? » informel / projet / entreprise immatriculée / je ne sais pas.
- Deuxième : le pays (les 54).
- Trois questions au plus ensuite, selon le profil, avec toujours « Je ne sais pas ».
- Règles fixes : une entreprise immatriculée n'est jamais envoyée vers la création ; « je ne sais pas » ne veut jamais dire « pas immatriculé » ; e-Entreprenant seulement en Côte d'Ivoire ; OHADA, CEPICI, RCCM et FCFA seulement là où ils s'appliquent ; un cas non vérifié part en relecture par l'équipe.
- Aucune identité, téléphone, pièce ou paiement demandé avant le résultat.

## Lot 2 — Écran de résultat
Situation déclarée, solution conseillée, raisons, actions, pièces et frais connus du pays, et un bouton vers un module qui existe vraiment (Créer, Gérer, Sécuriser, Développer, e-Entreprenant, Djeli). Aucun bouton mort. Les modules restent accessibles sans passer par le simulateur.

## Lot 3 — Djeli et langues
Aide écrite facultative à chaque question, dans les langues déjà prises en charge. La voix reste soumise aux mêmes règles qu'aujourd'hui. Le simulateur marche sans crédit IA.

## Lot 4 — Recette
Tests de chaque profil, des cas incertains, OHADA et hors OHADA, retour arrière, brouillon, pas de crédit IA ; vérification des traductions et du mobile ; rapport des fichiers modifiés et des résultats.

## Technique
- Nouveau module pur `src/one/orientation.ts` (versionné), réutilisant `simulator.ts`, `nationalFees.ts`, `countryGuide.ts`, `countryForms.ts`.
- Même moteur réutilisable par web, PWA, applis et guichets ; WhatsApp seulement quand il sera branché.
