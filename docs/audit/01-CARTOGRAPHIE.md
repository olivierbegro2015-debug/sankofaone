# Cartographie — première passe (29 décembre 2026)

## Technique
- Application web React / TanStack Start, hébergée par Lovable ; applications Android et iOS en coque autour du site.
- Lovable Cloud : 167 tables publiques, 45 règles d'accès en base, 5 espaces de fichiers privés (documents, photos du carnet, pièces WhatsApp, voix, Cartes Jeunes), 158 migrations.
- Écritures métier : une seule porte serveur (`sankofaApi` → `engine.server.ts` et modules `engine*.server.ts`), avec contrôle du rôle et de l'entreprise.
- 42 fichiers de pages et points d'entrée, 114 modules serveur, 361 fichiers d'essais.
- Points d'entrée externes : WhatsApp, Wave, JoonaPay, CinetPay, e-TribCom, tâches planifiées, API publique v1.

## Fonctions
- Quatre modules (Créer, Gérer, Sécuriser, Développer), Simulateur, Assistance, Djeli, Partenaires, Guichet numérique, back-office.
- Rôles : dirigeant, assistant (comptable), caissier, partenaire, agent et responsable de guichet, administrateur pays, administrateur global.
- WhatsApp : 49 fonctions au menu ; détail dans 08-INTEGRATIONS-WHATSAPP.md.

Les règles de chaque domaine sont décrites dans `src/one/AGENTS.md` et `AGENTS.md`.
