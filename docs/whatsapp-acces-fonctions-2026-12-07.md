# WhatsApp — accès aux fonctions, 7 décembre 2026

## Règle
Chaque fonction client existante doit être trouvable depuis WhatsApp ; distinguer le parcours dans le chat, la saisie WhatsApp avec confirmation protégée, et le site sécurisé. Un lien ne prouve pas la parité native. Un service soumis à un accès marchand, une habilitation ou un partenaire n'est pas activé par son entrée dans le menu.

## Corrections
- Sept entrées principales conservées, simulateur en premier.
- FONCTIONS affiche les modules et leur nombre de sous-fonctions ; RECHERCHE trouve une fonction et OUVRIR son identifiant l'ouvre. Alias dans les cinq langues.
- Sous-menus : numéro de page, Suite, Retour, indication WhatsApp / Saisie WhatsApp / Site sécurisé.
- Huit accès à des écrans déjà existants : rapprochement, paie CI, stock, achats, congés CI, relances clients, comparaison des financements, suivi PNRI CI. Catalogue désormais de 48 entrées, pas 48 opérations natives ni une validation des 60 fonctions des cahiers.
- Liens vers les outils : pays, langue et ancre de la bonne section conservés.
- La recherche et les commandes directes respectent les exclusions CI ; elles ne demandent pas Djeli et ne créent aucun dossier métier.
- Aperçu : choix cliquables et navigation de pages issus du même catalogue que les messages ; les clics ne font plus réapparaître la barre mobile entre l'appui et la réponse.

## Lieux contrôlés par lecture du code
| Lieu | Constat / action |
|---|---|
| Catalogue whatsappTransactionCatalog.ts | Huit outils absents et pas de recherche : corrigé. Filtrage CI partagé entre recherche, menus et sélection. |
| Reconnaissance whatsappIntent.ts | Ajout OUVRIR et raccourcis PAIE/STOCK/ACHATS/CONGES/CLIENTS/RAPPROCHEMENT/SUIVI PNRI. |
| Conversation whatsappTransaction.ts | Pagination existante peu visible : pages explicites ; accès distincts ; commandes de découverte et pause des saisies conservées. |
| Page /whatsapp et WhatsAppMenuPreview | Utilisent le même moteur ; ajout des choix cliquables. État du canal encore lu chez Meta, aucun réglage modifié. |
| /outils-gestion et SavedTools | Outils existants et règles inchangés ; ajout d'ancres à la page pour leur accès direct. Paie et congés restent CI. |
| /suivi-pnri | Restriction CI existante relue ; nouvel accès, pas de changement de suivi ni de données. |
| whatsapp.server.ts, traitement handleMessage | Le message entrant appelle transactionTurn ; le nouveau chemin est commun aux deux transports. Réponse persistée, STOP et conseiller conservés. Aucun ancien message rejoué par cette intervention. |
| /api/public/whatsapp/webhook et whatsappInbox.server.ts | Signatures, inbox durable, reprise bornée et non-retraitement des livraisons terminées relus ; pas de menu séparé, inchangés. |
| whatsappReplies.server.ts | File des réponses et reprises : pas de catalogue indépendant, inchangée. |
| whatsappTransport.server.ts | Canal existant inchangé ; aucun numéro, secret, compte Meta ou mode de transport modifié. |
| whatsapp.functions.ts | Liaison du compte et état public relus ; diagnostics/envoi d'essai non lancés pour ne pas déclencher de reprise/envoi. |
| whatsappNative.server.ts | Confirmation via moteur, compte, entreprise et pays relus ; aucune autorisation ajoutée. |
| whatsappCenter.ts / whatsappCenter.functions.ts | Back-office : pas de menu client séparé ; conseiller, fenêtre de 24 h et STOP inchangés. |
| Jobs fiscal-calendar et api-webhooks | Dispatch d'alertes, pas de menu alternatif ; aucun job lancé ni calendrier modifié. |
| whatsappBot.ts | Ancien moteur limité au diagnostic utilisé par l'adaptateur, pas l'entrée de production indépendante ; ses choix historiques ne sont pas renommés. |

Les fonctions de base de données n'hébergent pas ce catalogue : aucun schéma, fonction SQL, permission, exemple Cloud ou enregistrement terminé modifié. Les contrôles métier restent ceux du moteur.

## Vérification
- 233 tests concernés réussis, y compris réception signée : FONCTIONS → RECHERCHE stock → OUVRIR stock, trois réponses, chaque livraison rejouée en test sans réponse en double ; fournisseur et base simulés, zéro appel externe réel.
- Navigateur dans l'aperçu : ordinateur 1280×1800 et téléphone 507×489 ; deux pages Gérer, recherche, cinq langues, retour, saisie avec compte fictif, refus paie hors CI, ouverture de la section paie. Aucun plantage ni débordement constaté.
- Écrans inspectés après retrait du bandeau de consentement. Dernier contrôle de compilation : OK.

## Limites restantes
Non publié. Ces nouveaux menus ne seront pas présents dans la conversation WhatsApp en ligne avant publication autorisée. Aucun message réel envoyé, aucun paiement, dépôt, signature ou activation partenaire exécuté. La réception de ces nouvelles commandes sur un téléphone réel après publication reste à vérifier ; les tests signés utilisent des accès fictifs et ne prouvent pas la livraison Meta réelle.

Les outils de gestion supplémentaires ouvrent le site sécurisé : leur saisie complète n'est pas ajoutée dans le chat. Les blocages de paiement et les prérequis des services partenaires ne sont pas levés par cette correction.