# Rapport final — audit « Mission stratégique » (29 décembre 2026)

## 1. Résumé

L’audit a parcouru les quatre modules, les paiements, le back-office, le guichet, WhatsApp et les pages publiques.
Il a relevé 53 anomalies. Les défauts de calcul d’argent, de rappels et d’affichage WhatsApp trouvés ont été corrigés.
Ce qui reste dépend surtout d’opérations réelles (paiement, restauration, partenaires, téléphone) qui n’ont pas eu lieu.

**Décision de préparation : ORANGE — pilote limité sous conditions.**
Aucune anomalie P0 connue. Pas de déploiement à grande échelle sans paiement réel, restauration et essai de charge.

## 2–3. Note sur 100 (auto-évaluation, pas une certification)

La note « avant » est reconstituée à partir des constats ; elle est moins fiable que la note « après ».

| Critère | Max | Avant | Après | Ce qui limite |
|---|---|---|---|---|
| Architecture et code | 8 | 6 | 6 | Gros écran client à découper |
| Quatre modules | 18 | 11 | 13 | Services externes non exercés |
| Expérience utilisateur | 10 | 6 | 6 | Aucun test avec des utilisateurs |
| Mobile et faible réseau | 7 | 5 | 5 | Aucun appareil physique |
| Fiabilité des données | 8 | 5 | 6 | Restauration non démontrée |
| Sécurité et confidentialité | 10 | 6 | 7 | Relecture de sécurité approfondie datée du 7 décembre |
| Réglementaire vérifié | 8 | 4 | 4 | Validation professionnelle partielle |
| Paiements et abonnements | 7 | 3 | 4 | Aucun paiement réel de bout en bout |
| IA et WhatsApp | 5 | 2 | 3 | Parité incomplète, nom refusé par Meta |
| Performance et montée en charge | 6 | 4 | 4 | Essai de charge non fait |
| Automatisation et back-office | 5 | 3 | 4 | Certaines reprises restent manuelles |
| Coûts et rentabilité | 4 | 2 | 2 | Volumes trop faibles pour estimer |
| Tests et documentation | 4 | 3 | 3 | Essais surtout simulés |
| **Total** | **100** | **60** | **67** | Objectif 95 non atteint |

## 4–7. Anomalies (détail : 02-ANOMALIES.md)

- Détectées : 53. Corrigées : 38. Corrigée en partie : 1 (A-18). Décisions d’Olivier sans changement : 2 (A-17, A-29).
- Ouvertes : 12 (A-01, 02, 03, 04, 10, 11, 12, 13, 14, 15, 19, 25).
- Critiques (P0) : aucune. P1 ouvertes : parité WhatsApp (A-01), restauration (A-02), paiement réel (A-03), partenaire et dépôt réels (A-04).

## 8–10. Fonctions

- Opérationnelles en essais : création et modifications (préparation des actes), carnet et stock, devis et factures, coffre et signatures, abonnements (calculs), back-office, guichet, WhatsApp (menus, carnet, devis, factures).
- Partielles : paiements en ligne (jamais encaissés de bout en bout), WhatsApp (21 fonctions renvoient au site), langues traditionnelles (traductions non relues, sans voix).
- Absentes ou non prouvées : certification fiscale FNE réelle, dépôts officiels automatiques, application publiée dans les boutiques.

## 11–12. Intégrations

- Actives et vérifiées : WhatsApp (numéro +225 07 01 96 99 65, messages réels reçus et répondus) ; Lovable Cloud ; IA.
- Configurées, à prouver par un essai réel : Wave (connexion acceptée, session ouverte puis annulée), e-mails (envoi configuré, réception non testée).
- En attente d’un tiers : JoonaPay, CinetPay, e-TribCom, DGI/FNE, CEPICI, ONECI, banques, partenaires, notifications mobiles (Firebase, Apple).

## 13–14. Changements

- Fichiers : voir l’historique du projet (commits du 29 décembre).
- Base : 0158 (stock automatique) et 0159 (commissions des abonnements annuels). Aucune donnée existante modifiée.

## 15–16. Essais

- 369 fichiers d’essais automatiques, tous réussis ; relecture indépendante des corrections : aucun défaut critique ni majeur.
- WhatsApp : conversations simulées de bout en bout (55 écrans) contrôlées aux limites d’un téléphone : boutons, listes et longueurs conformes.
- Pages publiques : 28 pages à 320 et 360 points, sans débordement.
- Contrôle de sécurité rapide : aucun problème signalé. Base : avertissements connus (A-13, A-14).
- Non exécutés : paiement réel (autorisation), essai sur un téléphone physique (à faire par Olivier après publication), restauration (export depuis son écran), essai de charge, partenaires réels.

## 17. Performances (site en ligne, téléphone simulé 360 points, réseau lent, processeur ralenti ×4)

| Page | Affichage principal | Décalage visuel | Chargement complet | Poids |
|---|---|---|---|---|
| /pays/ci | 3,2 s | 0 | 5,6 s | 399 Ko |
| /offres | 0,9 s | 0 | 3,2 s | 344 Ko |
| /simulateur | 0,9 s | 0 | 3,7 s | 407 Ko |
| /whatsapp | 1,7 s | 0 | 4,5 s | 412 Ko |
| /tutoriels | 1,0 s | 0 | 4,6 s | 550 Ko |

/pays/ci dépasse l’objectif de 2,5 s. Aucune mesure « avant » comparable ; la réactivité au toucher (INP) n’est pas mesurée.

## 18–19. Coûts

- Usage actuel très faible : 8 échanges avec l’IA ce mois, 5 comptes, 4 entreprises, 8 contacts WhatsApp. Les jetons ne sont pas enregistrés pour ces échanges : aucune estimation de coût fiable.
- Garde-fous en place : quotas par formule, plafond IA 350 USD par mois avec alerte, parcours WhatsApp sans IA.
- Aucune économie chiffrée n’est documentée.

## 20–21. Risques

- Réglementaire : modèles d’actes, FNE, régimes fiscaux et pays hors Côte d’Ivoire à valider par des professionnels.
- Opérationnel : restauration jamais démontrée ; un seul administrateur ; paiements non éprouvés.

## 22. Décisions et actions d’Olivier

1. Publier la version corrigée, puis envoyer « menu » sur WhatsApp depuis son téléphone.
2. Autoriser un vrai paiement d’essai de 100 FCFA.
3. Lancer l’export et la restauration sur une copie.
4. Redemander à Meta le nom « SANKOFA ONE ».
5. Fournir un partenaire réel et des enregistrements de locuteurs.

## 23. Feuille de route

- 7 jours : publication, essai téléphone, paiement réel, restauration, nom Meta.
- 30 jours : pilote Côte d’Ivoire limité, accélérer /pays/ci, relecture des langues, sécurité approfondie.
- 60 jours : essai de charge, index de la base (A-13), composant e-mail (A-10), parité WhatsApp par priorité.
- 90 jours : partenaires et dépôts réels, extension UEMOA après validation.

## 24. Décision

**ORANGE — pilote limité sous conditions** : paiement réel réussi, restauration démontrée et version publiée essayée sur téléphone.
