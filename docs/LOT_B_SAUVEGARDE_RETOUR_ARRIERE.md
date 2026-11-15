# Lot B — Règles versionnées (F21) et second relecteur : retour arrière

Ajouts seulement (migration 0086) : tables `regulatory_rules`, `regulatory_rule_versions`, `regulatory_rule_events`, `rule_applications`, `reviewer_designations`. Aucune table existante modifiée, aucune donnée effacée.

## Couper sans rien perdre
- Interrupteur « Actes produits à partir des règles publiées » (`regulatory_rules_for_acts`) : coupé par défaut ; coupé, aucun acte ne lit les règles.
- Second relecteur : bouton « Retirer » dans Back-office › Réglages › Règles et relecteur ; la désignation reste dans l'historique.
- Une règle : « Retirer » la version, ou « Revenir à la version précédente » (la version en vigueur est retirée, la précédente version publiée s'applique de nouveau).

## Retour arrière du code
Retirer l'onglet « Règles et relecteur », l'espace « Relecture » et les routes `admin/rules`, `admin/reviewers`, `review/*`. Les tables restent (jamais supprimées) ; elles ne sont lues que par ces routes.

## Vérifié
25 tests (AT-F21-01 à 03, deux personnes, périmètre pays, second relecteur, règle gardée par dossier) ; suite complète ; écran du back-office ouvert sans écriture.
## Non essayé
Création réelle d'une règle et désignation réelle (écrivent en base de façon définitive) ; blocages de la base (trigger) exercés seulement par la lecture du code.
