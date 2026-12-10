# Corrections 101 à 200 — comparaison avec SANKOFA ONE (10 déc. 2026)

Légende : **Fait** = présent dans l'application · **Partiel** = base présente, à compléter · **Absent** · **Hors code** = dépend d'un tiers, d'un accès ou d'une organisation.

## Commercial et financier (101–115)
- 101 Référentiel unique des tarifs — Partiel : prix serveur (payments.ts, base) et catalogue Nos offres sont deux listes à garder alignées.
- 102 Historique des changements de tarifs — Partiel : l'historique du code existe ; aucun journal de tarifs visible au back-office.
- 103 Prix Web / WhatsApp / mobile / serveur — Fait : un seul montant serveur ; l'appli mobile charge le site.
- 104 Taxes affichées — Fait : TVA par pays (0 % par défaut) dans les récapitulatifs.
- 105 Honoraires séparés des frais officiels — Fait.
- 106 Remises Carte Jeunes — Fait.
- 107 Devises nationales — Partiel : affichage en monnaie locale (indicatif) ; encaissement en FCFA.
- 108 Mensuel et annuel — Fait. 109 Renouvellement, expiration, grâce — Fait.
- 110 Suivi des impayés — Fait (recouvrement amiable, relances).
- 111 Justificatifs de paiement — Fait (reçus).
- 112 Remboursements et litiges — Partiel : remboursements enregistrés ; litiges sans parcours dédié.
- 113 Rapprochement avec les prestataires — Fait (Wave, JoonaPay ; rapprochement quotidien).
- 114 Revenu récurrent mensuel et départs — **Fait le 10 déc.** (Abonnements et fidélisation).
- 115 Marge réelle par service et par pays — Absent : les coûts réels par service ne sont pas saisis.

## Institutionnel / PNRI (116–135)
- 116 Identifiant unique — Partiel (compte + recensement relié). 117 Dédoublonnage Web/WhatsApp — Fait.
- 118 Région/département/commune — Partiel (région, commune). 119 Cartographie anonymisée — Partiel (totaux par zone).
- 120 Secteurs — Fait. 121 Obstacles à la formalisation — Partiel. 122 Parcours de transition — Fait (9 étapes).
- 123 Abandons par étape — Fait. 124 Protection sociale — Partiel (CNPS dans la paie). 125 Formations — Partiel.
- 126 Besoins de financement — Fait. 127 Demandes d'assistance — Partiel. 128 Objectifs par guichet — Fait.
- 129 Agents et périmètres — Fait. 130 Accès aux fiches individuelles — Fait. 131 Statistiques en base — Partiel.
- 132 Petits groupes masqués — Fait. 133 Entreprises réellement immatriculées — Fait (preuve officielle).
- 134 Pérennité après formalisation — Absent. 135 Rapports mensuels/trimestriels — Partiel (exports, pas de rapport trimestriel).

## Omnicanal (136–150)
- 136 Catalogue unique Web/WhatsApp — Fait (FONCTIONS/RECHERCHE). 137 Comptes synchronisés — Fait. 138 Reprise d'un dossier — Fait.
- 139 Menus interactifs — Fait. 140 Sans Djeli — Fait. 141 Vocal et langues — Partiel (voix sous droits seulement).
- 142 Liens sécurisés — Fait. 143 Interruptions — Fait (CONTINUER/ANNULER). 144 Reprise des messages échoués — Partiel.
- 145 Doublons — Fait. 146 Notifications push — Absent. 147 Tests sur appareils physiques — Hors code.
- 148 Brouillons chiffrés — Fait. 149 Synchronisation après reconnexion — Fait. 150 Droits identiques partout — Fait.

## Sécurité (151–175)
- 151–154 Isolation, RLS, fonctions privilégiées — Fait (scans sans finding actif) ; audit indépendant : Hors code.
- 155 Double authentification admin — Fait. 156–158 Sessions, révocation, tentatives — Fait.
- 159 Limites par utilisateur/IP — Partiel (codes et formulaires publics). 160–161 Injections, XSS/CSRF — Fait (requêtes paramétrées, en-têtes).
- 162 Vérification des fichiers — Fait. 163 Antivirus — Absent (aucun moteur antivirus disponible ici).
- 164 Chiffrement — Fait (hébergement, coffre local). 165 Rotation des clés — Hors code (procédure).
- 166 Pas de secret dans le navigateur — Fait. 167 Journal des opérations — Fait. 168 Comportements anormaux — Partiel.
- 169 Exports sécurisés — Fait (agrégats, neutralisation des formules). 170 Fraude au paiement — Fait (signature + relecture).
- 171–172 Sauvegardes et tests de restauration — Partiel (objectifs validés, test sur copie à faire). 173 Conservation — Fait.
- 174 Plan d'incident — Fait (docs/exploitation.md). 175 Test d'intrusion indépendant — Hors code.

## Back-office (176–190)
- 176 Filtres par pays — Fait. 177 Référentiel des indicateurs — Partiel. 178 Tableaux par rôle — Fait.
- 179 Revenus par devise — Fait. 180 Coût d'acquisition — Absent (dépenses marketing non saisies). 181 Valeur client — Absent.
- 182 Conversion — Fait (entonnoir). 183 Désabonnements — **Fait le 10 déc.** 184 Coût de l'IA — **Fait le 10 déc.**
- 185 Délais de traitement — Partiel. 186 Alertes de dysfonctionnement — Fait. 187–188 Rapports direction/investisseurs — Absent.
- 189 Commercial séparé de l'institutionnel — Fait. 190 Supervision des intégrations — Fait.

## Technique (191–200)
- 191 Documentation — Fait (docs/exploitation.md, AGENTS.md). 192 Compilation reproductible — Fait. 193 Docker — Fait (Dockerfile, docker-compose).
- 194 Environnements séparés — Partiel. 195–196 Réversibilité, dépendances — Partiel (copie isolée Hostinger documentée).
- 197 Tâches différées centralisées — Fait. 198 Supervision serveurs — Partiel. 199 Plan de continuité — Partiel. 200 Restauration indépendante — Hors code.
