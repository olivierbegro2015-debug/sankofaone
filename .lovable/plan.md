# Sankofa One V6.2 — Audit et correctifs proposés

Audit fait sans rien modifier, sur tous les modules : paiements, WhatsApp, sécurité, performance, Djeli et voix, fiscalité, dossiers, guichet, partenaires, multi-pays, mode hors connexion, référencement.
**Aucun correctif ne sera appliqué ni publié avant ton accord sur ce plan.**

## Ce qui fonctionne bien (vérifié)
- Accès aux modules et rendez-vous experts : abonnement vérifié **entreprise par entreprise** côté serveur.
- Paiements : montant calculé par le serveur, statut relu auprès de JoonaPay, un paiement confirmé ne peut plus redevenir impayé.
- Preuve officielle : contrôles serveur (empreinte du fichier, source, dates, périmètre pays de l'admin).
- Candidature partenaire : toujours « en attente », jamais de rôle GUDE ou admin attribué par le candidat ; activation après double signature.
- Frais du guichet : aucun double paiement ; listes et exports du guichet limités au périmètre de chacun.
- Toutes les tables ont leurs protections ; rien de privé gardé en clair sur l'appareil ; aucune fausse connexion CEPICI, DGI ou FNE affichée.
- Analyses de sécurité automatiques : aucune alerte, mais elles datent de cet après-midi. Pense à relancer une analyse complète depuis l'onglet Sécurité.

## P0 — Sécurité (à corriger en premier)
1. **Code WhatsApp à la connexion : refus en cas de panne.** Si la base ne répond pas pendant la vérification du second code, la session passe aujourd'hui sans ce code. Correctif : refuser l'accès tant que la vérification n'a pas pu se faire.
   Test : panne simulée → aucun accès et aucun appel à l'IA. Risque de régression : faible.
2. **Guichet : doublons possibles hors périmètre.** Un agent « ses dossiers seulement » peut voir le nom, la référence et le statut d'une personne d'un autre site quand le téléphone correspond. Correctif : hors périmètre, afficher seulement « Doublon possible : vois avec ton superviseur », sans aucun détail.
   Test : 2 sites, 2 agents → aucun détail étranger renvoyé. Risque : faible.
3. **Données réservées aux admins globaux.** Messages WhatsApp reçus, contacts WhatsApp, candidatures partenaires, abonnés à la lettre, statistiques de parcours : un admin limité à un pays peut les lire directement, et la boîte des messages WhatsApp ne demande pas le second code. Correctif : lecture réservée aux admins « ALL » ayant passé le second code.
   Test : admin CI, admin ALL, admin sans second code → seul l'admin ALL vérifié lit. Risque : faible (le back-office passe déjà par le serveur).

## P1 — Fiabilité et exactitude
4. **Alertes WhatsApp payantes** : l'abonnement pris pour l'entreprise A débloque aujourd'hui les alertes de l'entreprise B. Correctif : vérification par entreprise, comme les modules. Test : abonnement PME sur A seulement → aucune alerte Sécuriser/Développer pour B.
5. **WhatsApp : réponses perdues ou en double.** Deux traitements simultanés du même message sont possibles, et une réponse dont l'envoi échoue est perdue. Correctif : un seul traitement à la fois, plus une file des réponses relancée en cas d'échec. Test : message rejoué en parallèle → une seule réponse ; panne simulée → réponse renvoyée.
6. **Parrainage** : le mois offert n'est rattaché à aucune entreprise, il ne débloque donc rien. Correctif : le rattacher à l'entreprise du dernier abonnement payé du parrain. Test : un seul mois offert, sur la bonne entreprise.
7. **Djeli, sources et pays** :
   - ne plus ajouter de références d'office quand la réponse n'en cite aucune ; afficher alors « à vérifier » ;
   - tarifs et démarches CEPICI fournis à l'IA seulement pour la Côte d'Ivoire ;
   - l'analyse de contrat filtre aussi les champs « suggestion » et « clause », pour ne jamais dire « tu peux signer ».
   Tests : question Sénégal/Cameroun sur le CEPICI ; réponse sans source ; verdict caché dans une suggestion.
8. **Comptabilité et échéances** :
   - TVA 18 % appliquée automatiquement seulement en Côte d'Ivoire ; ailleurs, taux à confirmer et pas de calcul automatique ;
   - trésorerie, créances, dettes et capital calculés en cumul, avec les soldes d'ouverture ;
   - rappels fiscaux marqués « à confirmer » tant que la règle n'est pas confirmée par une source officielle.
   Tests : grille de pays ; solde de l'année précédente conservé ; texte du rappel.
9. **CGV** :
   - bail : « enregistrement = 2,5 % des loyers annuels, minimum 25 000 FCFA, timbres en plus ». Le calcul est déjà juste, seule la phrase est fausse ;
   - formalisation : préciser que la CNI seule et les délais 12 h / 1 j / 3 j valent selon le pays, la forme et l'activité (activités réglementées exclues).
   Test : relecture CGV, simulateur et devis ensemble.
10. **Listes admin coupées sans le dire** : candidatures partenaires (200 max) et statistiques (50 000 max). Correctif : pages, plus un message « résultats incomplets » si une limite reste. Test : au-delà du seuil, les totaux sont égaux à ceux de la base.
11. **Annuaire public** : les premiers résultats sont chargés par le serveur, donc visibles par Google et plus rapides. Test : résultats présents dans la page sans JavaScript.

## P2 — Améliorations
12. Paiements :
    - une prise en charge partenaire pour A ne bloque plus le paiement de B ;
    - la relance automatique des paiements en attente ne reste plus coincée sur 50 anciens paiements sans référence.
13. Back-office plus rapide : chaque onglet admin se charge seulement quand on l'ouvre ; QR code chargé à la demande.
14. Erreurs silencieuses rendues visibles avec « Réessayer » : notifications lues, abonnements, liens passeport.
15. Voix Djeli : délai maximum, message clair et repli texte si la voix échoue ; voix de synthèse signalée comme telle.
16. Applications Android/iOS : seule l'adresse www.sankofaone.com est acceptée.
17. Devenir partenaire : 7 catégories (institutionnel, formalisation, juridique, comptable, financier, commercial, technologique) et agences de formalisation visibles selon le pays, sans changer les règles de validation.

## Points à trancher par toi
- **« Dépôt automatique en ligne ou en physique »** s'affiche dans tous les pays, y compris ceux en niveau « Information », comme tu l'as demandé. L'audit signale un risque commercial : dans ces pays, aucun dépôt automatique n'est réellement possible aujourd'hui.
- **Alertes WhatsApp** : aujourd'hui, un compte sans consentement enregistré reçoit quand même les alertes. Faut-il un « oui » explicite avant tout envoi ?

## Non retenu ou reporté
- Une alerte de l'audit sur les droits de modification directe est écartée : vérifiée en base, ces droits sont déjà retirés.
- Gros découpage de fichiers et typage complet du moteur : utiles, mais longs et sans effet visible. Proposés plus tard, étape par étape.
- Points bloqués à l'extérieur, inchangés : clés JoonaPay, Google Maps, WhatsApp Business, accord DGI, comptes des stores, relecture avocat, locuteurs natifs.

## Sauvegarde et retour arrière
- Changements de base uniquement additifs : règles d'accès remplacées, colonnes ou tables ajoutées, aucune donnée effacée. Pour chacun, la règle précédente est notée pour pouvoir la remettre.
- Code : chaque correctif est une étape séparée, réversible depuis l'historique du projet.
- Après chaque étape : les tests existants (1 054) plus un test par règle corrigée, la vérification de l'aperçu, puis l'étape suivante.
- Ordre : P0 (1 → 3), puis P1, puis P2. Aperçu seulement, **publication uniquement sur ta demande**.

## Détails techniques
- P0-1 : `secondStepMissing` (authOtp.server.ts) lève une erreur si une des deux lectures renvoie `error`.
- P0-2 : dans `createCensus` (desk/institution.server.ts), détails des candidats seulement si `inMyScope`, sinon un indicateur opaque.
- P0-3 : migration, nouvelle fonction `is_global_admin()` (has_role admin et admin_scopes = ALL) ; politiques recréées avec `second_step_ok()` sur whatsapp_webhook_events, whatsapp_contacts, whatsapp_events, partner_applications, newsletter_subscribers, funnel_events.
- P1-4 : notify.server.ts filtre les paiements par `business_id`.
- P1-5 : verrou de traitement avec expiration sur l'inbox, plus une table de réponses sortantes (identifiant fournisseur conservé).
- P1-6 : `finalize_sankofa_payment` remplacée de façon additive pour fixer le `business_id` de la récompense.
- P1-7 : assistant.functions.ts (prompt CI conditionnel), aiAnswer.ts, contractReview.ts.
- P1-8 : syscohada.ts (taux par pays, soldes cumulés), fiscal.server.ts (mention « à confirmer »).
- P2-13 : React.lazy pour les onglets d'AdminView.
