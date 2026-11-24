# Comparaison des deux cahiers complémentaires

Lecture des deux documents du 23 novembre 2026 et du code courant le 24 novembre 2026. Aucun paiement, changement de rôle, demande de clé, appel prestataire ou opération de production réalisé pour cet inventaire.

## Inclusion entrepreneuriale

- **À conserver :** le guide CI vers pde.ci, l’orientation déterministe, les documents immuables, le registre de règles, les quotas IA en observation et les verrous des modules avancés.
- **Écart confirmé :** `engineBusiness.server.ts`, création d’entreprise, lignes 39–91 : le chemin entreprenant peut encore créer un dossier alors que le guide CI n’en prépare pas. Les nouvelles demandes doivent respecter la règle CI ; les dossiers historiques restent intacts.
- **Retour avec preuve :** lignes 210–234 du même fichier : le circuit ancien exige un dossier approuvé et appelle la lecture automatique. Un retour d’inclusion CI sans dossier préparatoire et avec validation de l’équipe doit être conçu séparément.
- **Manquant dans le code inspecté :** profil économique autonome, livre article 31 et registre conditionnel article 32 séparés du journal SYSCOHADA.
- **À adapter sans duplication :** `regulatoryRules.ts`/`regulatoryRules.server.ts` ont déjà une gouvernance de publication ; leurs règles de décisions de société ne décrivent pas encore toutes les modalités d’un régime d’activité individuelle.
- **En attente :** procédure nationale d’entreprenant, organisme, formulaire, seuils, preuves et dates de validité pour chaque pays. Une source de création de société n’est pas une source validant ce statut.
- **Décisions d’activation :** droits du nouveau livre privé, régime applicable et preuve requise. Le Carnet actuel et les abonnements restent inchangés.

## Paiements marchands

- **À conserver :** `payments.functions.ts`, `paymentRequest.ts`, JoonaPay/CinetPay et les fonctions transactionnelles de préparation/finalisation : montants serveur, contrôles d’entreprise, confirmation prestataire, remises et exceptions Carte Jeunes.
- **Écart confirmé :** `engineAdmin.server.ts`, lignes 553–560 : les deux prestataires sont revérifiés mais le retour peut omettre le résultat CinetPay. Correction de compte rendu possible sans changer les paiements.
- **Manquant ou incomplet dans les chemins inspectés :** devis/catalogue versionnés, limitation des tentatives inconnues par commande, événements de webhook durables, reçus marchands numérotés, règlements prestataires, rapprochement bancaire et remboursements à validations distinctes.
- **Ne pas confondre :** revérification du statut d’un paiement et rapprochement bancaire ; reçu lu par OCR et reçu marchand émis ; REFUND_DUE et remboursement exécuté ; conversion indicative d’affichage et encaissement multidevise.
- **Compatibilité :** ne pas remplacer PAID par un nouveau nom d’état sans correspondance, ni modifier la commission actuelle sur paiement confirmé par la nouvelle condition de règlement bancaire sans décision commerciale.
- **En attente :** contrats, capacités et bénéficiaires marchands par pays/devise, prise en charge des remboursements et relevés, recette réelle et restauration de sauvegarde. Aucun agrément n’est déduit du code.

## Fintech captive

Le cadrage interne est dans `docs/FINTECH_CAPTIVE_BOUNDARIES.md`. Aucun laboratoire ni fonctionnalité financière propre n’est créé. Les étapes R&D nécessitent une décision et un environnement séparés.

## Limites de la comparaison

Les résultats décrivent le dépôt de code, pas l’état effectif des tables, fonctions et permissions déployées. Les tests existants ont été lus dans cette comparaison, pas exécutés pour une recette financière complète. Les essais de concurrence, d’isolement réel, de restauration et les paiements fournisseurs restent à organiser avec leur autorisation spécifique.