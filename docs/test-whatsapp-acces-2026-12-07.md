# Contrôle des accès WhatsApp — 7 décembre 2026

## Résultat
214 tests réussis (20 fichiers). Sur ordinateur (1280 × 1800) et téléphone (507 × 489), 14 destinations publiques et 8 retours vers les espaces connectés par format ont été ouverts sans erreur JavaScript. Recherche et ouverture du stock vérifiées dans les cinq langues. Le clic réel depuis l’aperçu vers le stock sur www.sankofaone.com fonctionne sur les deux formats.

## Règle vérifiée
Une commande de navigation doit ouvrir la fonction choisie, jamais devenir une réponse au formulaire. Changer de module ne doit ni enregistrer une démarche ni perdre les réponses en cours. Les pays autorisés, la liaison du numéro et les confirmations restent obligatoires.

## Corrections
- PNRI ne prend plus « OUVRIR stock » pour le prénom et ne capture plus les commandes de module ou Djeli comme réponses.
- Changement de module pendant une saisie WhatsApp : mise en pause sans remplacement d’une réponse ; CONTINUER reprend la saisie.
- PNRI : CONTINUER reprend la question en attente. Le prénom, l’activité, la commune et les montants déjà saisis sont conservés. ANNULER quitte également PNRI.
- Avant la liaison du numéro, une fonction guidée fournit maintenant le lien sûr vers les paramètres du compte au lieu d’une instruction sans lien.
- Les adresses de l’aperçu sont cliquables.
- Le guide e-Entreprenant ne déborde plus sur téléphone. Son lien officiel et sa démarche restent inchangés.

## Points de passage inspectés
| Point | Contrôle et résultat |
| --- | --- |
| whatsappIntent.ts, whatsappTransactionCatalog.ts | Reconnaissance, recherche, pays, pagination et destinations relus ; tests de sélection de chaque fonction, de chaque page, dans cinq langues. |
| whatsappTransaction.ts | Moteur commun corrigé : navigation prioritaire, pause, annulation et reprise ; aucun accès supplémentaire accordé. |
| whatsappPnri.ts | Reprise corrigée, en conservant les réponses partielles ; 25 000 encaissés puis 10 000 dépensés donnent 15 000 après navigation et reprise. |
| WhatsAppMenuPreview.tsx et /whatsapp | Moteur commun, liens cliquables ; essais locaux sans envoi. Facture fictive menée jusqu’au récapitulatif et à la préparation de confirmation, sans enregistrement métier. |
| whatsapp.server.ts, traitement des messages | Entrée des textes/boutons relue : appelle le même transactionTurn avec le contexte du compte ; garde STOP, conseiller et confirmations. Tests de réception signée avec envois simulés réussis. |
| /api/public/whatsapp/webhook et whatsappInbox.server.ts | Signature, réception durable, doublons et reprise relus/testés ; pas de second catalogue. Aucun message réel rejoué. |
| whatsappTransport.server.ts et whatsappReplies.server.ts | Transport et file des réponses relus ; pas de navigation distincte. Tests de reprise sans double traitement réussis ; réglages Meta conservés. |
| whatsappNative.ts, whatsappNative.server.ts et entrée wa-drafts du moteur | Collecte et confirmation relues/testées : liaison seule insuffisante pour autoriser une écriture ; validation dans le compte conservée. |
| whatsapp.functions.ts et whatsappCenter.functions.ts | Liaison, diagnostics et reprise conseiller relus ; aucune commande cliente indépendante. Diagnostics drainant les envois et envoi d’essai volontairement non exécutés. |
| Tâche api-webhooks et notify.server.ts (chemins d’alertes) | Références et chemins d’envoi inspectés : alertes par modèles, pas de moteur de menus indépendant. Tâches non déclenchées afin de ne pas envoyer de messages réels. |
| Pages publiques | Outils : rapprochement, financement, paie, congés, stock, achats, clients ; suivi PNRI, tutoriels, offres, partenaires, boussole, OSC, e-Entreprenant : réponses 200 et ancres attendues visibles dans l’aperçu, sans débordement. |
| Welcome, nextPath, OneApp, PublicShell | Retours allowlistés et pays/langue relus ; huit destinations home/create/manage/secure/grow/documents/settings/support testées avec une session administrateur réelle en lecture seule. Cela ne prouve pas les droits d’un client non abonné ; les tests de règles couvrent les refus. |
| Données et opérations déjà terminées | Pas de nouvelle fonction SQL de navigation ni modification de données existantes ; aucune opération payée, envoyée, remboursée, clôturée ou signée n’a été changée. |

## Limites
- **Non publié** : les nouvelles corrections ne sont pas encore dans le moteur WhatsApp en ligne.
- La réception et la livraison Meta sur un téléphone physique après publication restent à vérifier ; les tests signés utilisent des envois simulés.
- Les outils de gestion ouvrent le site, pas une saisie native complète dans le chat. Le clic réel du stock ouvre la page publique déjà publiée ; les autres destinations ont été vérifiées contre l’aperçu mis à jour.
- Les paiements réels, dépôts officiels et prestations partenaires restent soumis aux accès et autorisations déjà signalés. Aucun de ces blocages n’est contourné.
- Aucun message réel, appel IA payant, paiement, dépôt, signature ou activation partenaire lancé.

## Reproduction
Tests : `bunx vitest run src/test/whatsapp-*.test.ts src/test/whatsapp-*.test.tsx src/test/entreprenant-flow.test.ts --maxWorkers=2`.

Parcours navigateur : `scripts/test-whatsapp-access-preview.py` après préparation d’une session autorisée. Les seules saisies du scénario sont dans l’aperçu local ; aucune confirmation métier réelle n’est envoyée.