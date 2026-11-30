# WhatsApp ↔ Web — 30 novembre 2026

## Périmètre

Sept entrées conservées : **Simulateur, Créer, Sécuriser, Gérer, Développer, Assistance, Djeli**. Catalogue : 37 sous-fonctions, dont trois réservées à la CI. Pagination : neuf services et au maximum une entrée « Suite », jamais plus de dix choix. `RETOUR` revient à la page précédente.

Les commandes/saisies sont déterministes sans IA. Djeli est demandé explicitement ; `STOP IA` le désactive. Numéro lié ≠ authentification, second facteur, mandat ou abonnement. Les confirmations passent par le moteur métier et ses règles existantes.

**Saisie** = collecte WhatsApp puis confirmation dans le compte. **Lecture sécurisée** = données dans le compte connecté, pas dans le chat. **Web** = fonction existante ouverte sur le site, pas opération native WhatsApp. Ne pas annoncer une parité native totale.

## Matrice du catalogue client

| Fonction Web | Accès WhatsApp / frontière |
|---|---|
| Simuler mon projet | Diagnostic FR natif ; autres langues par le simulateur Web |
| Boussole | Web, règles déterministes |
| Je crée mon entreprise | Saisie/complément ; préparation/soumission confirmées |
| Ajouter une entreprise créée | Saisie ; profil non vérifié sans preuve contrôlée |
| Association, ONG, fondation | Web CI |
| e-Entreprenant | Destination officielle CI, aucun dossier fabriqué |
| Contrats et bibliothèque | Saisie des contrats pris en charge ; bibliothèque spécialisée/révision Web |
| Modifications d’entreprise | Saisie des changements proposés par pays, blocages juridiques conservés |
| Associés et décisions | Saisie du registre, champs facultatifs |
| Autorisations et veille | Saisie ; veille dans le compte, aucun agrément automatique |
| Factures et devis | Saisie/calcul/brouillon ; pas de certification fiscale par le chat |
| Trésorerie et indicateurs | Saisie existante et lecture sécurisée d’indicateurs internes |
| Livre privé d’activité | `VENTE`, `DÉPENSE`, « J’ai vendu 25 000 FCFA » ; préremplissage/confirmation/abonnement |
| Voyages professionnels | Saisie/lecture ; devis, émission et paiement par l’agence habilitée |
| Écritures comptables | Saisie contrôlée |
| Régime fiscal et échéances | Saisie/lecture selon règles nationales |
| États financiers | Préparation ; certification expert-comptable toujours nécessaire |
| Facture électronique | Préparation/transmission/suivi CI via moteur existant ; source et accord distincts dans le compte, référence seulement issue de la DGI |
| e-Impôts et portails fiscaux | Liens officiels CI ; aucun mot de passe/API inventé |
| Dossier de financement | Saisie/préparation, aucun accord bancaire promis |
| Opportunités et trajectoire | Saisie existante |
| Devenir partenaire | Web, vérification professionnelle et approbation |
| Rendez-vous avec un expert | Nouvelle saisie ; partenaire choisi dans le compte, fuseau, objet ; disponibilité/abonnement contrôlés, statut REQUESTED |
| Applications connectées | Lecture sécurisée ; autorisations/révocations Web |
| Mes dossiers | Choix dans le compte ; nouveau/complément/préparation/soumission contrôlés |
| Documents et signatures | Source choisie ; signature/consentement séparés, originaux immuables |
| Paiements et abonnements | Préparation/lien ; montants/confirmation par moteur et prestataire |
| Mes entreprises | Compte Web et saisies création/ajout |
| Compte, sécurité et WhatsApp | Réglages Web protégés |
| Données, consentements, hors connexion | Export sécurisé ; consentements/coffre chiffré Web |
| Profil public et parrainage | Web |
| Tutoriels | Page et téléchargements publics |
| Mes demandes d’aide | Saisie sans IA et suivi sécurisé |
| Faire vérifier mon immatriculation | Nouvelle saisie, certificat/qualité/mandat choisis dans le compte ; examen, jamais auto-déclaration d’immatriculation |
| Suivre et reprendre un dossier | Nouveau : renommage/reprise/soumission par moteur, sélection/révision requises |
| Publier un produit ou service | Nouveau : publication existante, ID stable anti-doublon ; pas de stock inventé |
| Consulter mes informations | Nouveau : groupe/vue, résultats privés dans le compte |

Vues : trésorerie, fiscalité, échéances, factures, dossiers, documents, veille, abonnement, export, notifications, connexions, rendez-vous, voyages, produits, marketplace, commandes, selon les droits et réponses du moteur. Listes plafonnées à 30 ; export sans octets de fichiers, pas promesse d’export comptable intégral.

## Hors catalogue / prérequis

Guichet/back-office restent dans leurs écrans authentifiés, avec périmètres de pays et contrôles humains. Aucun pouvoir d’agent/partenaire/admin donné par un numéro WhatsApp. Pas de stock, CRM ou paie absents du moteur Web simulés. Modèles juridiques encore bloqués, voix sans droits, accès DGI, agence et paiements restent soumis à leurs validations réelles.

Aucun WhatsApp Flow, modèle/configuration Meta, VPS, relais CinetPay, DNS ou production modifié dans ce lot. Lovable Cloud reste l’hébergement ; menus sans IA ≠ autonomie d’hébergement.

## Langues / navigation

Les dix pays arabophones s’ouvrent en arabe même avec un ancien affichage FR/EN ou un lien `wa_lang`. Choix volontaires par pays conservés (Olivier, 19:04 UTC). Conventions Djibouti/Comores conservées en français : l’interface ne modifie pas leur empreinte signée. Cache des pièces comoriennes réutilisé sans IA.

Liens publics et entrée client depuis les pages publiques connectées : routeur interne, sans nouveau document. Menu : préchargement des pages publiques et du code client pour une session connectée, sans lecture privée métier à cette occasion. Aucun changement d’autorisation. L’essai Vite initial (~0,54 s complet/~0,60 s routeur) prouve l’absence de rechargement, pas un gain statistique de durée. Aucun délai universel promis : réseau/serveur restent déterminants.

## Vérifications

- Commandes, montants non ambigus, reprise/correction, pagination, champs facultatifs, rendez-vous, pays/abonnement/membre/révision/source/accords testés.
- Huit saisies à 517/1280 px ; lectures/sélections avec réponses fictives interceptées dans une session authentifiée, aucune écriture métier réelle.
- Avant JavaScript : dix H1 arabes malgré ancien affichage EN/lien FR. Choix manuel FR au Maroc conservé après rechargement.
- Compte réel CI → Créer : même document, bonne destination/espace actif, sans création de dossier ni erreur de page.
- Aucun nouvel envoi WhatsApp réel, paiement, signature ou transmission DGI.

Recette téléphone des nouveaux parcours : publication autorisée et compte volontaire lié requis. Recette DGI/signature/paiement/voyage : habilitations/services réels requis. Nouveaux raccourcis non annoncés comme publiés.