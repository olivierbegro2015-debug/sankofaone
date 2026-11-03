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
- [ ] Contrôles OHADA / législation ivoirienne dans les workflows
- [ ] Audit de sécurité, tests de bout en bout

## Extension multi-pays et distribution
- [ ] Contextes pays configurables avec Côte d’Ivoire prioritaire ; autres pays en préparation sans certification présumée
- [ ] Nom de domaine africain — achat en attente du choix utilisateur
- [ ] App Store et Play Store — bloqué : comptes développeur absents ; application mobile distincte et examen des boutiques nécessaires
- [ ] Vérifier les écrans web sur ordinateur et téléphone
