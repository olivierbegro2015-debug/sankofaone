# Suite des lots et intégration des deux nouveaux cahiers

## Objectif

Compléter Sankofa One sans reconstruction, à partir des trois cahiers précédents et des deux nouveaux cahiers : inclusion entrepreneuriale et paiements marchands. Un lot à la fois, avec recette et accord avant le suivant.

L’analyse de sécurité rapide n’a rien signalé. Les résultats de l’analyse approfondie ne sont pas encore disponibles : aucune conclusion de sécurité globale n’est annoncée. La comparaison des deux nouveaux cahiers avec le code est terminée ; elle ne constitue pas une vérification des contrats prestataires ou de la base en production.

### Écarts identifiés
- Le livre privé d’activité et les registres d’entreprenant n’existent pas encore comme outils séparés du journal comptable.
- Le serveur conserve un ancien chemin de création de dossier d’entreprenant CI, alors que l’écran actuel renvoie seulement vers pde.ci. Le nouveau parcours doit bloquer les nouvelles préparations sans toucher aux dossiers historiques.
- Les nouvelles preuves d’inclusion devront attendre leur validation par l’équipe ; le circuit classique OCR et sa revérification ne sont pas modifiés par ce plan.
- Les paiements ont déjà prix serveur, références, contrôles et confirmations transactionnelles. Il manque notamment le suivi durable des événements, les devis versionnés et le rapprochement avec les règlements bancaires.
- Le compte rendu de revérification des paiements peut omettre CinetPay quand JoonaPay répond aussi ; sa correction sera isolée, sans modification de paiement ni d’activation.

## Déjà conservé

- Les cinq premiers lots des trois cahiers : promesse de dépôt corrigée, financement chiffré, choix d’autorité, lieux visés et dépôt physique en région préparé.
- Les documents de création Sénégal et Togo ; les restrictions liées au notaire et aux textes manquants restent en place.
- Les paiements, documents, signatures, comptes et écritures existants. Aucune réécriture des opérations déjà payées, envoyées, remboursées ou clôturées.
- Les prix validés et les exceptions Carte Jeunes ; CinetPay reste fermé, tout comme les ventes du dépôt en région et des états financiers.
- Le design, les logos, les cinq langues et les accès actuels. Aucun SMS.

## Premier lot à réaliser : clôturer le cadrage et le suivi après création

1. Utiliser l’inventaire terminé pour fixer les critères de recette et les points laissés en attente de texte officiel, de contrat ou de décision.
2. Lire les résultats de l’analyse approfondie lorsqu’ils arrivent ; vérifier les problèmes annoncés avant toute correction et traiter les corrections bornées séparément.
3. Réaliser le **lot 6 des trois premiers cahiers** : suivre séparément les démarches après le RCCM, notamment DGI, IDU et CNPS en Côte d’Ivoire, uniquement lorsqu’elles s’appliquent.
4. Pour chaque démarche, afficher son état, sa preuve disponible ou la raison documentée de non-applicabilité. Une étape signalée ou un fichier déposé ne vaut pas validation officielle.
5. Garder le verrou actuel des modules ; aucune nouvelle certification, aucune opération automatique auprès d’une administration, aucun paiement ajouté.

**Recette :** vérifier l’affichage client et équipe, l’application des options et les droits serveur ; tester qu’une démarche sans preuve ne peut pas devenir officielle. Aucun dossier réel n’est modifié pour la recette sans accord spécifique.

## Lots suivants, chacun soumis à validation

### A — Documents de création, Bénin puis autres pays

Vérifier les lois et les formulaires officiels du Bénin avant de préparer les modèles. Garder la présentation CEPICI sans son logo, sans transposer ses armoiries ou ses textes ivoiriens ailleurs. Respecter la langue, le capital, les actes et l’intervention du notaire propres au pays. Tout modèle reste un projet soumis à validation juridique ; les éléments incertains restent en attente.

Continuer ensuite un pays à la fois, puis les pays hors OHADA avec leurs seuls textes nationaux vérifiés.

### B — Inclusion entrepreneuriale : Côte d’Ivoire

Conserver l’accès à `https://pde.ci/`, sans préparation ni dépôt de dossier d’entreprenant par Sankofa. Faire respecter ce refus pour les nouvelles demandes au serveur, sans modifier les dossiers historiques. Préparer le retour volontaire avec la preuve nationale et son contrôle par l’équipe, sans considérer la visite du portail comme une déclaration réussie et sans appliquer automatiquement les 20 000 FCFA de création classique. Ce retour ne doit pas exiger la création préalable d’un dossier Sankofa interdit en CI.

### C — Inclusion entrepreneuriale : socle séparé

Préparer un profil privé d’activité et un livre de ressources/emplois distinct du journal comptable existant. Pour les activités concernées, prévoir le registre annuel des achats OHADA, les exports et l’intégrité de l’historique. Les seuils ne sont calculés que s’ils sont sourcés et validés.

Ce nouveau livre n’est pas un déverrouillage du Carnet actuel réservé aux abonnés. Son ouverture et ses droits devront être décidés avant activation ; aucun tarif gratuit ou payant n’est inventé. L’enregistrement manuel ne dépend pas d’un crédit IA.

### D — Déclarations nationales assistées

Bénin d’abord, puis Niger et les autres pays selon vérification de la procédure spécifique d’entreprenant. Distinguer information, préparation autorisée, orientation vers dépôt externe et intégration habilitée. Le registre de création classique ne prouve pas qu’une déclaration d’entreprenant y est acceptée.

Hors OHADA, préparer les régimes nationaux d’activité individuelle sans y importer le statut OHADA. Les pays et démarches insuffisamment documentés restent en information.

### E — Paiements marchands : compléter l’existant

Après l’inventaire, compléter les devis versionnés, références de commande et tentatives sans dupliquer les paiements existants. Une réponse inconnue bloque une nouvelle tentative jusqu’à vérification du prestataire initial. Le retour du navigateur ne confirme jamais le paiement.

Séparer honoraires, frais officiels, taxes et remises. Utiliser uniquement les moyens et devises couverts par un contrat vérifié ; une conversion indicative affichée n’autorise pas un encaissement dans cette devise. Garder les contrôles serveur et les confirmations transactionnelles existants.

Puis compléter reçus, rapprochement commande/prestataire/banque, exceptions et demandes de remboursement avec validations distinctes. Aucun remboursement réel ni changement de compte bénéficiaire n’est exécuté lors du développement. Aucun nouveau rôle n’est attribué automatiquement.

### F — Comptabilité et extension, en dernier

Compléter les écritures de contrôle et rapprochements après stabilisation des paiements. Les corrections sont traçables, sans effacement des écritures closes. Les référentiels hors OHADA sont nationaux, jamais une copie automatique de SYSCOHADA.

Les extensions à d’autres prestataires et pays attendent contrats, sources, recette et accord. Les crédits IA supplémentaires, prélèvements récurrents, reversements à des tiers et collecte de frais d’État ne sont pas ouverts par ce plan.

## Fintech captive : uniquement un dossier interne

Le document de périmètre a été ajouté : projet interne non autorisé et non déployé. Aucun portefeuille, solde fictif public, transfert, compte financier, menu fintech, route, tâche automatique ou connexion PI-SPI n’est ajouté à l’app.

Un éventuel laboratoire sur données synthétiques nécessitera une décision séparée et un environnement totalement distinct. Aucun agrément ou accès réglementaire n’est déduit d’un code prêt ou d’une analyse de sécurité réussie.

## Détails techniques

- Réutiliser `sankofaApi`, le moteur métier, les documents immuables, le registre de règles versionnées et les contrôles de pays existants.
- Lot 6 : compléter la présentation du suivi et ses champs métier existants ; proposer une extension additive uniquement si l’inventaire prouve qu’un champ manque.
- Inclusion : partir de `entrepreneurStatus`, `eEntreprenant`, du dossier `records` et du registre réglementaire ; ne pas réutiliser le journal comptable comme livre d’entreprenant.
- Paiements : partir de `payments`, `paymentRequest`, des adaptateurs JoonaPay/CinetPay et des fonctions de préparation/finalisation ; ne pas remplacer leurs états par ceux du cahier sans correspondance vérifiée.
- Toute extension de données nécessite examen des droits, tests concrets, contrôle dans Lovable Cloud et méthode de désactivation sans perte de données.
- Conserver les limites hors connexion : coffre chiffré et envoi manuel seulement ; aucun paiement ni validation officielle hors connexion.

**L’approbation de ce plan lance uniquement le premier lot décrit ci-dessus ; elle n’ouvre aucune vente et n’autorise aucune publication.**