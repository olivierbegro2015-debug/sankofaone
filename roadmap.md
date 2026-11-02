# Sankofa One — Feuille de route

Objectif : plateforme complète et prête pour la production (pas de migration /legacy ni espace-client).

## Phase 1 — Authentification sécurisée & rôles (en cours)
- [x] Connexion e-mail + mot de passe, récupération de compte (existant)
- [ ] Connexion par code à usage unique (OTP) envoyé par e-mail
- [ ] Table des rôles + fonction de vérification (admin Legalis Africa / client)
- [ ] OTP par SMS (2e facteur) — dépend de la connexion Twilio (action utilisateur requise)
- [ ] Inscription du numéro de téléphone dans les paramètres

## Phase 2 — Génération automatique de documents
- [ ] Dossier de formalisation (PDF) généré dès la soumission du formulaire
- [ ] Modèles de documents + règles métier côté serveur
- [ ] Disponibilité immédiate dans le coffre de documents du client

## Phase 3 — Workflows de bout en bout
- [ ] Déclenchement automatique : génération, notifications, changements de statut
- [ ] Notifications e-mail au client à chaque étape

## Phase 4 — Back-office Legalis Africa
- [ ] Console admin : suivi des dossiers, revue des documents générés
- [ ] Validation des opérations sensibles, gestion des exceptions
- [ ] Supervision en temps réel

## Phase 5 — Conformité & durcissement
- [ ] Contrôles OHADA / législation ivoirienne dans les workflows
- [ ] Audit de sécurité, tests de bout en bout
