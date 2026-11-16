# Plan — Cahier « Omnicanal » et cahier « États financiers & Liasse fiscale »

Les deux cahiers demandent d'abord un examen et un plan, puis ton accord écrit avant tout changement. Rien n'a été modifié à partir d'eux et rien n'est publié. Chaque lot ci-dessous attend son propre accord ; aucun lot n'autorise la publication.

## Partie 1 — Omnicanal

### A. Ce qui marche déjà
- Appli installable (PWA), page hors connexion, coffre chiffré pour les brouillons, aucune page privée gardée en cache.
- WhatsApp : réception et réponses, consentement « oui » obligatoire, STOP, fenêtre de 24 h, écran de contrôle dans le back-office.
- Parrainage : 10 % sur le premier paiement, 1 mois offert, auto-parrainage refusé, lien de partage et partage WhatsApp.
- Guichet numérique : rôles, territoires, invitations de 7 jours, retrait des accès, journal.
- Espace partenaire et API : clés protégées, rotation, retrait, pays et droits, consentement du client, envois signés, documentation.
- Liens de partage de documents qui expirent et peuvent être retirés ; QR de vérification des documents.
- Référencement : adresse unique par page, plan du site public, pages privées exclues.
- Interrupteurs avec journal dans le back-office ; entonnoir de conversion.

### B. Ce qui existe mais doit être corrigé
- Menu WhatsApp limité à 3 choix (créer, suivre, conseiller) : il manque « gérer », « mes documents », « question à Djeli ».
- Écran WhatsApp du back-office : il manque « réponse envoyée confirmée » et « parcours complet testé ».
- Interrupteurs globaux seulement : il faut pouvoir couper par pays et par canal.
- Limite d'appels de l'API partenaire à confirmer par un test.
- Code d'envoi SMS ancien encore présent (inutilisé) : à isoler.

### C. Ce qui doit être ajouté
- Liens de campagne et QR codes traçables (pays, canal, agent ou partenaire), désactivables, sans donnée personnelle.
- Lien de reprise sécurisé, court, à durée limitée et révocable, pour passer d'un canal à un autre sans doublon.
- QR de parrainage ; parrainage par agent et par partenaire, avec les mêmes avantages.
- Suivi des commissions des agents par étape (prospect, dossier, payé, exécuté, exigible, réglé, annulé).
- Rubrique « Omnicanal & Acquisition » dans le back-office : tableau des canaux, boîte de traitement, campagnes.
- Simulateur USSD (sans opérateur), pour préparer le pilote.

### D. Ce qui dépend d'un accord ou d'un contrat externe
- Messenger et Instagram : comptes Meta, droits, validation par Meta.
- SMS de notification : fournisseur, budget. **Attention : tu as demandé « plus aucun SMS ». Ce lot reste fermé tant que tu ne le rouvres pas.**
- USSD : opérateur, code attribué par l'ARTCI, frais.
- Assistance par téléphone : numéro, prestataire, voix natives avec droits vérifiés.
- Telegram, boutiques Android alternatives.

### E. Ce qui ne doit pas changer
Design, logos, tarifs, avantages du parrainage, connexion WhatsApp + clé d'accès, guichet GUDE-PME, back-office, données.

### Lots proposés (ordre = priorité et effet commercial)
1. PWA : bouton « Installer l'appli », brouillons repris après coupure, conflits visibles.
2. Liens de campagne, QR codes et attribution.
3. Parrainage étendu (QR, agent, partenaire), avantages inchangés.
4. Réseau d'agents : commissions par étape, alertes de fraude.
5. Partenaires : 3 modes (lien, API, guichet délégué), environnement de test de l'API.
6. Back-office « Omnicanal & Acquisition » + interrupteurs par pays et par canal.
7. WhatsApp : menu complet, lien de reprise, statuts de contrôle complets.
8. Référencement et entonnoirs par pays.
9 à 12. Messenger/Instagram, SMS, USSD, voix : seulement après tes accords et les contrats.

## Partie 2 — États financiers & Liasse fiscale (Côte d'Ivoire d'abord)

### A. Ce qui existe déjà
- « Gérer » : saisie des recettes et dépenses, pièce obligatoire, bilan et résultat simplifiés, export CSV.
- Paiements JoonaPay sûrs (prix fixés côté serveur, webhook vérifié, pas de double paiement).
- Coffre de documents non modifiables, versions, relecture à deux personnes.
- Métier « expert-comptable » chez les partenaires ; mandats vérifiés.
- Calendrier fiscal (DSF au 30 juin, marqué « à confirmer »).

### B. À corriger
- Les tableaux simplifiés ne seront jamais présentés comme une liasse officielle.
- Plan comptable actuel : 19 comptes seulement.

### C. À ajouter
- Service « Mes états financiers » dans Gérer, **sans abonnement obligatoire**.
- Choix système normal / SMT selon le chiffre d'affaires et l'activité (négoce < 60 M, artisanat < 40 M, services < 30 M FCFA), avec avis humain si doute.
- Import balance, grand livre, N-1 (CSV/Excel), aperçu, refus des doublons, aucun changement du journal.
- Plan comptable SYSCOHADA complet, correspondances, contrôles C01 à C12 bloquants.
- Bilan, compte de résultat, tableau des flux (normal seulement), notes annexes, PDF et Excel versionnés avec filigrane « projet non validé ».
- Paiement unique séparé (sans toucher aux abonnements), suivi des étapes, revue par un professionnel habilité, preuve de dépôt DGI seulement sur pièce.

### D. Ce qui dépend de toi ou de l'extérieur
- Prix proposés : SMT 75 000 FCFA, normal 150 000 FCFA, régularisation et visa sur devis. **Inactifs tant que tu ne les approuves pas.**
- Moment du paiement (après contrôle des données, avant la revue) et nombre de corrections incluses.
- Le professionnel habilité (expert-comptable) qui vise ou rejette.
- Les modèles officiels DGI 2026 (e-impots) et au moins 5 dossiers anonymisés pour vérifier chaque rubrique.

### E. Ne change pas
Abonnements TPE/PME, comptabilité simple actuelle, logos, couleurs, données.

### Lots proposés
1. Écrans d'accès, choix SN/SMT, forfait affiché (prix masqué tant que non approuvé), dossier par exercice.
2. Import et plan comptable complet, contrôles C01–C12.
3. Production des états SN et SMT, notes annexes, PDF + Excel versionnés.
4. Paiement unique JoonaPay (nouveaux codes produit côté serveur, aucun abonnement créé).
5. Revue par le professionnel, demandes de pièces, preuve de dépôt.
6. Pilote avec 5 dossiers réels anonymisés.
7. Autres pays OHADA.

## Règles communes à chaque lot
Ajouts seulement, interrupteur coupé par défaut, tests automatiques des règles, retour arrière sans perte, rapport avant de passer au lot suivant, aucune publication sans ton accord écrit.

## Détails techniques
- Migrations dans drizzle/migrations, additives ; nouvelles tables seulement si aucune table existante ne convient (ex. réutiliser funnel_events, referrals, partner_commissions, api_clients, document_shares, feature_switches).
- Interrupteurs : ajouter une dimension pays/canal à feature_switches (colonne nullable, défaut = global).
- États financiers : moteur déterministe côté serveur, paquet de règles versionné par pays/exercice/système ; tables financial_statement_* (dossiers, sources, correspondances, contrôles, versions, commandes, revues, preuves) ; écriture Excel à ajouter (aucune bibliothèque d'écriture Excel aujourd'hui) ; produits EF_SMT_CI / EF_SN_CI hors SUBSCRIPTION_PRODUCTS, prix dans payments.ts.
