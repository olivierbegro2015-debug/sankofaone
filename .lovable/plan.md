# Amélioration du back-office Formalisation et de « Mes dossiers »

Ce plan répond à tes 8 réponses. Rien ne change dans les couleurs, les polices, les logos ni les règles de validation : seulement le rangement, la recherche et le nombre de clics. Chaque lot attend ton accord écrit ; rien n'est publié sans un accord séparé.

## Lot 1 — Back-office : retrouver un dossier vite
- Une seule recherche pour tous les dossiers (brouillons compris), au lieu de deux endroits différents (« Centre opérateur » et « Documents de formalisation »).
- Filtre par date (aujourd'hui, 7 jours, 30 jours, dates choisies) en plus du pays et de l'étape.
- Recherche par référence SNK, nom de l'entreprise, nom ou téléphone du client.
- Le pays d'un admin pays reste imposé par le serveur, comme aujourd'hui.

## Lot 2 — Back-office : un écran plus léger
- La fiche d'un dossier s'ouvre sur l'essentiel : client, entreprise, pièces, décision.
- Le reste (guides du pays, siège, historique, modèles officiels) passe dans des parties repliées.
- Les pièces affichées sont seulement celles rattachées à ce dossier, et non plus toutes les pièces de l'entreprise mélangées.

## Lot 3 — Back-office : vérifier les pièces sur place
- La CNI, le passeport et les preuves s'affichent dans l'écran (image ou PDF), sans téléchargement.
- À côté, les informations saisies par le client (nom, date de naissance, numéro) pour comparer d'un coup d'œil.
- Les fichiers restent intacts ; l'aperçu passe par un lien temporaire réservé à l'équipe.

## Lot 4 — Back-office : valider en moins de clics
- Boutons « Valider » et « Demander des compléments » toujours visibles en bas de la fiche.
- Phrases de compte rendu prêtes à choisir (ex. « CNI illisible »), modifiables.
- Relecture des actes et validation du dossier au même endroit, une après l'autre.
- Les contrôles restent : case de vérification, second relecteur quand il est exigé, pas de validation par l'IA.

## Lot 5 — « Mes dossiers » : où j'en suis et quoi faire
- En haut, une carte par dossier : son étape (une seule façon de compter, partout la même) et un gros bouton « Ce que je dois faire maintenant ».
- Ce bouton vient des règles déjà en place (pièce manquante, envoyer, payer, déposer la preuve).
- Rien ne présente une entreprise comme immatriculée sans preuve officielle enregistrée.

## Lot 6 — « Mes dossiers » : documents rangés et court sur téléphone
- Documents rangés par dossier, puis par type : « À signer », « Signés », « Preuves officielles ».
- Les chiffres comptent les documents affichés (dernière version), et non plus les anciennes versions.
- Sur téléphone : la carte du dossier d'abord, le reste replié ; vérifié de 320 à 430 px et dans les 5 langues.

## Ordre et dépendances
```text
Lot 1 -> Lot 2 -> Lot 3 -> Lot 4      (back-office)
Lot 5 -> Lot 6                         (client)
```
Les deux suites sont indépendantes. Je propose de commencer par les lots 1 et 5.

## Avant chaque lot
- Ton accord écrit pour ce lot.
- Ajouts seulement, aucune donnée effacée, retour arrière possible.
- Tests automatiques et vérification sur téléphone et ordinateur avec ton compte.
- Rapport de ce qui a été vérifié, puis accord séparé avant publication.

## Détails techniques
- Lot 1 : étendre `admin/review/queue` (reviewQueue.server.ts) avec statuts brouillon, plage de dates et recherche client ; périmètre pays en SQL inchangé ; `operatorQueue.ts` garde la classification.
- Lot 2 : `StaffFormalization.tsx` lit les pièces via les liens `record_documents` (dossierDocuments.ts) au lieu de tous les documents de l'entreprise.
- Lot 3 : aperçu par URL signée courte (bucket privé, rôle vérifié côté serveur), `<img>`/`<iframe>` ; aucun fichier modifié.
- Lot 4 : barre d'actions collante, notes types en données traduisibles ; règles de quatre yeux de `document_reviews` inchangées.
- Lot 5 : `journeyStep` (v5/express.ts) aligné sur `track.ts` ; `nextBestAction` (guidance.ts) monté dans la page documents.
- Lot 6 : regroupement par dossier via `record_documents` dans `vault.ts` ; compteurs sur les groupes de dernière version.
