# Document parsed from: SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx

Sandbox directory for the extracted images: `/tmp/parsed-documents/20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images`. Use the filenames listed below.

## Page 1

**DOSSIER DE CONSULTATION ET DE RÉALISATION**

# **SANKOFA ONE**

## **60 fonctionnalités d’enrichissement**

**Cahier des charges fonctionnel, technique, réglementaire, UX/UI et de recette**

Benchmark panafricain • Côte d’Ivoire pilote • OHADA • Extensions nationales

screenshot:

<table><tr><td>Paramètre</td><td>Référence</td></tr><tr><td>Maîtrise d’ouvrage</td><td>LEGALIS AFRICA / SANKOFA ONE</td></tr><tr><td>Destinataires</td><td>Lovable, CTO, développeurs, QA, référents métier et sécurité</td></tr><tr><td>Référence / version</td><td>CDC-EXT-060 / V1.0 — 4 décembre 2026</td></tr><tr><td>Périmètre</td><td>CRÉER, GÉRER, SÉCURISER, DÉVELOPPER ; DJELI transversal</td></tr><tr><td>Statut</td><td>Projet technique à valider ; ne vaut pas autorisation de mise en production</td></tr><tr><td>Confidentialité</td><td>Diffusion contrôlée aux intervenants autorisés</td></tr></table>

**Décision structurante : enrichir la plateforme existante sans créer de doublons, sans refonte destructrice et sans dépendance obligatoire aux crédits IA.**

Identité graphique : les fichiers originaux « Sankofa Logo (3).jpeg » et « Logo Legalis Africa (4).jpeg » n’ont pas été retrouvés sous ces noms exacts. Aucun logo n’a été recréé ou substitué. La validation graphique finale est en attente de leur transmission.

## Page 2

# 0. Mandat et sommaire

Le document constitue une extension du cahier des charges opérationnel du 30 octobre 2026, du correctif du 26 novembre 2026 et du cahier des charges paiements du 23 novembre 2026. Il conserve les quatre espaces du pitch Expo Day du 4 décembre 2026. Les 60 exigences correspondent au catalogue du benchmark précédent ; elles ne présument ni absence ni présence effective dans la version actuelle.

<table><tr><td>Section</td><td>Contenu</td></tr><tr><td>1–4</td><td>Gouvernance, conformité, architecture, expérience</td></tr><tr><td>5 — CRÉER</td><td>F01 à F15 : formalisation et implantation</td></tr><tr><td>6 — GÉRER</td><td>F16 à F30 : comptabilité, fiscalité, gestion, RH</td></tr><tr><td>7 — SÉCURISER</td><td>F31 à F45 : conformité, contrats, registres, recouvrement</td></tr><tr><td>8 — DÉVELOPPER</td><td>F46 à F60 : financement, marchés, expansion</td></tr><tr><td>9–12</td><td>Données, intégrations, recette, livraison et sources</td></tr></table>

## 0.1. Règles contractuelles

**MUST** Toute exigence formulée « doit » est obligatoire pour la fonction activée. P1 = prioritaire, P2 = enrichissement, P3 = extension ; les GATE réglementaires sont bloquants quelle que soit la priorité.

**Audit avant code** Inventorier écrans, routes, services, tables, migrations, RLS, connecteurs et tests. Pour chaque Fxx : existant conforme / partiel / absent / dépendance externe ; preuves et effort. Réutiliser avant d’ajouter.

**Validation** Le maître d’ouvrage approuve le backlog, le référent national approuve les règles, le CTO approuve architecture et sécurité, QA produit les preuves de recette.

**Non-régression** Aucune suppression de service, changement de prix, migration irréversible ou rupture d’API sans décision écrite et plan de retour.

**Dépendance externe** Une API indisponible ou une habilitation manquante ne bloque pas les autres services : mode manuel documenté, état explicite, désactivation ciblée.

## Page 3

# 1. Moteur réglementaire et Country Packs

Un moteur de règles déterministe indépendant de DJELI doit sélectionner le droit applicable par juridiction, activité, forme, période, régime fiscal, taille, effectif et événement. Un pays peut être actif pour une fonction et non pour une autre.

<table><tr><td>Couche</td><td>Exigences</td></tr><tr><td>OHADA</td><td>AUDCG, AUSCGIE, AUDCIF/SYSCOHADA, SYCEBNL, AUS, AUPSRVE révisé 2023, AUPC, AUSCOOP, arbitrage, médiation, transport routier. Appliquer le Traité et les textes en vigueur dans leur champ.</td></tr><tr><td>National</td><td>Fiscalité, travail, sécurité sociale, formalisation, agréments, preuve électronique, données, marchés publics, investissement, exercice professionnel.</td></tr><tr><td>Communautaire</td><td>UEMOA/UMOA, CEMAC, OAPI, régimes de change et autres textes applicables ; ne pas confondre leurs périmètres.</td></tr><tr><td>Hors OHADA</td><td>Référentiel national propre : pas de transposition automatique des statuts, seuils, plans comptables ou procédures OHADA.</td></tr></table>

**Schéma minimum d’une règle** rule_id, country_code, legal_domain, scope, conditions, effect, source_url, référence/article, effective_from, effective_to, publication_date, priority, exceptions, status, reviewer, approval_date, test_ids, checksum. Valeurs monétaires et arrondis paramétrés ; unités explicites.

**Cycle de publication** Brouillon → revue juridique → revue fiscale/comptable si nécessaire → tests de référence → approbation à quatre yeux → publication datée → surveillance → retrait/remplacement. Conserver anciennes versions et résultats historiques.

**Conflits et lacunes** Évaluer le champ et la hiérarchie des normes ; ne pas choisir automatiquement la norme la plus récente si incompatibilité. Escalader au référent local. Statut « à vérifier » et interdiction d’exécution définitive.

**Pays cibles OHADA** Côte d’Ivoire, Bénin, Burkina Faso, Cameroun, Centrafrique, Comores, Congo, Gabon, Guinée, Guinée-Bissau, Guinée équatoriale, Mali, Niger, RDC, Sénégal, Tchad, Togo. Extension hors OHADA via packs séparés.

**GATE pays/fonction** Textes officiels archivés, tableau de correspondance, tests positifs/négatifs, référent local désigné, conventions et habilitations nécessaires, support et mentions légales validés. Sans cela : information générale seulement.

## Page 4

# 2. Architecture technique et intégration Lovable

Cible indicative, à confirmer par inspection du projet : React/TypeScript, PostgreSQL/Supabase et RLS, fonctions serveur, PWA, éventuel packaging Capacitor ; VPS Hostinger pour services maîtrisés. Ne pas imposer de changement de stack sans analyse d’impact.

drawing: technical diagram placeholder

**Flux de référence** Utilisateur → authentification → contrôle rôle et tenant → validation d’entrée → résolution du Country Pack → règle métier → transaction → événement → notification. Pour opérations externes : état pending, confirmation officielle, rapprochement.

**Exigences API** Schémas OpenAPI, erreurs structurées (code, message, champ, correlation_id), pagination et filtres ; HTTP 401/403/409/422/429 selon cas ; contrôle de concurrence par version ; aucune donnée sensible dans URL ou logs.

**VPS et paiements** Si relais IP fixe exigé par PSP, utiliser relais serveur limité aux endpoints autorisés, authentification service-à-service, rotation secrets et journal sans données de carte. Vérifier conditions contractuelles et sandbox avant prod.



<table><tr><td>Composant</td><td>Prescription</td></tr><tr><td>Interface</td><td>Quatre espaces existants ; composants partagés, responsive, accessible ; routes et navigation existantes préservées.</td></tr><tr><td>Services métier</td><td>API versionnée /api/v1 ; validation serveur ; règles déterministes, orchestrateurs de workflow, documents, ledger, échéances et droits.</td></tr><tr><td>Données</td><td>Une source de vérité par domaine ; organisation/tenant + country_code ; contraintes FK, uniques, journaux append-only et transactions.</td></tr><tr><td>Connecteurs</td><td>Adaptateur par partenaire et pays ; secrets exclusivement serveur ; timeout, retries bornés, idempotency key, circuit breaker et dead-letter queue.</td></tr><tr><td>Événements</td><td>Outbox transactionnelle ; événements documentés avec event_id, tenant_id, actor, correlation_id, version, timestamp ; consommateurs idempotents.</td></tr><tr><td>DJELI</td><td>Interprétation et explication ; tool calls vers services autorisés ; aucune écriture directe en base ; validation humaine ou utilisateur selon criticité.</td></tr><tr><td>Exploitation</td><td>Environnements dev/recette/prod, configuration séparée, migrations versionnées, tests CI, sauvegarde et rollback.</td></tr></table>

## Page 5

# 3. Expérience utilisateur et canaux

**Parcours** Trois profils principaux : informel, porteur de projet, entreprise immatriculée ; diaspora et groupes comme variantes. Accueil orienté tâches ; conserver les quatre menus et un tableau de bord unique.

**Web/mobile** Mobile-first, navigation clavier, WCAG 2.2 AA cible, taille de texte lisible, libellés simples, aide contextuelle et retour clair. FR/EN par défaut, langues supplémentaires uniquement après validation.

**WhatsApp** Compte lié par preuve de possession et vérification renforcée pour opérations sensibles ; menu numéroté, état de conversation, reprise, confirmation ; lien sécurisé pour pièces sensibles ; modèles de messages approuvés et consentement selon politique applicable.

**DJELI** Voix et texte, transcription avec confirmation des champs critiques, réponses sourcées, pas de taux inventés. Français/anglais puis baoulé, malinké, bété, sénoufo et lagni après recette linguistique. Le moteur métier reste accessible sans IA.

**Offline-first** Brouillons locaux minimisés, synchronisation avec identifiants client, conflits visibles, quotas et rétention ; aucune attestation officielle, paiement confirmé ou dépôt simulé hors ligne.

**Documents** Téléchargement PDF/DOCX lorsque pertinent ; affichage « brouillon », « validé interne », « transmis » ou « officiel » selon preuve. Les documents officiels importés restent intègres.

**Accessibilité commerciale** Prix et frais distincts, devis avant paiement, conditions d’abonnement et résiliation claires ; pas de vente forcée. Tarifs de référence : 20 000 FCFA hors frais publics, TPE 5 000/mois, PME 15 000/mois, sous validation commerciale.

## 3.1. Back-office et support

Files de dossiers par état et SLA, filtres pays/agent/risque, attribution, revue à quatre yeux, historique, commentaires internes, messagerie client, traitement des incidents et réclamations. Export limité aux habilitations. Chaque action critique conserve acteur, date et justification.

## Page 6

# 4. Sécurité, confidentialité et qualité de service

**Identités** RBAC par tenant : propriétaire, gestionnaire, opérateur, comptable, juriste, valideur, partenaire, support restreint, administrateur technique. MFA pour accès privilégiés ; moindre privilège, séparation des fonctions, révocation et revue périodique.

**Isolation** RLS et contrôles serveur sur chaque table, bucket et requête. Pas de service_role côté client ; tokens de partage expirants et révocables ; test systématique d'accès croisé.

**Données personnelles** Cartographie des traitements, bases légales, notices, droits des personnes, durées de conservation et gel juridique, contrats sous-traitants et transferts internationaux conformes. Validation des formalités auprès de l'autorité compétente ; minimisation identité, paie et données financières.

**Sécurité applicative** TLS, chiffrement au repos, gestion des clés, secrets rotatifs, rate limits, validation fichiers et antivirus, prévention XSS/CSRF/SQLi/SSRF, journaux sans secrets, revue des dépendances et tests d'intrusion.

**Performance (cibles proposées)** p95 API interne ≤ 500 ms pour lecture standard hors dépendance externe ; chargement initial utile ≤ 3 s sur profil mobile 4G défini en recette ; tests à 100 utilisateurs concurrents puis montée en charge selon mesures. SLO disponibilité mensuelle 99,5 %, à confirmer.

**Continuité (cibles proposées)** RPO ≤ 24 h, RTO ≤ 4 h pour données cœur ; restauration testée avant mise en production et périodiquement ; alertes erreurs, saturation, files en échec, écart de rapprochement et expirations de certificats.

**Audit** Journal append-only des changements sensibles, hash des documents, correlation_id, date UTC + affichage local ; conservation selon règles validées par pays. Export pour audit sans exposer secrets.

**Coûts** Mesurer coût par dossier, requête IA, OCR, SMS/WhatsApp et paiement ; budgets et seuils d'alerte. Préférer règles et modèles locaux pour tâches répétitives ; fallback sans IA.

## Page 7

# 5. CRÉER — Formalisation, constitution et implantation

## F01 | Simulateur de choix du statut juridique

**Priorité / inspiration** P1 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Saisir pays, activité, associés, résidence, CA prévisionnel, capital, responsabilité et besoins de financement ; comparer les statuts éligibles et expliquer avantages, contraintes et pièces.

**Règles et contrôles** AUDCG, AUSCGIE, AUSCOOP et droit national ; ne jamais recommander une forme indisponible ni assimiler l'entreprenant à une société ; validation humaine si cas atypique.

**Données et livrables** Diagnostic versionné, comparatif des formes, motif de recommandation, bouton ouvrir dossier ; simulation_id, answers, rule_version.

**Recette spécifique** Un entrepreneur seul et deux associés obtiennent des options distinctes ; un statut interdit est exclu avec justification ; un pays non validé bloque le résultat définitif.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F02 | Simulateur de coût de formalisation

**Priorité / inspiration** P1 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Calculer frais publics, honoraires, taxes, débours, options et capital séparément ; proposer devis horodaté, validité, détail des inclusions et exclusions.

**Règles et contrôles** Tarifs publics nationaux validés et datés ; capital non assimilé à un frais ; distinguer honoraires et fonds dus aux autorités ; pas de frais inventés.

**Données et livrables** Devis PDF, ventilation par bénéficiaire, total dans devise locale, quote_lines, price_version.

**Recette spécifique** 20 000 FCFA d'honoraires selon offre approuvée plus frais documentés ; tarif expiré déclenche revue ; aucun double comptage du capital.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F03 | Nomenclature nationale des activités

**Priorité / inspiration** P1 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Recherche par mots usuels, synonymes et code officiel ; multi-activité, principale et secondaires ; associer description d'objet social et obligations.

**Règles et contrôles** Nomenclature nationale et restrictions locales ; code officiel conservé ; objet social proposé mais non réputé accepté par le registre.

**Données et livrables** activity_catalog, aliases, company_activity ; fiche d'activité et objet proposé.

**Recette spécifique** Une recherche « vente de vêtements » retrouve les codes validés ; changement de pays retire les codes incompatibles ; activité ambiguë soumise à revue.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 8

# **CRÉER / Spécifications détaillées**

## **F04 | Détection des activités réglementées**

**Priorité / inspiration** P1 • Sidebrief (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Questionnaire secteur, localisation, taille, qualifications, équipements ; distinguer autorisation préalable, postérieure et renouvellement ; créer checklist et échéances.

**Règles et contrôles** Textes sectoriels nationaux, normes communautaires applicables ; aucun agrément présumé ; exceptions et compétence de l'autorité documentées.

**Données et livrables** permit_requirement, gate_status ; fiche risques et demande d'agrément liée à F42.

**Recette spécifique** Une activité réglementée active un verrou d'exploitation ; une activité libre ne crée pas de faux agrément ; texte inconnu escaladé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F05 | Diagnostic de formalisation de l'informel**

**Priorité / inspiration** P1 • Mwakaba (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Mode express, voix ou formulaire ; estimer activité, recettes, dépenses, personnel, localisation et pièces disponibles ; plan de transition progressif et accompagnement guichet.

**Règles et contrôles** Ne pas promettre amnistie fiscale, régularisation automatique ou exonération ; protéger les données ; distinguer constat et avis professionnel.

**Données et livrables** diagnostic, action_plan ; plan d'action, estimation et reprise sans ressaisie.

**Recette spécifique** Un commerçant sans RCCM peut obtenir un plan ; aucun RCCM fictif n'est créé ; reprise du brouillon sur autre canal après authentification.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F06 | Disponibilité de dénomination sociale**

**Priorité / inspiration** P1 • Sidebrief (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Proposer trois noms, normaliser variantes, rechercher via source autorisée ou lien officiel ; enregistrer preuve, délai et réservation le cas échéant.

**Règles et contrôles** AUSCGIE, registre national, propriété intellectuelle ; recherche indicative distincte de réservation et dépôt de marque.

**Données et livrables** name_check, reservation_reference ; statut non vérifié/disponible indicatif/réservé/refusé.

**Recette spécifique** Nom proche génère alerte ; sans API le statut demeure non vérifié ; réservation exige preuve officielle.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 9

# CRÉER / Spécifications détaillées

## F07 | Génération dynamique des actes constitutifs

**Priorité / inspiration** P1 • Legalplus (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Générer statuts, décisions, mandats, listes et déclarations selon forme et profil ; contrôles capital/apports, signatures, pouvoirs et pièces ; édition versionnée.

**Règles et contrôles** AUSCGIE/AUDCG/AUSCOOP, formalités nationales ; modèles approuvés par juriste, variantes par pays ; noter exigences notariales, acte authentique ou sous seing privé.

**Données et livrables** template_version, document_revision, approver ; DOCX/PDF, dossier de constitution et historique.

**Recette spécifique** Parts/apports incohérents bloqués ; modèle non approuvé indisponible ; modification avant signature produit une nouvelle version.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F08 | Signature électronique et validation

**Priorité / inspiration** P2 • Legalplus (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Définir signataires, ordre, mandat, consentement ; choisir niveau de signature admissible ; vérification identité, preuve, horodatage et archivage.

**Règles et contrôles** Loi nationale sur transactions électroniques, exigences de forme et prestataires autorisés ; signature simple non assimilée à acte authentique.

**Données et livrables** signature_envelope, evidence_hash, certificate_ref ; dossier de preuve et statut de signature.

**Recette spécifique** Document modifié invalide le circuit ; signataire sans mandat bloqué ; indisponibilité prestataire autorise circuit manuel conforme sans faux cachet.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F09 | Formalisation à distance et diaspora

**Priorité / inspiration** P1 • CreateInAfrica (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Collecter résidence, nationalité, pièces, mandat, bénéficiaires effectifs et exigences de traduction/légalisation ; rendez-vous distant et dépôt via mandataire habilité.

**Règles et contrôles** Investissement étranger, change, KYC selon rôle légal, documents étrangers, restrictions sectorielles ; consentement et transfert de données licite.

**Données et livrables** remote_case, mandate, document_check ; dossier et suivi des pièces.

**Recette spécifique** Passeport expiré signalé ; pays nécessitant représentant local impose contrôle ; aucune soumission sans mandat valide.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 10

# **CRÉER / Spécifications détaillées**

## **F10 | Domiciliation et siège social**

**Priorité / inspiration** P2 • Legalstart Tunisie (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Choisir adresse propre, bail ou partenaire ; vérifier disponibilité, justificatifs, échéance ; devis et contrat, suivi du courrier avec autorisation.

**Règles et contrôles** Droit national de domiciliation, bail à usage professionnel OHADA le cas échéant ; partenaires habilités ; aucune adresse fictive.

**Données et livrables** address_record, lease, domicile_contract ; échéances et preuves d'occupation.

**Recette spécifique** Adresse non justifiée bloque validation ; contrat expiré déclenche alerte ; adresse publique limitée aux informations légalement publiables.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F11 | Filiales, succursales et bureaux de représentation**

**Priorité / inspiration** P2 • Norebase (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Choisir entité mère, pays d'accueil et structure ; comparer responsabilité, capital, fiscalité et obligations de transformation ; constituer dossier distinct lié au groupe.

**Règles et contrôles** AUSCGIE pour États parties ; règles nationales sur établissements étrangers, fiscalité et change ; vérifier régime des succursales et dérogations.

**Données et livrables** group_entity, ownership_edge, establishment_case ; organigramme et dossier.

**Recette spécifique** Succursale non confondue avec filiale ; échéance de transformation applicable calculée à partir de source ; accès distinct par entité.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F12 | Ouverture de compte professionnel**

**Priorité / inspiration** P2 • Sidebrief (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Comparer offres partenaires, réunir documents, consentement explicite, transmettre le dossier via canal sécurisé et suivre réponse.

**Règles et contrôles** Réglementation bancaire, identification, AML/CFT selon obligations de chaque acteur ; banque seule décisionnaire ; pas de collecte d'identifiants bancaires sensibles.

**Données et livrables** bank_application, consent, partner_ref ; dossier exportable et statut.

**Recette spécifique** Refus banque affiché sans création de compte ; retrait consentement stoppe partage futur ; dossier incomplet détecté.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 11

# **CRÉER / Spécifications détaillées**

## **F13 | Protection du nom et dépôt de marque**

**Priorité / inspiration** P2 • Hekouky (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Recherche indicative, choix territoire, classes de Nice, titulaire, libellés et mandat ; devis, dépôt habilité et renouvellement relié à F43.

**Règles et contrôles** Accord de Bangui si OAPI, autres offices nationaux/régionaux selon territoire ; disponibilité RCCM distincte de protection de marque.

**Données et livrables** ip_asset, class_list, filing_ref ; dossier et échéancier.

**Recette spécifique** Classe absente bloque dépôt ; recherche sans accès officiel signalée ; marque déposée n'est pas affichée enregistrée sans certificat.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F14 | Suivi de dossier et justificatifs**

**Priorité / inspiration** P1 • CreateInAfrica (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Workflow brouillon, soumis, contrôle, à compléter, validé interne, paiement confirmé, transmis, en traitement, décision, livré ; journal, SLA interne et notifications.

**Règles et contrôles** Distinguer validation interne et décision publique ; preuve de dépôt et numéro officiel obligatoires pour états correspondants ; recours et correction tracés.

**Données et livrables** case, case_event, receipt, document ; tableau de bord client et back-office.

**Recette spécifique** Impossible de passer à immatriculé sans justificatif ; webhook dupliqué sans doublon ; rejet réouvre seulement les étapes requises.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F15 | Identité visuelle et présence numérique**

**Priorité / inspiration** P3 • Promillys (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Brief, choix prestations, contrôle des droits, validation client, livraison fichiers et mini-site optionnel ; annuaire et liens de contact.

**Règles et contrôles** Propriété intellectuelle, consentement à publication, protection des données et clauses de cession ; aucun logo tiers copié.

**Données et livrables** brand_brief, asset_license, delivery ; kit graphique et URL si activée.

**Recette spécifique** Publication exige consentement ; fichiers sans droits bloqués ; modification du brief versionnée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 12

# 6. GÉRER — Gestion, comptabilité, fiscalité et RH

## F16 | Comptabilité simplifiée microentreprises

**Priorité / inspiration** P1 • Omamori (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Saisie recettes/dépenses, espèces/banque/mobile money, justificatifs, créances et dettes selon régime ; synthèse quotidienne et mensuelle ; bascule contrôlée vers comptabilité complète.

**Règles et contrôles** AUDCIF/SMT selon critères d'éligibilité validés ; conserver preuves et distinguer trésorerie et résultat ; régime national fiscal indépendant du régime comptable.

**Données et livrables** cash_event, receipt, regime_assessment ; livre de trésorerie et rapports applicables.

**Recette spécifique** Vente à crédit n'est pas encaissée ; doublon mobile money détecté ; dépassement du seuil validé déclenche revue.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F17 | Comptabilité générale SYSCOHADA

**Priorité / inspiration** P1 • Omamori (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Plan de comptes versionné, journaux, écritures, lettrage, immobilisations, stocks, provisions, inventaire, clôture et états financiers adaptés ; export contrôlé.

**Règles et contrôles** AUDCIF et SYSCOHADA révisé, SYCEBNL ou référentiel sectoriel si applicable ; partie double, intangibilité des écritures validées, contrôles de clôture.

**Données et livrables** ledger, journal_entry, journal_line, fiscal_period, asset ; balance, grand livre, états et piste d'audit.

**Recette spécifique** Débit différent crédit rejeté ; période clôturée verrouillée ; correction par contrepassation ; bilan équilibré et rapprochement état/journal.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F18 | Facturation électronique normalisée

**Priorité / inspiration** P1 • Qonta / SoftBook (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Devis → facture/avoir ; adapter par pays ; transmission API depuis serveur, file d'attente, identifiant fiscal officiel, QR/code si renvoyé, stockage réponse et rapprochement.

**Règles et contrôles** DGI/FNE en CI : procédure et agrément/interfacing applicable ; règles de taxes, mentions, numérotation ; hors connexion brouillon seulement lorsque validation fiscale requise.

**Données et livrables** invoice, tax_line, fiscal_submission, credit_note ; preuve FNE et écritures F17.

**Recette spécifique** Réponse API rejetée ne produit pas une facture certifiée ; retry idempotent ; avoir référence original ; mode test identifié.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 13

# GÉRER / Spécifications détaillées

## F19 | Caisse et point de vente

**Priorité / inspiration** P1 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Articles, prix, réductions, panier, modes de paiement, ouverture/clôture de caisse, écarts et reçus ; retour et annulation supervisés.

**Règles et contrôles** Facturation et règles fiscales nationales ; séparer vente, paiement, rendu monnaie et remboursement ; traçabilité des annulations.

**Données et livrables** pos_session, sale, tender, cash_count ; journal de caisse et synthèse.

**Recette spécifique** Deux paiements partiels soldent une vente une seule fois ; écart de caisse enregistré ; vendeur ne peut effacer vente validée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F20 | Stocks, inventaires et codes-barres

**Priorité / inspiration** P2 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Catalogue, unités, entrepôts, lots, mouvements, transferts, seuils de réapprovisionnement, inventaires et écarts ; valorisation selon méthode approuvée.

**Règles et contrôles** AUDCIF/SYSCOHADA, règles sanitaires/sectorielles et TVA nationale ; traçabilité et cohérence comptable.

**Données et livrables** item, stock_movement, lot, count, valuation ; inventaire et alertes.

**Recette spécifique** Sortie supérieure au stock bloquée ou autorisée selon politique ; transfert atomique ; écarts approuvés puis comptabilisés.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F21 | Rapprochement bancaire

**Priorité / inspiration** P2 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Importer CSV/format bancaire ou API autorisée ; normaliser, suggérer rapprochements par date/montant/référence ; validation humaine et gestion des exceptions.

**Règles et contrôles** Confidentialité, autorisation d'accès bancaire, règlementation locale et audit ; pas de mots de passe de banque stockés.

**Données et livrables** bank_statement, bank_line, reconciliation ; état de rapprochement et non-lettrés.

**Recette spécifique** Import répété dédoublonné ; montant ambigu reste à valider ; solde rapproché concorde avec relevé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 14

# GÉRER / Spécifications détaillées

## F22 | Rapprochement Mobile Money

**Priorité / inspiration** P1 • Kopo Kopo (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Importer transactions prestataire ou justificatifs ; rapprocher vente, frais, commissions, remboursements et versements ; gérer statuts pending/success/failed/reversed.

**Règles et contrôles** Réglementation paiements UMOA/CEMAC et locale ; PSP habilités ; webhook signé ; jamais de détention de fonds tiers non autorisée.

**Données et livrables** payment_event, settlement, reconciliation ; écritures et écarts.

**Recette spécifique** Notification dupliquée ne crée qu'un paiement ; transaction annulée génère correction ; différence frais/versement justifiée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F23 | Capture de pièces comptables et OCR

**Priorité / inspiration** P2 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Photographier ou téléverser ; scanner sécurité, extraire fournisseur, date, montants et taxes ; score de confiance, correction puis validation ; saisie manuelle de secours.

**Règles et contrôles** Données personnelles, preuve, archivage et déductibilité fiscale ; OCR ne garantit ni authenticité ni droit à déduction.

**Données et livrables** receipt, extraction, validation ; pièce liée à écriture et historique.

**Recette spécifique** Image illisible demande reprise ; total incohérent impose contrôle ; aucune écriture finale sans validation configurée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F24 | Achats, fournisseurs et commandes

**Priorité / inspiration** P2 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Demande d'achat, commande, réception, facture fournisseur, rapprochement trois pièces, paiement et suivi dettes ; seuils d'approbation.

**Règles et contrôles** Droit commercial, fiscalité nationale, règles internes de délégation ; séparation achat/paiement ; retenues si applicables.

**Données et livrables** supplier, purchase_order, goods_receipt, payable ; échéancier et écarts.

**Recette spécifique** Quantité reçue inférieure signalée ; facture dupliquée bloquée ; approbateur habilité requis au-delà du seuil.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 15

# GÉRER / Spécifications détaillées

## F25 | RH, congés, absences et contrats

**Priorité / inspiration** P2 • Workpay (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Dossier salarié, contrat, période d'essai, heures, congés, absences, échéances et documents de sortie ; portail salarié limité.

**Règles et contrôles** Code du travail, conventions collectives, données sensibles, règles locales de congés et rupture ; pas de décision de licenciement automatisée.

**Données et livrables** employee, employment_contract, leave_event ; contrats, calendrier et dossiers RH.

**Recette spécifique** Solde congé calculé selon règle nationale ; accès salarié limité à son dossier ; contrat expirant génère alerte.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F26 | Paie et cotisations sociales

**Priorité / inspiration** P1 • Workpay (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Collecter salaire, primes, heures, absences, retenues et avantages ; calcul brut/net, cotisations, impôt, bulletin, journal de paie et virement préparé.

**Règles et contrôles** Code du travail, impôts et sécurité sociale nationaux ; taux, plafonds, arrondis et dates versionnés ; paiement et déclarations soumis à autorisation.

**Données et livrables** payroll_run, payslip, contribution, tax_withholding ; bulletins et fichiers déclaratifs.

**Recette spécifique** Cas de paie de référence approuvé reproduit au centime/unité légale ; taux périmé bloque ; paie verrouillée corrigée par régularisation.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F27 | Déclarations fiscales et sociales

**Priorité / inspiration** P1 • SoftBook (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Déterminer obligations par profil, préremplir à partir de données validées, contrôler, soumettre si interface autorisée ou exporter ; suivre accusés, paiement et corrections.

**Règles et contrôles** CGI, annexes fiscales, sécurité sociale et conventions nationales ; distinguer estimation, déclaration déposée et paiement ; dates légales vérifiées.

**Données et livrables** tax_return, social_return, submission_receipt, obligation ; dossiers et échéancier.

**Recette spécifique** Une déclaration sans accusé n'est pas marquée déposée ; données manquantes empêchent envoi ; correction conserve original.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 16

# GÉRER / Spécifications détaillées

## F28 | Multisociété, multiétablissement, multidevise

**Priorité / inspiration** P2 • SoftBook (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Sélecteur entité/établissement, permissions, devises transaction et comptable, taux daté, conversion, écarts de change et reporting groupe.

**Règles et contrôles** AUDCIF et droit national, change UEMOA/CEMAC ou autre ; consolidation selon critères légaux et éliminations ; pas de mélange des livres.

**Données et livrables** organization, branch, fx_rate, consolidation_mapping ; rapports par entité et groupe.

**Recette spécifique** Accès entité A ne révèle pas B ; conversion reproductible au taux historique ; reporting consolidé n'altère pas livres statutaires.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F29 | CRM et relances commerciales

**Priorité / inspiration** P2 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Prospects, contacts, opportunités, devis, factures, relances, consentements marketing, segmentation et pipeline ; lien aux ventes.

**Règles et contrôles** Protection des données, prospection et désinscription ; confidentialité et autorisations de contact ; éviter le spam.

**Données et livrables** contact, opportunity, communication_preference ; pipeline et historique.

**Recette spécifique** Désinscription bloque relances marketing ; conversion prospect-client sans doublon ; accès par rôle.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F30 | Hors connexion et synchronisation

**Priorité / inspiration** P1 • Omamori (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** PWA/mobile : cache minimal, brouillons chiffrés, file d'opérations, reprise réseau, conflits et états visibles ; aucun dépôt public ni paiement hors ligne simulé.

**Règles et contrôles** Protection données, sécurité des appareils, preuve fiscale et intégrité comptable ; données sensibles limitées ; expiration/revocation sessions.

**Données et livrables** offline_operation, sync_cursor, conflict ; journal de synchronisation.

**Recette spécifique** Deux appareils modifiant même brouillon déclenchent conflit ; retry sans doublon ; déconnexion efface données sensibles autorisées localement.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 17

# 7. SÉCURISER — Conformité, juridique et protection

## F31 | Moteur de conformité réglementaire

**Priorité / inspiration** P1 • Norebase (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Évaluer profil, obligations, preuves, événements et risques ; règles versionnées, simulations à date donnée, explications et revue experte.

**Règles et contrôles** Traité OHADA et AU applicables ; droit national et régional ; toute règle sans source ou approbation reste inactive ; pas d'attestation officielle.

**Données et livrables** rule, rule_version, assessment, compliance_finding ; rapport sourcé et actions.

**Recette spécifique** Changement de règle n'altère pas historique ; donnée manquante donne non évalué ; pays non validé désactive résultat définitif.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F32 | Calendrier des obligations

**Priorité / inspiration** P1 • Sidebrief (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Calculer échéances depuis événements, exercice, statut fiscal, effectif et fréquence ; assigner responsables, alertes, preuve et escalade.

**Règles et contrôles** Délais nationaux, AU, jours non ouvrés selon règle spécifique ; aucune généralisation d'un report au jour ouvré.

**Données et livrables** obligation_instance, reminder, completion_evidence ; calendrier et ICS exportable.

**Recette spécifique** Date de clôture différente modifie échéance ; report légal sourcé appliqué ; tâche complète exige preuve si requise.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F33 | Registre des bénéficiaires effectifs

**Priorité / inspiration** P1 • SwiftReg (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Identifier chaîne de contrôle direct/indirect, pourcentages, autres moyens de contrôle et justificatifs ; valider, historiser, préparer déclaration officielle.

**Règles et contrôles** Textes nationaux et AML/CFT communautaires applicables ; seuils et délais spécifiques ; accès strictement restreint.

**Données et livrables** beneficial_owner, ownership_edge, declaration_ref ; registre interne et dossier de dépôt.

**Recette spécifique** Chaîne indirecte calculée et vérifiée ; seuil local configurable ; absence d'information signalée, pas de personne inventée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 18

# **SÉCURISER / Spécifications détaillées**

## **F34 | Registres associés, actionnaires et titres**

**Priorité / inspiration** P1 • Nirvana (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Capital, catégories, titres, libération, transferts, droits et dates ; registre nominatif et historique ; contrôle des agréments et formalités.

**Règles et contrôles** AUSCGIE, statuts, pactes et règles nationales ; respecter droits particuliers et conditions de cession ; pas de modification rétroactive silencieuse.

**Données et livrables** share_class, security_holding, transfer, register_snapshot ; registre et cap table légale.

**Recette spécifique** Somme titres = capital représenté ; cession sans agrément requis bloquée ; état à date historique reconstituable.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F35 | Assemblées et approbation des comptes**

**Priorité / inspiration** P1 • Nirvana (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Préparer convocations, ordre du jour, participants, procurations, quorum, votes, résolutions, PV, approbation et formalités.

**Règles et contrôles** AUSCGIE selon forme, statuts et exceptions ; calendrier local, pouvoirs et modes de consultation admissibles ; expert valide cas litigieux.

**Données et livrables** meeting, attendance, vote, resolution ; convocations, PV et dossier.

**Recette spécifique** Quorum insuffisant empêche décision valide affichée ; mandat expiré rejeté ; PV conserve version des documents examinés.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F36 | Modifications statutaires**

**Priorité / inspiration** P1 • Legalplus (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Changer siège, objet, dirigeants, capital, associés, dénomination ; identifier décisions, preuves, statuts mis à jour, publicité et dépôt.

**Règles et contrôles** AUSCGIE/AUDCG, statuts et règles du registre ; événements déclenchant obligations fiscales/sociales et BE.

**Données et livrables** corporate_change, approval, filing ; actes et statut avant/après.

**Recette spécifique** Modification non approuvée n'écrase pas données officielles ; refus de greffe journalisé ; déclencheurs F32/F33 créés.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 19

# SÉCURISER / Spécifications détaillées

## F37 | Coffre-fort documentaire

**Priorité / inspiration** P1 • Sidebrief (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Arborescence par entité, catégories, métadonnées, version, téléchargement sécurisé, partage expirant, contrôle antivirus et rétention.

**Règles et contrôles** Protection données, secret professionnel, conservation légale, localisation/transferts ; stockage chiffré ; gel juridique si contentieux.

**Données et livrables** document, revision, access_grant, retention_policy ; export et journal.

**Recette spécifique** Lien expiré inutilisable ; accès inter-tenant refusé ; fichier malveillant en quarantaine ; suppression sous gel interdite.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F38 | Génération et contrôle des contrats

**Priorité / inspiration** P1 • Legalplus (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Bibliothèque par pays et secteur, questionnaire clauses, comparaison versions, détection risques, approbation et signature F08 ; modèles FR/EN validés.

**Règles et contrôles** AUDCG, AUSCGIE, AUS, AUCTMR selon contrat et droit national des obligations/travail ; modèles non substituts à conseil personnalisé.

**Données et livrables** contract, clause_version, risk_flag ; document, note de revue et historique.

**Recette spécifique** Clause obligatoire absente bloque validation ; conflit de clauses signalé ; choix de droit étranger escaladé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F39 | Audit intégré juridique fiscal comptable social

**Priorité / inspiration** P2 • Accountable Africa (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Collecter preuves, référentiel applicable, checklist, tests, échantillons, constat et remédiation ; assigner actions, vérifier clôture.

**Règles et contrôles** Normes professionnelles et habilitations ; distinction diagnostic interne/audit légal ; secret et indépendance selon mission.

**Données et livrables** audit_engagement, finding, remediation ; rapport de contrôle, plan d'action.

**Recette spécifique** Constat sans preuve classé à confirmer ; seule personne habilitée signe rapport réglementé ; clôture exige preuve.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 20

# SÉCURISER / Spécifications détaillées

## F40 | Recouvrement amiable et préparation judiciaire

**Priorité / inspiration** P2 • Legafrik (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Détecter créance échue, vérifier contrat/facture et paiement, relances proportionnées, mise en demeure, échéancier, dossier pour professionnel habilité.

**Règles et contrôles** AUPSRVE révisé 2023, droit national de prescription, compétence et protection données ; ne pas lancer saisie ni procédure judiciaire automatiquement.

**Données et livrables** receivable_case, demand_notice, repayment_plan ; dossier et suivi comptable.

**Recette spécifique** Créance contestée suspend automatisme ; relance stoppe si payée ; procédure judiciaire exige validation et mandat.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F41 | Sûretés et garanties

**Priorité / inspiration** P2 • Adaptation OHADA (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Cataloguer caution, nantissement, gage, hypothèque, garanties ; identifier biens, rang, montant, échéance, formalités et mainlevée.

**Règles et contrôles** Acte uniforme sur les sûretés, registres fonciers et formalités nationales ; rang et opposabilité non présumés ; professionnel habilité si requis.

**Données et livrables** security_interest, collateral, registration_evidence ; dossier et alertes.

**Recette spécifique** Absence de publicité requise entraîne statut non confirmé ; garantie expirée signalée ; mainlevée conserve historique.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F42 | Licences, agréments et autorisations

**Priorité / inspiration** P1 • Legafrik (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Catalogue sectoriel par pays, checklist, dossier, frais, mandat, suivi, expiration et renouvellement ; relier F04 et conformité F31.

**Règles et contrôles** Textes sectoriels nationaux/communautaires, compétence des autorités ; aucune exploitation déclarée autorisée sans preuve.

**Données et livrables** permit, permit_application, renewal ; registre et alertes.

**Recette spécifique** Agrément suspendu déclenche alerte critique ; absence d’API renvoie parcours manuel ; pièce expirée empêche validation.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 21

# **SÉCURISER / Spécifications détaillées**

## **F43 | Surveillance et renouvellement des marques**

**Priorité / inspiration** P2 • Hekouky (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Suivre marques, territoires, classes, dates, échéances de renouvellement et opposition ; surveillance via sources autorisées et mandat.

**Règles et contrôles** OAPI/ARIPO selon titre et territoire, droit national et délais officiels ; recherche non exhaustive signalée.

**Données et livrables** ip_watch, renewal_case, alert ; portefeuille et dossier de renouvellement.

**Recette spécifique** Échéance calculée selon office ; conflit marque notifié sans conclure contrefaçon ; preuve de renouvellement requise.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F44 | Vérification sécurisée des documents**

**Priorité / inspiration** P2 • Africa Documents (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** QR/lien révocable, hash, statut, origine et journal ; vérifier auprès d'une source officielle si disponible ; limiter données exposées.

**Règles et contrôles** Droit national de preuve, protection données, signature électronique ; hash atteste intégrité seulement, pas authenticité juridique.

**Données et livrables** verification_token, hash, authority_check ; page de vérification et preuve.

**Recette spécifique** Document modifié échoue au contrôle hash ; token révoqué inaccessible ; absence de source affiche authenticité non vérifiée.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## **F45 | Cessation, dissolution, liquidation, radiation**

**Priorité / inspiration** P2 • Norebase (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Identifier mode de cessation, solvabilité, décisions, liquidateur, inventaire, créanciers, fiscal/social, comptes et formalités finales ; archiver accès en lecture.

**Règles et contrôles** AUSCGIE, AUPC, AUDCG et lois nationales ; distinguer liquidation amiable et procédures collectives ; expert obligatoire si insolvabilité.

**Données et livrables** closure_case, liquidator, closure_filing ; dossier et registre de clôture.

**Recette spécifique** Dette/insolvabilité déclenche revue AUPC ; radiation seulement avec preuve ; historique comptable non supprimé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 22

# 8. DÉVELOPPER — Financement, marchés et croissance

## F46 | Diagnostic de bancabilité

**Priorité / inspiration** P1 • Kopo Kopo / FundingHub (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Score explicable à partir de formalisation, preuves, comptabilité, flux, dettes et complétude ; plan d'amélioration et simulation ; consentement au partage.

**Règles et contrôles** Règlementation crédit, données, non-discrimination et secret ; pas de score de crédit officiel ni garantie de financement ; traitement des données manquantes.

**Données et livrables** bankability_assessment, factor, rule_version ; score, facteurs et plan.

**Recette spécifique** Données manquantes marquées non évaluées ; score reproductible ; utilisateur peut rectifier et demander revue.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F47 | Comparateur de financements

**Priorité / inspiration** P2 • FundingHub (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Catalogue partenaires habilités, conditions, devise, durée, coûts, garanties, frais, critères et date ; filtre et comparaison transparente.

**Règles et contrôles** Règles locales d'intermédiation, publicité crédit, taux et change ; rémunération de référencement divulguée ; pas de promesse.

**Données et livrables** finance_offer, eligibility_result, referral ; tableau comparatif et lien partenaire.

**Recette spécifique** Offre expirée masquée ; coût total calculé avec hypothèses ; aucune demande transmise sans consentement.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F48 | Dossier numérique de financement

**Priorité / inspiration** P1 • Mwakaba (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Collecter besoin, KYC selon rôle, états financiers, attestations, projections et garanties ; checklist partenaire, validation, consentement, transmission sécurisée et suivi.

**Règles et contrôles** Protection données, secret bancaire, AML/CFT et règles de financement ; partenaire décide ; aucune donnée superflue.

**Données et livrables** funding_case, evidence_bundle, sharing_consent ; dossier exportable et statut.

**Recette spécifique** Dossier incomplet ne peut être soumis ; accès partenaire limité et expirant ; refus enregistré sans modifier données source.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 23

# DÉVELOPPER / Spécifications détaillées

## F49 | Générateur de business plans

**Priorité / inspiration** P1 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Questionnaire projet, marché, équipe, offre, stratégie et risques ; hypothèses chiffrées intégrées à F50, édition et export Word/PDF ; IA facultative.

**Règles et contrôles** Données financières traçables, fiscalité nationale, hypothèses explicites ; pas de chiffres de marché inventés ni garantie de résultat.

**Données et livrables** business_plan, assumption, version ; document et sources.

**Recette spécifique** Modification du CA répercute projections ; chiffres non sourcés identifiés hypothèses ; génération sans IA disponible.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F50 | Prévisions financières

**Priorité / inspiration** P2 • Qonta (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Prévisions mensuelles CA, coûts, BFR, investissements, dettes, taxes et trésorerie ; scénarios, seuil de rentabilité et export tableur.

**Règles et contrôles** SYSCOHADA ou référentiel local pour structure comptable ; distinguer prévision/statutaire ; taux et impôts versionnés.

**Données et livrables** forecast, scenario, assumption, projected_statement ; flux et états prévisionnels.

**Recette spécifique** Variation prix/volume recalcule CA ; trésorerie négative alertée ; équilibre des projections testé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F51 | Veille appels d'offres

**Priorité / inspiration** P1 • Company Partners (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Collecter avis depuis sources autorisées, dédoublonner, classifier secteur/pays, échéance, montant si publié et lien ; alertes personnalisées.

**Règles et contrôles** Code des marchés publics, conditions de réutilisation des sources, confidentialité ; ne pas aspirer données interdites.

**Données et livrables** tender, source, alert_subscription ; tableau d'opportunités et source officielle.

**Recette spécifique** Avis rectifié met à jour date et version ; marché expiré marqué ; pas de montant inventé.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 24

# DÉVELOPPER / Spécifications détaillées

## F52 | Diagnostic d'éligibilité appels d'offres

**Priorité / inspiration** P1 • Company Partners (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Lire exigences du dossier, comparer aux preuves et capacités de l'entreprise ; matrice obligatoire/facultatif, écarts et échéances.

**Règles et contrôles** Droit national des marchés publics, dossier de consultation, critères spécifiques ; résultat indicatif ; aucune admission garantie.

**Données et livrables** tender_requirement, eligibility_check ; checklist d'éligibilité motivée.

**Recette spécifique** Pièce obligatoire manquante signalée ; critères inconnus restent à vérifier ; aucune fausse attestation.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F53 | Génération dossier administratif de soumission

**Priorité / inspiration** P2 • Company Partners (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Assembler pièces valides, formulaires, pouvoirs, déclarations et références ; nomenclature, pagination, contrôle final, export et dépôt autorisé uniquement.

**Règles et contrôles** Règles de commande publique et signature ; pas de faux documents, altération de certificats ni soumission sans mandat.

**Données et livrables** bid_package, bid_document, approval ; archive et dossier exportable.

**Recette spécifique** Document expiré exclu avec alerte ; signature requise vérifiée ; aucun dépôt automatique non autorisé.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F54 | Financement de commandes et marchés

**Priorité / inspiration** P3 • FundingHub (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Importer bon de commande ou marché, vérifier donneur d'ordre, montant, durée et coûts ; calculer besoin, présenter partenaires, suivre décaissement et remboursement déclaré.

**Règles et contrôles** Règlementation crédit, cession de créances et marchés ; vérifier possibilité de nantissement/cession ; partenaire habilité seul prêteur.

**Données et livrables** order_finance_case, contract_evidence, referral ; dossier de financement.

**Recette spécifique** Contrat non vérifié reste en revue ; coût présenté sans garantie ; aucun décaissement exécuté par SANKOFA sans habilitation.

**Condition de livraison** Audit de l'existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 25

# DÉVELOPPER / Spécifications détaillées

## F55 | Financement fondé sur les ventes numériques

**Priorité / inspiration** P3 • Kopo Kopo (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Agrégation autorisée des ventes et règlements, saisonnalité, retours, frais et prévisions ; préparer historique vérifiable et offres partenaire.

**Règles et contrôles** Crédit, données personnelles, consentement et transparence ; pas d'octroi autonome ni prélèvement non autorisé.

**Données et livrables** sales_history_snapshot, finance_referral ; dossier de flux et suivi.

**Recette spécifique** Remboursements réduisent flux net ; consentement absent bloque partage ; décision partenaire distincte du score.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F56 | Annuaire vérifié de professionnels

**Priorité / inspiration** P2 • UpGrowth (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Inscription, qualifications, pays, spécialité, statut habilitation, pièces et date de contrôle ; recherche, prise de contact, signalement et revue.

**Règles et contrôles** Professions réglementées, déontologie, règles de publicité, données personnelles et commissions ; statut vérifié seulement sur preuve.

**Données et livrables** professional_profile, credential, verification_event ; annuaire et demandes.

**Recette spécifique** Habilitation expirée retire badge vérifié ; avis modérés ; coordonnées non publiques sans consentement approprié.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F57 | Connexion CGA et structures d'accompagnement

**Priorité / inspiration** P2 • Adaptation nationale (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Identifier éligibilité, zone, service et agrément ; orientation, rendez-vous, partage autorisé du dossier et suivi de prestation.

**Règles et contrôles** Régime national des CGA et avantages fiscaux ; pas de réduction automatique sans critères et preuve ; conventions partenaires.

**Données et livrables** support_partner, referral, membership_evidence ; dossier d'orientation.

**Recette spécifique** CGA non agréé pas présenté comme agréé ; avantage non démontré non appliqué ; révocation partage effective.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 26

# DÉVELOPPER / Spécifications détaillées

## F58 | Expansion internationale et implantation

**Priorité / inspiration** P2 • Norebase (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Comparer pays, secteurs, structures, coûts et délais documentés ; checklist d'implantation, fiscalité et change ; gérer filiales et partenaires F11/F28.

**Règles et contrôles** OHADA si État partie, droit national hors OHADA, investissements, conventions fiscales et change ; revue locale avant activation.

**Données et livrables** expansion_project, jurisdiction_profile, group_structure ; plan pays et dossier.

**Recette spécifique** Juridiction non validée offre orientation seulement ; données locales distinctes ; différences de devise et droit explicites.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F59 | Programmes, subventions et garanties

**Priorité / inspiration** P2 • FundingHub (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Catalogue source, conditions, dates, plafonds et pièces ; diagnostic d'éligibilité, dossier et suivi ; relances avec consentement.

**Règles et contrôles** Textes et règlements de chaque programme, critères de cumul et déclaration ; aucune garantie d'aide.

**Données et livrables** support_program, application, eligibility_check ; fiche et dossier.

**Recette spécifique** Programme expiré non proposé ; critère inconnu déclenche revue ; statut accordé exige notification officielle.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## F60 | Data room investisseurs et table de capitalisation

**Priorité / inspiration** P2 • Extension stratégique (benchmark fonctionnel, sans reproduction de code ni de règles étrangères).

**Parcours et exigences** Organiser documents juridiques, financiers, traction, projections et propriété intellectuelle ; accès à durée limitée ; cap table historique et simulation dilution séparée.

**Règles et contrôles** AUSCGIE, statuts, pactes, règles valeurs mobilières, confidentialité et données personnelles ; titres non émis ne sont pas des titres réels.

**Données et livrables** data_room, access_grant, cap_table_snapshot, dilution_scenario ; export et journal.

**Recette spécifique** Lien expiré révoqué ; scénario de dilution n'altère pas registre F34 ; données déclaratives distinguées des preuves.

**Condition de livraison** Audit de l’existant ; droits et Country Pack validés ; tests spécifiques et transversaux réussis ; preuve de recette enregistrée. Intégration externe activée uniquement après GATE.

## Page 27

# 9. Modèle de données et contrats de service

Le développeur doit produire un diagramme ERD réel après audit. Les noms d’objets des fiches sont des cibles logiques ; réutiliser les tables existantes équivalentes. Aucun doublon de client, facture, paiement, registre ou dossier.

drawing: database schema diagram placeholder

**Contrats API à fournir** /companies, /cases, /rules/evaluate, /quotes, /documents, /invoices, /payments, /ledger, /obligations, /funding-cases, /tenders, /sync. Ces routes sont indicatives : respecter l’API existante, versionner les ajouts et publier OpenAPI.

**Événements minimum** CaseSubmitted, CaseApproved, FilingAcknowledged, CompanyRegistered, InvoiceValidated, PaymentSettled, JournalPosted, ObligationDue, PermitExpired, ConsentRevoked. Émettre après transaction réussie ; rejouer sans doublons.

**Migration** Sauvegarde et inventaire ; migration additive ; backfill par lots et contrôles de totaux ; double lecture temporaire si nécessaire ; validation métier ; bascule progressive ; restauration documentée. Ne jamais réécrire l’historique légal pour corriger un schéma.



<table><tr><td>Domaine</td><td>Entités principales et invariants</td></tr><tr><td>Organisation</td><td>tenant, organization, membership, branch, country_pack ; tenant_id obligatoire ; clés de rattachement et séparation des entités.</td></tr><tr><td>Réglementaire</td><td>legal_source, rule_version, template_version, price_version, approval ; sources, dates et état de publication.</td></tr><tr><td>Dossier</td><td>case, case_event, task, document_revision ; état dérivé de preuves ; historique conservé.</td></tr><tr><td>Finances</td><td>invoice, payment_event, settlement, journal_entry, journal_line, fiscal_period ; écriture équilibrée et transaction idempotente.</td></tr><tr><td>Conformité</td><td>obligation_instance, compliance_finding, beneficial_owner, corporate_change, permit ; suivi de preuve et accès ciblé.</td></tr><tr><td>Croissance</td><td>funding_case, tender, referral, professional_profile, data_room ; consentement et restrictions de partage.</td></tr><tr><td>Technique</td><td>outbox, webhook_event, audit_event, offline_operation, access_grant ; identifiants uniques, rétention et surveillance.</td></tr></table>

## Page 28

# 10. Intégrations et conditions d’activation

drawing: empty table placeholder

Pour chaque connecteur : fiche propriétaire, contrat, sandbox, endpoint autorisé, schéma, gestion des erreurs, idempotence, signature webhook, quotas, statut de service, preuve de validation, politique de données et procédure d’arrêt. Aucun accès API n’est présumé acquis.

## 10.1. Matrice de décision

GATE-01 : droit et modèle validés ; GATE-02 : accès/habilitation ; GATE-03 : sécurité et protection des données ; GATE-04 : recette partenaire ; GATE-05 : preuve de support et rollback. Une fonction peut être livrée en mode manuel explicitement étiqueté, sans fausse preuve officielle.



<table><tr><td>Connecteur cible</td><td>Condition et scénario de secours</td></tr><tr><td>CEPICI / greffes</td><td>Convention et accès autorisé ; sinon dossier exportable, mandat et preuve de dépôt manuelle.</td></tr><tr><td>DGI / FNE</td><td>Agrément/interfaçage selon procédure applicable, sandbox, validation des spécimens, clé production ; sinon parcours officiel et rapprochement manuel.</td></tr><tr><td>CNPS / organismes sociaux</td><td>Autorisation et schémas officiels ; export déclaratif et preuve manuelle à défaut.</td></tr><tr><td>ONECI / identité</td><td>Accès légal et proportionné ; vérification humaine par pièces si accès non disponible.</td></tr><tr><td>OIPI / OAPI</td><td>Mandat et interface autorisée ; liens officiels, suivi et preuves à défaut.</td></tr><tr><td>SIGOMAP / commande publique</td><td>Réutilisation autorisée des avis et pièces ; lien officiel et dépôt manuel si absence d’accès.</td></tr><tr><td>Banques / PSP / CGA</td><td>Convention, statut réglementaire et consentement ; pas de crédit/paiement détenu ou exécuté sans habilitation.</td></tr><tr><td>Meta WhatsApp / mobile</td><td>WABA, webhook vérifié, modèles et consentements ; stockage des secrets côté serveur ; test bout en bout.</td></tr></table>

## Page 29

# 11. Plan de recette et critères de livraison

**Fiche de recette** test_id, Fxx, pays, version, préconditions, données fictives, étapes, attendu, obtenu, résultat, captures/logs expurgés, anomalie, testeur, date, approbateur. Exécuter au minimum les tests propres à chaque fiche + transversaux pertinents.

**Go/no-go** 100 % des exigences bloquantes et GATE satisfaits ; aucun défaut critique ou majeur non accepté formellement ; couverture complète des 60 fiches dans le backlog ; les fonctions non validées restent désactivées. Aucun engagement de date de livraison sans estimation après audit.



<table><tr><td>Test transversal</td><td>Résultat obligatoire</td></tr><tr><td>T01 — Non-régression</td><td>Tous les parcours actuels critiques passent avant et après migration ; écarts documentés.</td></tr><tr><td>T02 — Isolation</td><td>Tentatives de lecture, modification, export et fichiers inter-tenant refusées.</td></tr><tr><td>T03 — Règles</td><td>Cas de référence validés par juriste/comptable ; frontières de seuil/date et règles historiques testées.</td></tr><tr><td>T04 — Paiement</td><td>Succès, échec, attente, doublon, annulation, remboursement et rapprochement ; aucun double encaissement.</td></tr><tr><td>T05 — Comptabilité</td><td>Écritures équilibrées, clôture verrouillée, correction tracée, balance/états cohérents.</td></tr><tr><td>T06 — Canal</td><td>Web, mobile, WhatsApp ; reprise, droits, idempotence, confirmation des actions sensibles.</td></tr><tr><td>T07 — Offline</td><td>Perte réseau, reprise, conflit, révocation, synchronisation répétée ; aucun statut officiel fictif.</td></tr><tr><td>T08 — IA indisponible</td><td>Les opérations métier essentielles restent accessibles sans crédits IA ni fournisseur disponible.</td></tr><tr><td>T09 — Connecteur indisponible</td><td>Timeout, retry borné, file d’erreur, notification ; mode manuel sans fausse validation.</td></tr><tr><td>T10 — Sécurité/charge</td><td>Scans, tests d’intrusion, dépendances, p95, restauration, audit ; anomalies critiques corrigées.</td></tr></table>

## Page 30

# 12. Lots, responsabilités et livrables

photo:

<table><tr><td>Lot</td><td>Périmètre proposé</td></tr><tr><td>L0 — Audit</td><td>Cartographie F01–F60 ; preuves, écarts, dépendances, effort et ordre ; sauvegarde et environnement recette.</td></tr><tr><td>L1 — Socle</td><td>Country Packs, RLS, règles, documents, audit, workflows, événements ; GATE et tests.</td></tr><tr><td>L2 — Priorités CI</td><td>P1 formalisation, comptabilité, FNE, caisse, Mobile Money, conformité, WhatsApp et bancabilité ; activer par fonction.</td></tr><tr><td>L3 — Enrichissement</td><td>P2 RH/paie selon priorité initiale, stocks, recouvrement, expansion, contrats, marchés, financement et data room. Les P1 de paie sont traités en L2 si le pack est prêt.</td></tr><tr><td>L4 — Extensions</td><td>P3 et connecteurs avancés ; autres États OHADA puis hors OHADA après validation locale.</td></tr></table>

**Responsabilités** MOA : arbitrage/prix/acceptation ; référents juridiques, fiscaux et sociaux : validation des Country Packs et modèles ; CTO : architecture/sécurité ; développeurs : code, tests, documentation ; QA : recette ; partenaires : habilitations et preuves externes ; support : procédures et incidents.

**Livrables de chaque lot** Code versionné, migrations réversibles ou stratégie de restauration, ERD, OpenAPI, catalogue règles/sources, scripts de tests, preuves de recette, guide utilisateur et admin, procédures de déploiement/rollback, inventaire secrets sans valeurs, rapport de non-régression et coûts.

**Indicateurs de pilotage** Taux dossiers complets, conversion simulation→dossier→abonnement, délai interne médian, erreurs par étape, taux rapprochement, conformité des obligations, utilisateurs actifs, rétention, coût par dossier, disponibilité. Définir population, période et formule avant publication.

## 12.1. Instruction de réalisation à transmettre à Lovable

Commencer par L0 sans modifier le projet. Produire la matrice F01–F60 avec preuve de l’existant, écarts, fichiers impactés, dépendances et estimation. Proposer un plan de migrations additives et tests. Après validation, réaliser par petits lots, tester sur recette, soumettre les GATE et activer par feature flag pays/fonction. Ne jamais inventer de données officielles ni déclarer terminé un parcours non vérifié.

## Page 31

# Annexe A. Références et limites

Sources officielles vérifiées lors de la rédaction ; les références constituent un point de départ documentaire et non une validation juridique exhaustive de chaque Country Pack.

**OHADA — Actes uniformes en vigueur** https://www.ohada.org/actes-uniformes/

**OHADA — Traité** https://www.ohada.org/traite-relatif-a-lharmonisation-du-droit-des-affaires-en-afrique/

**OHADA — AUDCIF et SYSCOHADA** https://www.ohada.org/acte-uniforme-relatif-au-droit-comptable-et-a-linformation-financiere-audcif/

**OHADA — SYCEBNL** https://www.ohada.org/acte-uniforme-relatif-au-systeme-comptable-des-entites-a-but-non-lucratif/

**OHADA — Recouvrement révisé** https://www.ohada.org/organisation-des-procedures-simplifiees-de-recouvrement-et-des-voies-dexecution/

**DGI — FNE / facturation** https://www.fne.dgi.gouv.ci/facturation.php

**DGI — Agréments et communiqués FNE** https://www.fne.dgi.gouv.ci/communiques.php?filter=all&page=1

**BCEAO — Instruction 001-01-2024** https://www.bceao.int/fr/reglementations/instruction-ndeg001-01-2024-du-23-janvier-2024-relative-aux-services-de-paiement

**CEPICI** https://cepici.gouv.ci/

Références internes : pitch Expo Day FR (4 décembre 2026) ; SANKOFA ONE V2 cahier opérationnel (30 octobre 2026) ; cahier correctif V1 (26 novembre 2026) ; cahier paiements (23 novembre 2026) ; benchmark des 60 fonctions de la présente conversation.

Limites : pas d’accès au dépôt de code ou à la production lors de cette rédaction ; pas d’audit complet des 54 législations ; exemples concurrentiels issus du benchmark précédent, non certifiés. Les priorités, objectifs techniques et lots sont proposés et soumis à arbitrage. Les deux logos officiels sont requis avant validation graphique finale.


### Extracted images (31):
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_1.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_10.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_11.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_12.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_13.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_14.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_15.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_16.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_17.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_18.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_19.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_2.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_20.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_21.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_22.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_23.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_24.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_25.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_26.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_27.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_28.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_29.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_3.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_30.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_31.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_4.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_5.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_6.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_7.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_8.jpg`
- `parsed-documents://20261206-182150-084900/SANKOFA_ONE_CDC_60_FONCTIONNALITES_V1-2.docx/images/page_9.jpg`