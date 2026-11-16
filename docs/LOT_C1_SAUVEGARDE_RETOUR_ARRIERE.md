# Lot C1 — Modifications d'entreprise : sauvegarde et retour arrière

## Ce qui est ajouté (rien d'existant n'est effacé)
- Migration 0087 : tables `corporate_change_requests` et `corporate_events`, fonctions `prepare_corporate_change_payment` et `apply_corporate_change`, nouvelle version de `prepare_sankofa_payment` (ajout du produit `MODIFICATION` à 20 000 FCFA ; les trois prix existants sont identiques).
- Interrupteur `corporate_changes`, coupé par défaut : les dirigeants ne voient rien ; seuls les administrateurs voient l'écran, et l'envoi est refusé par le serveur.
- Écran « Modifier mon entreprise » (Mes dossiers) et onglet « Modifications » (back-office › Au quotidien).

## Retour arrière sans perte
1. Couper l'interrupteur « Modifications d'entreprise en ligne » (back-office › Réglages › Connexions & API) : plus aucune nouvelle demande ni nouveau paiement.
2. Les demandes et l'historique restent en base (jamais effacés, protégés par la base).
3. Si besoin, remettre l'ancienne `prepare_sankofa_payment` (migration 0036) par une nouvelle migration : les paiements `MODIFICATION` déjà enregistrés restent lisibles.

## Essais faits (16 nov. 2026, dans des transactions annulées, rien gardé)
Refusés par la base : saut d'étape, effacement, changement du prix, doublon ouvert, frais du tribunal changés après coup, dépôt sans référence, paiement avant devis, annulation après paiement, fiche sans paiement confirmé, preuve = décision signée, auto-vérification par le demandeur, modification de l'historique ou d'une demande close.
Accepté : devis → paiement 20 000 FCFA (un second clic réutilise le même paiement) → décision → dépôt → preuve vérifiée → fiche (ville) et historique mis à jour.

## 2e type : changement de gérant (16 nov. 2026)
- Aucun changement de base : le type `GERANT` existait déjà dans la table ; seules les règles (corporateChange.ts), le serveur et les écrans sont étendus.
- Le gérant n'est pas une colonne de la fiche : il est inscrit dans l'historique (`manager` ou `co_manager`), la ville n'est pas touchée.
- Retour arrière : retirer `GERANT` de `OPEN_TYPES` ; les demandes déjà faites restent lisibles et suivies jusqu'au bout.
- Essai annulé (rien gardé) : demande → devis → paiement 20 000 FCFA → décision → dépôt → refus sans paiement confirmé, refus d'auto-vérification → fiche (historique « Koffi Yao → Awa TRAORÉ », ville inchangée) ; historique impossible à modifier.

## 3e type : augmentation de capital + actes automatiques (16 nov. 2026)
- Migration 0088 : colonnes `acts_document_ids`, `acts_basis`, `acts_generated_at`, `acts_claimed_at` (ajouts seulement) et nouvelle version du garde-fou : actes seulement après paiement PAYÉ, du même coffre, figés ensuite ; un projet ne peut pas servir de décision signée ni de preuve.
- Actes (corporateActs.ts, version `SANKOFA-ACTES-MODIF-OHADA-2026-11 v1`) : procès-verbal ou décision de l'associé unique, statuts mis à jour, bulletins et liste des souscripteurs (argent), description des apports (biens), acceptation du gérant, lettre de démission. Articles AUSCGIE relus sur le texte : 1, 27, 311, 311-1, 323 à 328, 357 à 365.
- Interrupteur `corporate_changes` ouvert le 16 nov. 2026 sur accord écrit d'Olivier (note dans l'historique des interrupteurs).
- Retour arrière : couper l'interrupteur ; retirer `CAPITAL` de `OPEN_TYPES` ; remettre le garde-fou de 0087 par une nouvelle migration (les colonnes restent, rien n'est effacé).
- Essai annulé (rien gardé) : actes sans paiement refusés, actes d'une autre entreprise refusés, statut « Actes en projet » sans actes refusé, actes changés après coup refusés, projet joint comme décision signée refusé ; après paiement PAYÉ, actes acceptés puis décision signée acceptée.

## Validation par juriste local, accès clients, vente de parts (16 nov. 2026)
- Migration 0089 (ajouts seulement) : droit « acts » pour les relecteurs ; table `act_template_validations` (non modifiable, seul un juriste désigné pour le pays peut écrire) ; colonnes de mandat et `template_fingerprint` sur les demandes ; garde-fou : actes refusés si la dernière décision du juriste sur l'empreinte du modèle n'est pas « validé », devis refusé tant que le mandat n'est pas vérifié, le demandeur ne vérifie jamais son propre mandat.
- Toute modification du texte d'un modèle change son empreinte : la validation précédente ne compte plus.
- Accès : entreprise immatriculée (preuve officielle enregistrée ; administrateurs exemptés), dirigeant ou mandataire avec procuration dans le coffre ; seul le dirigeant paie.
- Vente de parts : AUSCGIE art. 317 à 319 (actes : cession, notification, accord des associés, mise à jour des statuts, attestation de dépôt).
- Retour arrière : retirer `CESSION` de `OPEN_TYPES` ; remettre le garde-fou de 0088 par une nouvelle migration ; rien n'est effacé.
- Essai annulé (rien gardé) : validation par une personne non désignée ou pour un autre pays refusée ; demande sur mandat sans procuration refusée ; devis sans vérification du mandat refusé ; auto-vérification refusée ; actes sans validation du juriste refusés, acceptés après validation ; validation modifiée après coup refusée.

## Changement de nom, mandataire qui paie, juriste local administrateur (16 nov. 2026)
- Migration 0090 (ajouts et nouvelles versions de fonctions, aucune donnée effacée) : `designation_id` devient facultatif sur `act_template_validations` ; sans désignation, seul un administrateur dont le périmètre (`admin_scopes`) couvre le pays peut valider ; `prepare_corporate_change_payment` accepte le mandataire qui a fait la demande et dont le mandat est vérifié (montant = honoraires fixés sur la demande, sans remise) ; déclencheur `corporate_change_apply_name` : le nom de la fiche change seulement au passage à « Fiche mise à jour ».
- Changement de nom : AUSCGIE art. 14, 16, 17, 18 et 358 (actes : procès-verbal ou décision de l'associé unique, article « Dénomination » des statuts, lettre d'information).
- Retour arrière : retirer `NOM` de `OPEN_TYPES` ; supprimer le déclencheur `corporate_change_apply_name` et remettre les fonctions de 0087 et 0089 par une nouvelle migration ; rien n'est effacé.
- Essai annulé (rien gardé) : paiement avant devis refusé ; paiement par un autre membre refusé ; paiement par le mandataire vérifié accepté à 20 000 FCFA sans remise ; validation par un non-administrateur non désigné refusée (Côte d'Ivoire et Sénégal) ; validation par Olivier acceptée ; après la preuve vérifiée, la fiche « TEST Sankofa parcours CI » prenait le nouveau nom.

## Relecture des modèles et changement d'activité (16 nov. 2026)
- Relecture des 5 modèles sur le texte de l'AUSCGIE et de l'AUDCG ; version des actes passée à `SANKOFA-ACTES-MODIF-OHADA-2026-11 v2` (aucun modèle n'était validé, aucune validation perdue). Corrections : nationalité écrite en adjectif ; associé unique = art. 357 qui renvoie aux art. 558 à 561 ; nullité citée seulement aux art. 323 et 326 ; déclaration du gérant selon AUDCG art. 10 et 47 ; inscription modificative dans les 30 jours (AUDCG art. 52) ; art. 322 retiré de la vente de parts ; vente partielle par l'associé unique décidée par les deux associés aux trois quarts ; nouvelle variante d'exemple pour ce cas.
- La validation reste la décision d'Olivier BEGRO (juriste local) : l'IA ne valide jamais un modèle à sa place.
- Migration 0091 (ajout) : déclencheur `corporate_change_apply_activity`, la fiche prend la nouvelle activité au passage à « Fiche mise à jour » (ajout = activité actuelle + nouvelle).
- Retour arrière : retirer `ACTIVITE` de `OPEN_TYPES` ; supprimer le déclencheur par une nouvelle migration ; rien n'est effacé.
- Essai annulé (rien gardé) : la fiche « TEST Sankofa parcours CI » gardait son activité jusqu'à la preuve vérifiée, puis prenait « activité actuelle ; Transport de marchandises par route ».

## Réduction de capital et liste de contrôle du juriste (16 nov. 2026)
- Réduction de capital : AUSCGIE art. 67, 358, 366 à 370 et 311 (pertes ou argent rendu ; baisse de la valeur ou annulation de parts ; 30 jours d'opposition des créanciers avant tout remboursement). Aucune colonne de la fiche ne change : le nouveau capital va dans l'historique après la preuve vérifiée.
- Vente de parts : ajout du cas de refus d'agrément (art. 319 et 320). Aucun modèle n'était validé : aucune validation perdue.
- Migration 0092 (ajout) : colonne facultative `checklist` sur `act_template_validations` ; une validation APPROVED sans liste est refusée par la base.
- Retour arrière : retirer `REDUCTION` de `OPEN_TYPES` ; remettre la fonction `act_template_validations_check` de 0090 par une nouvelle migration (la colonne peut rester) ; rien n'est effacé.
- Essai annulé (rien gardé) : validation sans liste refusée ; avec liste acceptée ; demande de correction sans liste acceptée.

## Lot E — abonnements (16 nov. 2026, migration 0093)

- Ajouts seulement : table `subscription_events` (journal append-only des pauses, reprises, arrêts), fonction `prepare_subscription_upgrade` (supplément TPE → PME plafonné à 10 000 FCFA), `finalize_sankofa_payment` recréée à l'identique de 0084 avec le produit `UPGRADE` compté pour la commission partenaire.
- Retour arrière sans perte : couper dans le back-office les interrupteurs `subscription_plan_change`, `subscription_grace`, `subscription_pause`, `subscription_reminders` (chacun indépendamment). Les lignes déjà écrites restent ; aucune donnée n'est effacée.
- Modèles d'actes : base `SANKOFA-ACTES-MODIF-OHADA-2026-11 v3`, liste `SANKOFA-CONTROLE-ACTES-2026-11 v2` ; les empreintes changent, aucune validation n'existait (0/7). Revenir à la v2 = restaurer `src/one/corporateActs.ts` et `src/one/actChecklist.ts` ; les modèles redeviennent « à valider ».

## Fermeture de l'entreprise (16 nov. 2026)
- Dissolution anticipée des SARL / SARLU CI : AUSCGIE art. 200 4°, 201, 202, 204 à 232, 266 et 384. Plusieurs associés ou associé unique personne : liquidation et liquidateur ; associé unique société : transmission universelle du patrimoine après 30 jours d'opposition. La clôture et la radiation ne sont pas dans ce modèle.
- Aucune migration : la base acceptait déjà `DISSOLUTION`. Après la preuve vérifiée, l'historique reçoit « Situation de l'entreprise » ; aucune colonne de la fiche ne change.
- Les 7 autres modèles gardent leurs empreintes (vérifié avant / après) ; le 8e est « à valider ».
- Retour arrière : retirer `DISSOLUTION` de `OPEN_TYPES` ; rien n'est effacé.

## Fin de la fermeture (16 nov. 2026, migration 0094)
- Clôture de la liquidation et radiation (AUSCGIE art. 201, 205, 216 à 221, 235, 237 à 240, 268) ; associé unique société : demande de radiation seulement. Dettes impayées ou plus de 3 ans : renvoi vers un expert.
- Après une fermeture inscrite, seule « Terminer la fermeture » est possible ; après la radiation, plus aucune modification (règle lifeStage / stageAllows, vérifiée par le serveur). Les faits de la fermeture viennent de la demande inscrite, jamais du navigateur.
- Migration 0094 (ajout) : le type `CLOTURE` est accepté dans `corporate_change_requests` et `act_template_validations`. Aucune donnée touchée.
- Les 8 autres modèles gardent leurs empreintes (vérifié) ; le 9e est « à valider ».
- Retour arrière : retirer `CLOTURE` de `OPEN_TYPES` ; la contrainte élargie peut rester ; rien n'est effacé.

## Fin de la fermeture — propagation (16 nov. 2026)

- Aucune migration, aucune donnée modifiée : l'étape de vie est relue à chaque demande dans les modifications inscrites.
- Retour arrière : retirer l'appel à lifeStages dans engineContext.server.ts, directory.functions.ts et payments.functions.ts ; l'affichage redevient celui d'avant.
