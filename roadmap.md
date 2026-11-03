# Sankofa One — Feuille de route

Objectif : plateforme complète et prête pour la production (pas de migration /legacy ni espace-client).

## Phase 1 — Authentification sécurisée & rôles
- [x] Connexion e-mail + mot de passe, récupération de compte (existant)
- [x] Connexion par code à usage unique (OTP) envoyé par e-mail
- [x] Table des rôles + fonction de vérification (admin Legalis Africa / client)
- [ ] OTP par SMS (2e facteur) — BLOQUÉ : nouvelle connexion Twilio refusée le 3 novembre 2026 ; ne pas simuler l’envoi
- [ ] Inscription du numéro de téléphone dans les paramètres (avec le SMS)

## Phase 2 — Génération automatique de documents
- [x] Dossier de formalisation (PDF) généré dès la soumission du formulaire (transition vers la revue)
- [x] Disponibilité immédiate dans le coffre de documents du client
- [x] Vérification de bout en bout dans le navigateur (PDF visible dans le coffre)

## Phase 3 — Workflows de bout en bout
- [x] Déclenchement automatique : génération, notifications, changements de statut
- [x] Notifications dans l'application (cloche) à chaque étape
- [ ] Notifications e-mail au client — nécessite un domaine d'envoi vérifié (action utilisateur)

## Phase 4 — Back-office Legalis Africa
- [x] Console admin : vue d'ensemble (entreprises, comptes, dossiers en revue, PDF générés)
- [x] File de revue : valider ou renvoyer un dossier, avec notification automatique au client
- [x] Vérification de bout en bout dans le navigateur (validation d'un dossier + notification client)

## Phase 5 — Conformité & durcissement
- [ ] Parcours de formalisation : pièces liées au dossier, contrôles par pays, revue motivée, suivi du dépôt et preuve externe contrôlée humainement
- [x] Première protection : revue des formalizations, contrats et factures réservée au personnel ; tests serveur anti-contournement
- [ ] Validation juridique OHADA / législation ivoirienne — requiert des règles et sources nationales approuvées par un professionnel habilité
- [x] Contrôle de sécurité de base sans anomalie détectée ; 9 tests automatisés réussis
- [ ] Parcours authentifié multi-pays de bout en bout — bloqué : utilisateur déconnecté et aucun compte correspondant pour restaurer sa session

## Extension multi-pays et distribution
- [x] Identité africaine contemporaine : photographie créée pour Sankofa One, typographie, couleurs et écrans de connexion vérifiés sur ordinateur et téléphone
- [x] Contextes pays configurables avec Côte d’Ivoire prioritaire ; huit pays XOF en préparation, sans certification présumée
- [ ] Nom de domaine africain — achat en attente du choix utilisateur
- [ ] App Store et Play Store — bloqué : comptes développeur absents ; application mobile distincte et examen des boutiques nécessaires
- [x] Vérification de l’écran de connexion sur ordinateur et téléphone : aucun débordement horizontal
- [ ] Vérifier les écrans connectés sur ordinateur et téléphone — bloqué : session utilisateur requise
