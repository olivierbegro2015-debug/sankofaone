# Faire dans chaque pays ce que Sankofa One fait en Côte d'Ivoire

Règle : même parcours qu'en Côte d'Ivoire partout. Pays OHADA = Actes uniformes OHADA + textes nationaux du pays. Pays hors OHADA = uniquement la loi, l'organisme, les formulaires et la monnaie du pays. Jamais de texte ivoirien transposé, jamais de chiffre, formulaire ou délai inventé : une information sans source officielle reste marquée « à confirmer » au lieu d'être bloquante.

## Ce qui existe déjà
- 54 pays avec organisme identifié ; 17 OHADA et 37 hors OHADA ont des actes de création préparés automatiquement.
- Seule la Côte d'Ivoire est en « Exécution » ; 48 pays en « Accompagnement » ; 5 en « Information » (Soudan, Libye, Algérie, Botswana, Érythrée).

## Lot 1 — Même parcours de création partout
- Tous les pays avec liste officielle passent au même niveau que la Côte d'Ivoire : préparation, contrôle des pièces, dépôt physique ou numérique par l'équipe, coffre.
- Délais 1 h / 12 h / 24–72 h et règle « seule la CNI ou le passeport est obligatoire » affichés dans tous ces pays (indicatif si un tiers délivre une pièce).
- Pack de création visible dans le suivi et le back-office pour tous les pays (aujourd'hui caché hors CI), avec les actes du pays.
- Les 5 pays sans liste officielle : recherche des sources nationales ; ils montent dès qu'une source officielle est trouvée.

## Lot 2 — Contrats et modifications d'entreprise
- Modèles de contrats : versions OHADA pour les 16 autres pays OHADA (modèles déjà adaptés), versions de droit national hors OHADA seulement là où la loi est sourcée.
- Modifications d'entreprise (gérant, siège, capital, cession) ouvertes aux pays OHADA, puis hors OHADA pays par pays.
- Modèles à faire valider par un juriste Legalis Africa avant le premier vrai client (règle existante).

## Lot 3 — Frais, simulateur et Djeli
- Simulateur : frais officiels sourcés du pays au lieu de « à confirmer » quand la source existe.
- Djeli : mêmes réponses guidées qu'en CI, avec l'organisme, les pièces et les frais du pays.

## Lot 4 — Gérer : fiscalité, factures, états financiers
- Calendrier fiscal et liens des portails des impôts de chaque pays.
- États financiers : SYSCOHADA pour les pays OHADA (après réception des modèles fiscaux du pays), normes nationales hors OHADA plus tard.
- Factures normalisées type FNE : seulement si le pays a un dispositif officiel et un accord.

## Ce qui reste propre à la Côte d'Ivoire tant qu'aucun accord n'existe ailleurs
Formulaires officiels CEPICI, dépôt CEPICI et e-TribCom, FNE, plan de localisation CIE/SODECI, Carte Jeunes, GUDE-PME. Équivalents ajoutés pays par pays quand l'organisme et ses formulaires sont disponibles.

## Méthode
Un lot à la fois ; je passe au suivant seulement après ton accord. Tests à chaque lot, rien publié sans ta validation, aucune donnée existante réécrite.

## Détails techniques
- `serviceLevel.ts` / `countryCapability.ts` : niveau EXECUTION pour tout pays `authorityConfirmed` + liste officielle ; `INCOMPLETE_LISTS` réduit seulement avec source.
- Retirer les conditions `country === 'CI'` de `FormalizationJourney`, `StaffFormalization`, `express.ts` au profit de `libraryPack.server.ts` / `globalPack` ; CEPICI reste branché sur CI.
- `RecordDialog` + `engineRecords.server.ts:366` : réutiliser `contractAvailable()` ; `corporateChange.ts:49` : éligibilité par `autoActsCountry` puis `globalActsCountry`.
- `boussole.ts` : lire `NATIONAL_FEES` ; `fiscal.ts` par pays ; `EF_COUNTRIES` étendu seulement avec modèles reçus.
- Tests par règle (niveau par pays, aucune citation ivoirienne résiduelle hors CI, formes OHADA interdites hors OHADA).
