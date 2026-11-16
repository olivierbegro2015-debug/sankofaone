# États financiers lot 1 + Omnicanal lot 1 — sauvegarde et retour arrière (16 nov. 2026)

## Ajouts (aucune donnée existante modifiée)
- Table `financial_statement_cases` (migration 0095) : vide à la création, jamais effacée (trigger), lecture/écriture serveur seulement.
- Interrupteur `financial_statements` (coupé par défaut) : les dirigeants voient le choix du système mais n'ouvrent aucun dossier ; les administrateurs essaient.
- Carte « Mes états financiers » dans Gérer (entreprise immatriculée, sans abonnement) ; aucun prix affiché, aucun paiement.
- Carte « Installer l'appli » dans Paramètres › Hors connexion.

## Retour arrière sans perte
1. Laisser l'interrupteur `financial_statements` coupé (Back-office › Connexions & API).
2. Si besoin, retirer la carte de OneApp.tsx et la carte d'installation de SettingsView.tsx : aucun autre écran n'en dépend.
3. La table reste en place (aucune suppression) ; les dossiers ouverts restent consultables.
