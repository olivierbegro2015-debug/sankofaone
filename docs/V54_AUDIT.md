# Sankofa One — audit et correctif V5.4 « Offline-first »

Statut : **non déployé**. Appliqué depuis le cahier V5.4 sur le code existant ; la branche GitHub de ChatGPT
(`sankofa-v5-4-corrections-offline-first`) n'était pas accessible. Maquettes et logos inchangés.

## Lot 0 — existant / corrigé / incomplet / absent

| Sujet | Avant (V5.3) | Après (V5.4) | Fichiers |
|---|---|---|---|
| Pages HTML en cache SW | Toutes les navigations en cache « pages » (risque de pages privées) | Aucune page en cache ; écran anonyme `/offline.html` ; ancien cache supprimé | vite.config.ts, src/one/pwa.ts, public/offline.* |
| Réponses API en clair | Copie localStorage par compte | Supprimée et purgée | src/one/api.ts |
| File d'écritures | Rejeu automatique au retour réseau | Supprimé ; anciennes actions visibles et supprimables, jamais rejouées (REC-031) | src/one/api.ts, OfflineCenter.tsx |
| Coffre local | Absent | IndexedDB chiffré AES-GCM 256 / PBKDF2 310 000, phrase ≥ 12, clé en mémoire, verrouillage 10 min / 60 s en arrière-plan, TTL 30 j, AAD liée au compte (REC-005…010, 037) | src/one/offlineVault.ts |
| Synchronisation | Absente | Manuelle, Web Lock, idempotente (`sync_operations`), révision vérifiée, états LOCAL_DRAFT…REJECTED, résultat inconnu jamais renvoyé sans action (REC-011…014, 036) | offlineSync.ts, engine.server.ts |
| Conflits | Écrasement possible | 409 REVISION_CONFLICT, écran comparatif, nouvelle opération depuis la version serveur | engine.server.ts, OfflineCenter.tsx |
| Modifications concurrentes en ligne | Pas de contrôle | `expectedRevision` sur le dossier express | DossierExpress.tsx, engine.server.ts |
| Abonnement | Paiement d'un compte valable pour toutes ses entreprises | Rattaché à l'entreprise payée, réservé par son dirigeant (REC-020, 035) | migration 0036, payments.functions.ts, engine.server.ts, OneApp.tsx, Subscriptions.tsx |
| Entreprenant CI | Paiement formalisation techniquement possible | Refusé côté serveur (REC-021) | payments.functions.ts |
| Libellés | « Validé en interne » pour un contrôle automatique | « Contrôle automatique — non revu par un juriste » ; exports « non certifié FNE » / « non validé par un avocat » (REC-022, 024) | reviewStatus.ts, RecordsView.tsx, Insights.tsx |
| Paiement hors ligne | Erreur réseau générique | Refus explicite, aucun paiement lancé (REC-017) | Subscriptions.tsx |
| Revue des contrats | « Validé » sans distinction | Statuts projet / contrôle automatique / en attente / relu (nom, date, version) / signé ; anciennes validations sans trace = contrôle automatique (REC-024, 025) | reviewStatus.ts, RecordsView.tsx, engine.server.ts |
| Word → PDF | PDF simplifié sans mention | Chaque page porte « Version PDF simplifiée — le fichier Word fait foi » (REC-026) | docxPdf.server.ts |
| Échéances | Date affichée sans réserve | « Prochaine échéance (indicative, à vérifier) » (REC-027) | Insights.tsx |
| Comptabilité hors OHADA | SYSCOHADA proposé partout | Réservé aux 17 États OHADA (écran et serveur) ; ailleurs « en préparation » (REC-028) | accountingFramework.ts, LedgerView.tsx, engine.server.ts |
| Écrans 320 px | Débordements (barre du haut, offres, entreprenant, paramètres) | Corrigés, vérifiés sur 9 écrans (REC-039) | v5/v31.css |

## Incomplet / dépendances externes
- Ligne « TVA selon régime » (§15.3) : 0 % sur décision du propriétaire (SANKOFA_VAT_RATE, simulator.ts). Pagination d'affichage (§16.1) : 50 éléments par page (pagination.ts, Pager.tsx) ; le serveur renvoie encore la liste complète de l'espace de travail.
- REC-038/039/040 : tests sur appareils réels (Samsung A-series, Android Go, WebView) — appareil physique nécessaire.
- WhatsApp Business (Meta), JoonaPay marchand, Google Maps, CEPICI/e-TribCom : en attente côté propriétaire.

## Tests
`bunx vitest run` : src/one/offline.test.ts, offlineVault.test.ts (IndexedDB simulée), reviewStatus.test.ts, accountingFramework.test.ts, subscriptionRules.test.ts + suite existante (528 tests).

## Retour arrière
Remettre la version précédente du projet ; la table `sync_operations` et la fonction `prepare_sankofa_payment(…, p_business)` peuvent rester (inutilisées).
