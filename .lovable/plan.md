# Documents de création au format CEPICI, dans tous les pays

## Ce qui est fait
En Côte d'Ivoire, les formulaires de création gardent la présentation et le texte du CEPICI, sans son logo (place vide, armoiries de la République gardées). Les prochains dossiers sortent ainsi ; les documents déjà produits ne changent pas.

## Ce que je propose ensuite
Le même jeu de documents, avec la même présentation, partout où le droit le permet. Ces documents sont des modèles Sankofa One : ils ne portent jamais le nom ou le logo d'un guichet national, et ne se présentent pas comme le formulaire officiel d'un autre pays.

Lot A, les 16 autres pays OHADA (un pays à la fois, Sénégal d'abord) :
- Fiche de renseignements de l'entreprise, avec les mêmes rubriques que le formulaire unique du CEPICI.
- Déclaration sur l'honneur, avec le texte OHADA (article 47 de l'acte uniforme sur le droit commercial général), identique dans les 17 pays.
- Liste des dirigeants et déclaration de souscription et de versement.
- Statuts types SARL et SARL unipersonnelle selon l'acte uniforme OHADA sur les sociétés. Les mentions ivoiriennes (CEPICI, greffe d'Abidjan, droit ivoirien) sont remplacées par l'autorité et le greffe du pays, ou laissées « à compléter ».
- La monnaie du pays : FCFA, franc guinéen, franc comorien ou franc congolais.
- Partie du requérant du procès-verbal de dépôt.
- Si le guichet du pays publie son propre formulaire et que tu me le fournis, il remplace la fiche Sankofa, comme pour le CEPICI.

Lot B, les pays hors OHADA (seulement ceux dont la loi sur les sociétés a été lue au lot 2) :
- Statuts ou constitution, déclaration du dirigeant et fiche d'enregistrement, en suivant la loi nationale.
- Les documents sont rédigés dans la langue officielle du pays et citent seulement les textes vérifiés.
- Aucun texte OHADA hors OHADA. Les pays dont la loi n'a pas été lue restent « à confirmer ».

## Règles gardées
- Tous les documents sont des projets, validés par un juriste de Legalis Africa avant tout vrai client.
- Aucune valeur inventée : un champ inconnu reste vide.
- Les 5 pays en information ne reçoivent aucun document préparé.
- L'entreprenant ivoirien reste orienté vers e-Entreprenant.
- Rien n'est publié sans ton accord écrit.

## Détails techniques
- Gabarits Word repris des fichiers CEPICI sans logo, avec des champs nationaux (autorité, greffe, monnaie, langue) tirés de countries.ts, countryForms.ts, nationalLaw.ts et koraGlobal.data.ts. Remplissage par le même moteur que cepiciForms.server.ts.
- Routage par pays dans cepiciLibrary.ts / libraryPack.server.ts ; le statut « officiel » reste réservé aux formulaires publiés par l'autorité elle-même (documentStatus.ts).
- Tests par pays : aucune mention ivoirienne hors CI, aucun texte OHADA hors OHADA, monnaie du pays, champs inconnus vides.
