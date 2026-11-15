# Modifications d'entreprise, documents, contrats et suite de l'audit F13–F22

Analyse en lecture seule : rien n'a été modifié ni publié. Seules tes règles d'abonnement ont été notées dans la mémoire du projet.
**Accepter ce plan lance seulement le Lot C0** (§6). Chaque lot suivant aura son propre accord. Aucune publication sans ton accord écrit.

## 1. Ce que j'ai lu
- Cahiers : avenant n° 01 (F13 à F22), V2 « Automatisation back-office, documents, CEPICI », BackOffice 360, V6.3–V7, V5 définitif 54 pays, cahiers additionnels V5/V5.1, prompts maîtres V6 et V6.1, cahier d'amélioration (abonnements).
- Appli et base : aucune modification d'entreprise n'a encore été enregistrée ; il y a 5 contrats suivis (Kora) ; les contrats de la bibliothèque de 64 modèles ne sont pas suivis comme dossiers.
- Les cahiers demandent de **préparer, contrôler et suivre** automatiquement, jamais de décider ou de déposer à la place de l'autorité.

## 2. Tes règles d'abonnement (décidées)
- Passage TPE → PME : il paie la différence au prorata des jours restants, et la date de fin ne change pas. Exemple : 15 jours restants donnent (15 000 − 5 000) × 15/30 = 5 000 FCFA.
- Retour PME → TPE : il prend effet à la fin de la période PME payée. Il n'y a pas de remboursement, et le client garde ses droits PME jusque-là.
- Période de grâce : 3 jours après la date de fin, puis blocage. Aucune donnée n'est effacée.
- Pause : 30 jours par an au plus, et les jours restants sont conservés.
Ces règles seront réalisées dans le Lot E.

## 3. Modifications d'entreprise : les écarts
| Exigence des cahiers | Aujourd'hui |
|---|---|
| Liste de toutes les modifications (siège, dirigeant, activité, nom, capital en hausse ou en baisse, cession, dissolution…) | 5 seulement ; il manque l'activité, le nom et la réduction de capital |
| Contrôle selon le pays, la forme, les statuts, l'organe qui décide et le quorum | Aucun : l'organe qui décide est seulement écrit en texte |
| Actes produits automatiquement en projet « à valider » (PV, statuts à jour, acte de cession, avis d'annonce légale, déclaration au RCCM) | Aucun acte produit : une liste de pièces est seulement affichée |
| Signataires, mandats et associés qui doivent intervenir | Absent pour les modifications |
| Devis qui sépare les honoraires Sankofa et les frais officiels sourcés | Absent |
| Fiche entreprise changée **seulement après** la preuve officielle, en gardant l'ancienne valeur et la date d'effet | Jamais changée, même après la preuve |
| Reprise sans doublon après une coupure | Absente |
| e-TribCom : ne jamais dire « connecté » sans convention | Respecté : la liaison reste éteinte faute de convention |

**Défauts trouvés**
- Les pièces « décision » et « statuts » attendues par l'envoi e-TribCom ne peuvent pas être jointes au dossier. Le paquet partirait donc sans elles.
- L'envoi part avant que le dossier soit verrouillé. Un double clic pourrait l'envoyer deux fois. C'est sans effet aujourd'hui, car la liaison est éteinte.
- La date est contrôlée trop souplement : par exemple, un 31 avril peut passer.

## 4. Documents : les écarts
**Ce qui est présent** :
- la production sans doublon des pièces de création ;
- les liens entre dossiers et documents ;
- la relecture à deux personnes ;
- la fiche « D'où vient ce document ? » ;
- des versions qu'on ne peut pas modifier ;
- les signatures en série ;
- le Word avec son PDF.

**Défauts trouvés**
1. **Relecture à deux personnes** : quand on ne sait pas qui a produit le document, une seule personne peut l'approuver.
2. **Signature** : un document peut être signé sans avoir été relu ni approuvé.
3. **Liens de signature** : ils n'expirent jamais et ne peuvent pas être retirés.
4. **Fichiers stockés** : les fiches des documents sont protégées, mais aucune règle n'empêche de remplacer ou d'effacer le fichier lui-même.
5. **Coupure pendant la production ou la signature** : elle peut laisser un fichier sans fiche, ou une version signée en trop.
6. **Fiche d'origine** : quand un document a plusieurs suites, une seule est montrée.

**Ce qui manque** (cahiers V2 et BackOffice 360) :
- les pièces « à attribuer » quand le dossier est incertain ;
- les pièces à refaire après un changement important, par exemple du capital ;
- le paquet ZIP avec son index et ses empreintes ;
- la version du modèle et le nom du juriste qui l'a relu, affichés sur chaque pièce.

## 5. Contrats : les écarts
| Exigence | Aujourd'hui |
|---|---|
| Chaque contrat suivi comme un dossier (parties, début, fin, préavis, renouvellement) | Les contrats de la bibliothèque sont seulement archivés comme fichiers |
| Rappels avant la fin du contrat ou la date limite de préavis, dans « Mes tâches » | Absents |
| Version du modèle, relecture par un juriste, date et statut (en service ou retiré) | Une seule version pour toute la bibliothèque, sans nom de relecteur |
| Pré-remplissage depuis la fiche entreprise | Seulement dans le pack de création, pas dans la bibliothèque |
| Production sans doublon | Hors circuit : une coupure peut laisser un Word sans son PDF |
| Contrôle technique ≠ validation par un juriste ; signature toujours confirmée par la personne | Respecté |
| Correction d'un contrat signé = avenant ou nouvelle version | Respecté pour les versions ; aucun modèle d'avenant |

## 6. Plan de réalisation (un accord par lot)
**Lot C0 — Sûreté des documents et signatures (court, sans nouveau module)**
- La relecture à deux personnes devient obligatoire, même quand on ne sait pas qui a produit le document.
- Un document sensible ne peut être signé qu'après la relecture, ou avec une exception notée.
- Les liens de signature expirent et peuvent être retirés.
- Une règle empêche de remplacer ou d'effacer les fichiers stockés.
- Après une coupure, les fichiers sans fiche sont repérés, mais pas effacés.
- La fiche d'origine montre toutes les suites d'un document.
- Les défauts e-TribCom sont corrigés : pièces jointes autorisées, envoi verrouillé, dates strictes.

**Lot B — Règles versionnées (F21), d'abord pour les modifications et les contrats**
- Chaque règle indique son pays, sa forme, sa source, sa date d'effet et son statut : brouillon, en relecture, approuvée, publiée, retirée.
- Celui qui écrit une règle et celui qui la publie sont deux personnes différentes.
- Chaque dossier garde la règle qui lui a été appliquée.
- Des cas témoins servent de contrôle, et on peut revenir à la version précédente.
- Une règle non approuvée ne produit aucun acte.

**Lot C1 — Modifications d'entreprise automatiques (F15)**
- Ordre : d'abord le transfert de siège en Côte d'Ivoire pour une SARL. Viennent ensuite le changement de gérant, l'augmentation de capital, la cession de parts, le nom, l'activité, la réduction de capital et la dissolution.
- Le circuit : diagnostic, puis questions utiles, actes produits en projet, relecture, signatures des associés, devis séparé, dépôt suivi, preuve vérifiée par l'équipe, et enfin la fiche mise à jour avec l'historique.
- Le quorum et l'organe qui décide viennent des règles du Lot B, validées par un juriste. Aucun seuil n'est inventé.

**Lot C2 — Contrats automatiques**
- Chaque contrat de la bibliothèque devient un dossier suivi : parties, dates, préavis, renouvellement.
- Il est produit sans doublon, avec son Word et son PDF.
- Il est pré-rempli depuis la fiche entreprise.
- La version du modèle et son relecteur sont tracés.
- Les rappels de fin et de préavis arrivent dans « Mes tâches », sans aucune signature automatique.
- Un modèle d'avenant est ajouté.

**Lot E — Abonnements et fidélisation**
- Les règles du §2.
- Les rappels J-7, J-3, J-1, J0 et J+3, sans répétition et selon le consentement du client.
- L'arrêt de l'abonnement et sa reprise après un paiement confirmé.
- Le tableau « Abonnements et fidélisation ».

**Lot D — Carnet (F13)**
- Une recette ou une dépense en 3 gestes, séparée de la comptabilité officielle.
- Les corrections passent par une écriture inverse.
- Pas de doublon.
- Le bilan de la semaine.

**Lot F, puis Lot G**
- Lot F : F14, F19, F22 et F18.
- Lot G : F16, F17 et F20, seulement après une validation juridique et un partenaire pilote.

Chaque lot comprend :
- des ajouts seulement ;
- un interrupteur, coupé par défaut ;
- des tests de non-régression, dont les recettes des cahiers (AT-F15-01 à 03, AT-F21-01 à 03, T10, T16 à T20, REC-007 à 012) ;
- un retour arrière sans perte de données.

## 7. Suite de l'audit F13 à F22 (part déjà réutilisable, estimée)
| Fonction | Réutilisable | Premier essai proposé | Bloqué par |
|---|---|---|---|
| F21 Règles | ~50 % | Une règle CI avec double validation et retour arrière | Deux juristes : celui qui écrit et celui qui publie |
| F15 Vie d'entreprise | ~36 % | Transfert de siège CI pour une SARL | Modèles relus, frais officiels sourcés |
| F19 Impact | ~36 % | Une campagne, 5 indicateurs, petits groupes masqués | Convention + consentement |
| F13 Carnet | ~29 % | Vente ou dépense, correction, export | Décision : le Carnet ouvert sans abonnement ? |
| F16 Diaspora | ~29 % | Préparation vers la CI avec un mandat vérifié | Partenaire habilité, apostille |
| F22 Programmes | ~29 % | Petit catalogue vérifié + liste de pièces | Sources officielles |
| F14 Marchés | ~21 % | Avis CI saisis et relus + lien SIGOMAP | Droits de reprise des avis |
| F17 Coop | ~14 % | Registre des membres SCOOPS + PV | Textes AUSCOOP validés |
| F18 Academy | ~14 % | 3 leçons CI + quiz | Relecture des contenus |
| F20 Export | ~14 % | Un produit, une destination, liste relue | Expert douane |

Points communs à toutes les fonctions :
- **Menus** : l'avenant demande les intentions Créer / Gérer / Développer / Se former / Suivre. Je garde « Sécuriser » et j'ajoute « Se former » et « Suivre » sans rien retirer.
- **Interrupteurs** : il n'en existe qu'un aujourd'hui, celui des abonnements. Il en faudra un par fonction, coupé par défaut.

## 8. À trancher par toi
- **Juristes** : la relecture à deux et la publication des règles demandent une deuxième personne habilitée en plus de toi. Qui ?
- **Honoraires Sankofa** pour une modification d'entreprise : quel prix, par type de modification ?
- **Carnet** : faut-il l'ouvrir sans abonnement, comme porte d'entrée, ou le réserver à Gérer ?
- **Ordre** : je propose C0, puis B, C1, C2, E, D. Veux-tu passer le Lot E (abonnements) plus tôt ?

## Détails techniques
- e-TribCom : `packageFor` lit `decisionDocumentId` et `statutesDocumentId`, absents des champs `registry` autorisés (engineBase.server.ts:76). L'appel externe précède `move('SENT')` (etribcom.server.ts:64-85). L'événement webhook est inséré avant la transition, donc une relivraison après un échec est vue comme « duplicate ». Il faut un statut d'événement.
- `reviewError` n'exige pas `producedBy` (dossierDocuments.ts:122-126). Les routes de signature (engineBusiness.server.ts:460-502, signing.functions.ts:49-68) ne vérifient aucun `APPROVED_INTERNAL` sur l'empreinte courante. Les jetons de signature n'ont pas d'expiration.
- Il n'y a aucune politique empêchant UPDATE et DELETE sur `storage.objects` pour le bucket des documents. Le trace de lineage prend un seul descendant (`find`, engineBusiness.server.ts:437-440).
- La route `contract-library` (engineRecords.server.ts:66-99) n'utilise ni `document_generation_jobs` ni `records`. Prévu : un `records(kind='contracts', source='library')` avec parties, dates et préavis, une table `template_versions` (hash, juridiction, relecteur, statut) et des rappels via insights/Mes tâches.
- F15 : `corporate_change_requests` + `corporate_events` (avant/après, date d'effet, clé unique de reprise). L'application à `businesses` passe par une seule transaction après preuve `VERIFIED`, et les générateurs vont dans libraryPack.
- F21 : `regulatory_rules`, `regulatory_rule_versions`, approbations et rulesets immuables, avec une référence sur chaque dossier.
- Lot E : prorata calculé uniquement dans `prepare_sankofa_payment`, à partir de la DERNIÈRE version de la fonction ; la descente est enregistrée comme formule différée ; la grâce et la pause passent par `subscriptionStatus` ; un interrupteur par règle.
- Les fichiers MATRICE_FORMES_ET_DOCUMENTS.csv et catalogue_contrats.json devront être relus au début du Lot C1.
