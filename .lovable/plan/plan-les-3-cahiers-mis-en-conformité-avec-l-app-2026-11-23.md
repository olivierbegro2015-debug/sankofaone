# Plan : les 3 cahiers, mis en conformité avec l'app

Les trois cahiers sont utilisés sans refonte. Ce que l'app fait déjà reste en place. Les points contraires à tes règles sont adaptés, sans être copiés tels quels. Un lot à la fois, chaque lot attend ton accord avant le suivant, et rien n'est publié.

## Ce qui est déjà en place (pas refait)
- Prix serveur (20 000 / 5 000 / 15 000 FCFA), preuves jamais fabriquées et revérifiées par l'équipe.
- Passeport entreprise, guichets par pays, quotas IA (en observation), coffre hors ligne chiffré.
- Indicateurs du tableau de bord, factures et premiers contrôles de trésorerie.

## Points des cahiers adaptés à tes règles
- Entreprenant en Côte d'Ivoire : on garde seulement le lien vers e-Entreprenant, sans supplément de dépôt.
- Pas de « dépôt automatique » promis : le dépôt est toujours accompagné, et l'immatriculation n'apparaît qu'avec la preuve officielle.
- Pas de facture électronique DGI sans accord de la DGI, l'IA n'approuve jamais rien, et pas de SMS.
- Les 5 pays en information restent en information.
- Un greffe n'est jamais proposé sans validation de son ressort (Daloa compris).
- Sankofa ne garde pas l'argent des clients : les frais officiels sont payés à l'autorité et les débours sont justifiés.

## Lots proposés, dans l'ordre
1. **Promesse corrigée (petit)** : « Dépôt automatique en ligne ou en physique » devient « Dépôt accompagné selon les règles du pays », traduit dans les 5 langues.
2. **Données de financement protégées (petit)** : le dossier de financement n'est plus gardé en clair sur l'appareil.
3. **Choix de l'autorité (moyen)** : règles fixes pour choisir le CEPICI ou le greffe d'un tribunal selon la ville du siège, la forme d'entreprise et la démarche. Une voie n'est proposée que si elle est validée. Les autres restent « à vérifier ».
4. **Registre des circuits validés (moyen)** : au back-office, l'équipe enregistre pour chaque ville la source, le ressort et la date de revue. Rien n'est ouvert sans visa.
5. **Dépôt physique en région en Côte d'Ivoire (moyen)** : devis en 4 parties (honoraires de base, supplément P1/P2/P3, débours, frais officiels), accepté avant paiement, avec ordre de mission plafonné, suivi des originaux, preuve de dépôt et de retrait. Un seul supplément par dossier. La vente reste fermée jusqu'à ton feu vert, et seulement là où un correspondant est validé.
6. **Étapes après le RCCM (moyen)** : DGI, IDU et CNPS suivis séparément, chacun avec sa preuve ou une raison écrite s'il ne s'applique pas.

Plus tard, sur décision séparée : entreprenant dans les autres pays OHADA (un pays choisi par toi), stocks, ventes et clients complets, et blocage réel des quotas IA.

## Décisions qui restent à toi
- Correspondants : conventions et vérification par ville.
- Marge minimale de 25 % proposée par le cahier.
- Ouverture de la vente du dépôt en région.
- Gratuité éventuelle du carnet avant la formalisation (aujourd'hui réservé aux abonnés).

## Détails techniques
- Lot 1 : `src/one/serviceLevel.ts` et ses traductions, plus un test : aucune promesse d'automatisation, et les 5 pays en information restent inchangés.
- Lot 2 : `FundingPackPanel.tsx` passe du stockage local en clair au coffre chiffré existant, ou au serveur.
- Lot 3 : `src/one/authorityRouting.ts`, un module pur avec ses tests (trois cas géographiques, zéro, une ou deux voies, source expirée).
- Lot 4 : une migration ajoutée sans rien effacer, plus `authorityRegistry.server.ts` et un écran admin, en passant par le moteur `sankofaApi` (droits et journal).
- Lot 5 : prix dans `src/one/payments.ts` (prix validés le 23 nov.), plus un interrupteur fermé, et des tables de devis, missions et garde des originaux, avec un journal qu'on ne peut que compléter.
- Lot 6 : `procedureSteps.ts`, branché au suivi du dossier sans changer le verrou des modules.
