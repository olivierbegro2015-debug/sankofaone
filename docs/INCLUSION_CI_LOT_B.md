# Inclusion Côte d’Ivoire — lot B, reprise du 24 novembre 2026

## Limite conservée

La déclaration se fait sur https://pde.ci/, adresse donnée par Olivier le 12 novembre. Sankofa One ne prépare et ne dépose aucun dossier d’entreprenant ivoirien. L’orientation et l’aide existantes restent disponibles ; aucun tarif, vente, abonnement, API administrative ou publication n’est activé.

## Correctif livré

- La création directe d’une activité `ENTREPRENANT` en CI est refusée avant toute insertion d’entreprise, dossier, audit ou paiement.
- Une déclaration injectée dans les données d’un dossier de création classique est également refusée.
- Les anciens dossiers restent lisibles avec leurs documents ; leur nouvelle préparation et leur envoi en revue pour produire un dossier Sankofa sont bloqués.
- Le générateur comporte le même refus, afin qu’une autre entrée ne produise pas un récapitulatif de déclaration interdit.
- Aucun dossier, compte, document ou paiement historique n’est réécrit ou supprimé. Les règles des autres pays ne sont pas changées.

## Retour volontaire préparé, non ouvert

Le retour ne pourra pas dépendre d’un dossier de déclaration Sankofa préalable. Il faudra un type de preuve explicite « déclaration / carte d’entreprenant », distinct du RCCM, et un profil privé d’activité. Les composantes de revendication existante sont réutilisables pour les documents, le mandat, les conflits de référence et la revue ; elles ne sont pas compatibles telles quelles avec cette preuve.

Critères avant ouverture :

1. Examiner un exemple national anonymisé et documenter le type, la référence et le moyen de contrôle auprès de la source officielle ; aucune donnée personnelle ne doit être intégrée aux tests ou modèles.
2. Recevoir volontairement un fichier appartenant à l’activité, vérifier son intégrité et refuser les documents générés par Sankofa. Un fichier reçu reste « non vérifié ».
3. Exiger un contrôle de l’équipe avant toute preuve reconnue. Ne pas brancher l’approbation OCR du RCCM sur cette nouvelle preuve.
4. Ne jamais présenter une carte ou une visite de pde.ci comme une immatriculation RCCM. Ne pas appliquer automatiquement les honoraires de création classique de 20 000 FCFA.
5. Décider explicitement des droits du futur profil/livre d’activité, sans lui donner les droits des modules actuels réservés aux entreprises immatriculées et abonnées.
6. En cas d’extension de données, valider les droits, la conservation, les conflits, le contrôle de version et les tests de non-création de paiement avant activation.

Olivier a indiqué le 24 novembre à 10 h 24 ne pas pouvoir fournir d’exemple de carte. Ce retour reste donc en attente d’une référence nationale vérifiable et des règles d’accès du socle inclusion ; aucun spécimen fictif n’est substitué, aucun nouveau formulaire de dépôt ni nouvelle table n’est ouvert dans ce lot.

## Recette

Tests ciblés : `formalization-engine-flow.test.ts` et `eEntreprenant.test.ts`, 21 tests réussis, dont 6 nouveaux cas d’inclusion CI. Base et documents fictifs en mémoire seulement. Les tests confirment le refus avant écriture, la conservation des données historiques, leur lecture par un membre et l’absence de redirection du Sénégal vers la plateforme ivoirienne.

Dans l’aperçu à 663×529, la session existante est reconnue et le bouton d’orientation mène à https://pde.ci/ ; aucun bouton de préparation de dossier n’est proposé et aucune erreur d’exécution n’a été relevée. Le lien externe n’a pas été ouvert et aucune question IA n’a été envoyée.

La lecture/écriture d’un vrai dossier historique et la vérification d’une vraie carte ne sont pas couvertes par ces essais. Le refus serveur a été testé par le moteur en mémoire, pas par une requête avec le compte réel, pour ne pas déclencher les notifications de connexion attachées aux appels. Aucun vrai e-mail, carte, paiement ni dossier n’est créé pour la recette.

## Désactivation / retour arrière

Le changement est limité aux refus métier. Il n’a aucune migration ni réécriture à annuler. Ne pas supprimer les gardes pour contourner la décision « aucun dossier CI » ; en cas d’erreur, corriger leur périmètre en conservant le refus des nouvelles préparations et les lectures historiques.