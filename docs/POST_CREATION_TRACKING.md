# Lot 6 — Suivi après création

## Périmètre livré

- Trois démarches distinctes, DGI, IDU et CNPS, pour les dossiers classiques de Côte d’Ivoire après `OFFICIAL_PROOF_RECORDED`.
- L’affichage ne déduit aucune obligation nationale automatiquement. Sans décision enregistrée, l’app affiche « Applicabilité à confirmer » ; une absence d’option fiscale ne devient jamais une non-applicabilité fiscale.
- L’option `dfeRequested` reste celle du dossier : le suivi la montre, sans la modifier ni facturer un service supplémentaire.
- Client : suivi en lecture et téléchargement des pièces conservées. Équipe : étapes en cours, pièce reçue, vérification documentée ou non-applicabilité motivée.
- Le statut `VERIFIED` indique le contrôle de l’équipe, pas une certification, un dépôt ou une réponse automatique de l’administration.
- Les entreprises hors CI et les anciens dossiers d’entreprenant CI ne reçoivent pas ces démarches ivoiriennes. Leurs parcours existants ne sont pas changés.

## Choix de conservation

Les dossiers existants n’ont pas de champs indépendants pour les preuves IDU et CNPS ; le profil fiscal n’est pas une preuve de ces démarches. L’extension est donc additive : `formalization_procedure_events`, sans modification du dossier d’immatriculation ni duplication de son statut.

Les décisions passent par le moteur `sankofaApi`, après rôle administrateur et contrôle du pays. Les nouveaux événements sont append-only ; le prédécesseur empêche une décision concurrente de remplacer une autre. Les étapes déjà décidées ne sont pas réouvertes par ce lot.

Un document doit appartenir à la même entreprise, ne pas être un projet `Formalisation`, et sa lecture doit correspondre à l’empreinte conservée. La vérification exige référence, date non future, source HTTPS et confirmation de l’authenticité. La non-applicabilité exige motif et source, sans numéro officiel fabriqué.

Deux déclencheurs enregistrent les liens certains `record_documents` et la trace dans le journal existant dans la même transaction que l’événement. Les fichiers, les preuves RCCM et les données du dossier restent intacts. Les anciennes pièces restent visibles ; l’inventaire reconnaît la pièce la plus récente de chaque démarche à partir de ses liens explicites, jamais du nom du fichier.

La lecture directe est réservée aux membres avec le contrôle de sécurité existant. Aucun droit d’écriture ou de lecture anonyme n’est ajouté. Aucun nouvel abonnement, paiement, rôle, tâche programmée ou opération externe n’est créé.

## Vérifications

- 54 essais passent : règles des démarches, parcours moteur sur preuves fictives, refus client, périmètre pays, fichiers altérés, demande concurrente, décision terminale et conservation du dossier original ; régressions conformité et inventaire.
- Lovable Cloud : table présente, RLS active, trois déclencheurs présents, lecture anonyme et insertion client refusées par les droits. Aucun événement réel créé.
- Aperçu : compte d’Olivier reconnu ; aucun dossier actuellement à `OFFICIAL_PROOF_RECORDED`. L’essai d’enregistrement réel reste donc non réalisé.
- Écrans exercés avec des exemples uniquement en mémoire : reçu ≠ vérifié, confirmation obligatoire, téléchargement d’un fichier de test sans valeur officielle, lecture client sans bouton de décision, mobile 390 px et cinq langues. Aucune donnée d’exemple n’est intégrée au produit ou conservée en base.
- Aucun problème d’exécution observé lors de ces essais ; dernière compilation automatique : OK. Les deux avertissements de test liés au service de comptes simulé préexistent et ne représentent pas des envois réels.

Le dernier audit approfondi concerne la version avant ces ajouts : aucun finding annoncé, certains scanners plus anciens. Il ne constitue ni un audit d’intrusion ni une analyse approfondie de ce nouveau lot.

## Limites et retour arrière

- Aucun document officiel produit ou accepté par simulation ; les essais ne prouvent pas un accord DGI/CNPS ni une intégration administrative.
- Le profil fiscal et ses validations existantes restent inchangés ; une démarche de suivi n’active pas FNE et ne remplace pas la vérification du profil fiscal.
- Toute correction future d’une étape décidée nécessitera un circuit explicite, sans écrasement de la décision conservée.
- Désactivation sans perte : retirer l’affichage et les deux entrées du moteur dans une version ultérieure, en conservant la table et les fichiers. Ne pas supprimer la table pour revenir à la présentation précédente.
- Un essai réel attend un dossier et l’autorisation spécifique d’Olivier ; aucune publication ni vente ouverte.
- Le lot suivant (documents du Bénin), l’inclusion entrepreneuriale et les paiements marchands attendent chacun leur validation. La fintech captive reste uniquement documentaire.