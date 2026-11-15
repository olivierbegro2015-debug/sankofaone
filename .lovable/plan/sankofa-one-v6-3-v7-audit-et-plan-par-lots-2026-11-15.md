# Sankofa One V6.3 → V7 : audit et plan par lots

Ton cahier demande un audit puis ton accord avant chaque lot. Ce plan couvre l'audit (LOT 0) et propose de commencer par les correctifs prioritaires (LOT 1). Les innovations F01 à F12 viendront ensuite, une par une, chacune avec ton accord. Rien ne sera publié sans ta validation.

## LOT 0 : ce qui existe déjà (audit du 15 novembre)

| Point du cahier | Ce qui existe | Ce qui manque |
|---|---|---|
| C-01 Prise en charge du paiement par un partenaire | Elle est déjà vérifiée **pour l'entreprise concernée**, via un lot payé par le partenaire. Un partenaire validé ne rend pas tout le compte gratuit. | Un test multi-entreprises qui le prouve ; lier aussi la prise en charge à la convention du partenaire. |
| C-03 Cloisonnement des accès | Des tests sur le guichet, les pays et les partenaires, mais sur une base simulée. | Des tests sur la vraie base : agence contre agence, pays contre pays, partenaire contre partenaire, agent retiré. |
| C-04 Documents ↔ dossier ↔ version | Liens permanents, versions numérotées, empreinte des données d'entrée. | Un test de bout en bout : régénération, remplacement, export. |
| C-05 Recensement sans paiement | Le recensement au guichet ne demande déjà aucun paiement. | Mettre à jour un ancien test qui dit le contraire. |
| C-06 Pagination au guichet | Recensement déjà paginé, avec recherche côté serveur. | Paginer les listes encore plafonnées : agents, historique, anciens dossiers. |
| C-07 Échecs WhatsApp, JoonaPay, e-mails | Reprises prévues pour chacun, séparément. | Une vue unique des échecs dans le back-office. |
| F02 Import de masse | Import Excel/CSV au guichet (10 000 lignes, erreurs par ligne). | Le même import pour les lots des partenaires (limités à 50 lignes collées). |
| F03 Passeport | Partage limité dans le temps et révocable, nombre de consultations. | Un journal détaillé de chaque consultation. |
| F06 Paiements | Confirmation unique même si JoonaPay répond deux fois. | Une clé unique par demande de paiement pour éviter deux paiements lancés. |
| Interrupteurs de fonctions | Interrupteurs fixes côté serveur. | Interrupteurs par pays, institution ou groupe test. |

Les autres innovations (Zero, Autopilot, FNE, Coach 365, Boussole, Operations, Trajectoire, Trust, Recovery) s'appuient sur des parties déjà en place : Djeli, dossier express, simulateur, échéances, factures FNE préparatoires, suivi après création, dossier de financement, journal des documents.

## LOT 1 proposé : correctifs prioritaires (P0)

1. **C-01** : une seule règle serveur « cette entreprise est-elle prise en charge ? », qui vérifie l'entreprise **et** la convention signée du partenaire. Plus un test : une deuxième entreprise du même compte reste payante.
2. **C-03** : une suite de tests d'accès sur la vraie base, avec des comptes fictifs créés puis effacés dans une transaction annulée. Rien ne reste en base.
3. **C-04** : un test de traçabilité des documents de bout en bout.
4. **F06 / C-01** : une clé unique pour chaque demande de paiement, pour qu'un double clic ne lance pas deux paiements.
5. **C-05 / C-06** : corriger l'ancien test et paginer les listes du guichet encore plafonnées.

Aucune donnée existante n'est effacée. Les changements en base ne font qu'ajouter, et on peut revenir en arrière en retirant ce qui a été ajouté.

## Ce que je ne ferai pas sans accord séparé
- Publier en production.
- Activer FNE (attente de l'accord DGI), PI-SPI ou une connexion à une administration.
- Activer une voix native sans droits vérifiés.
- Toucher aux logos SANKOFA et LEGALIS AFRICA.

## Détails techniques
- C-01 : regrouper la vérification de `payments.functions.ts` (lot `billing = PARTNER`, `status = LINKED`, `business_id`) dans un prédicat serveur partagé, et exiger `partner_agreements` contresignée pour le partenaire du lot.
- C-03 : script de tests RLS par blocs `DO … RAISE EXCEPTION` (tout est annulé) avec `set local role authenticated` et `request.jwt.claims` pour chaque profil.
- F06 : colonne additive `client_request_id` (unique, nullable) sur `payments`, réutilisée si la même demande revient.
- C-06 : `.range()` + total exact sur les listes d'agents, d'événements et d'anciens dossiers du guichet.
