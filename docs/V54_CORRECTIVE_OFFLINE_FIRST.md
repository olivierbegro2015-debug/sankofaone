# SANKOFA ONE — V5.4 corrective + offline-first

**Base :** `c4ad68c02996d8dca298defffc4be4a50702ab46` (13 novembre 2026).  
**Branche :** `sankofa-v5-4-corrections-offline-first`.  
**Statut :** proposition de code, **non fusionnée / non publiée**.  
**Principe :** aucun effacement de données Supabase, aucune modification de RLS, de clé ou de logo.

## 1. Modifications concrètes

### Mode hors connexion sécurisé
- `src/one/offlineVault.ts` : IndexedDB, AES-256-GCM, PBKDF2-SHA256 (310 000 itérations), sel aléatoire, phrase secrète non exportée et clé uniquement en mémoire.
- Activation volontaire depuis **Paramètres → Mon espace hors connexion** ; verrouillage, suppression locale, état des snapshots et des brouillons.
- Snapshots **minimisés** et chiffrés : résumé du profil entreprise et trois champs de brouillon (`companyName`, `activity`, `address`) avec numéro de révision. **Aucune CNI, contenu de fichier, numéro fiscal, document, mot de passe, OTP, token d'API, donnée financière, signature ou état de paiement n'est mis en snapshot.**
- `src/one/api.ts` supprime l'ancien cache GET privé en clair et désactive totalement le rejeu automatique de l'ancienne file localStorage non idempotente. Anciennes files conservées uniquement pour revue/suppression expresse dans l'interface (jamais exécutées).
- `src/one/OfflineCenter.tsx` : synchronisation manuelle uniquement après authentification en ligne, contrôle du deuxième facteur WhatsApp et vérification que l'entreprise et le dossier sont toujours accessibles. Une seule opération permise : PATCH d'un **brouillon de formalisation** avec exactement trois champs non sensibles.
- `src/one/engine.server.ts` accepte `expectedRevision` sur le PATCH d'un brouillon seulement, compare à la révision courante et applique la condition SQL existante de concurrence optimiste, sinon erreur 409.
- Les autres écritures sensibles exigent toujours Internet : dépôt, immatriculation, facture certifiée FNE, paiement, signature, création officielle, approbation, preuve juridique, upload de pièces, droits administrateurs, consentements.
- `public/offline.html` : application de secours indépendante utilisable au **redémarrage sans connexion** après la première visite en ligne et installation du SW. Elle déverrouille le coffre et permet l'édition chiffrée des trois champs de brouillon. Synchronisation exclusivement dans l'application principale après reconnexion.
- `vite.config.ts` et `src/one/pwa.ts` : cache de ressources statiques, HTML public limité, **aucune mise en cache SW du HTML authentifié**, APIs, fonctions serveur ou documents. Les navigations réseau impossibles basculent vers `offline.html`.
- Le mode hors connexion n'est pas un substitut à l'authentification distante ; les résumés ne constituent pas de nouveaux états officiels. Si la phrase secrète est oubliée, les données locales ne sont pas récupérables. L'appareil partagé doit être verrouillé et les données effacées à la sortie si nécessaire.

### Parcours métier et commercial
- Comptabilité simplifiée désormais accessible dans l'espace Gérer par un bouton de bascule avec le Journal expert ; chargement différé.
- Aucune hypothèse de TVA ivoirienne pour les autres pays ; le tableau SYSCOHADA est réservé à la zone OHADA, et les chiffres restent préparatoires.
- Abonnement TPE/PME désormais calculé **côté serveur pour l'entreprise active** via `GET /v2/businesses/:id/subscription`. Le client n'élève jamais les privilèges en local.
- `DossierExpress` : sauvegarde explicite des brouillons non sensibles dans le coffre chiffré, reprise locale et entrée de paiement SANKOFA `FORMALISATION` hors Entreprenant gratuit.
- Factures et contrats automatiquement contrôlés portent un libellé de projet **non validé juridiquement**, une facture préparatoire n'est pas certifiée FNE. Les actes officiels ne sont pas simulés.
- Prix et règles d'authentification, WhatsApp Business, RLS, documents et historique métier conservés.

## 2. Limitations restantes (ne jamais promettre le contraire)

- Cette V5.4 ne rend pas **toutes** les fonctionnalités utilisables hors connexion. Les données synchronisables sont volontairement limitées aux projets non sensibles. Aucune pièce d'identité ne peut être importée hors ligne.
- Le bot WhatsApp reste à enrichir : l'équivalence complète Web/WhatsApp n'est pas réalisée.
- L'intégration administrative e-GUFE/CEPICI, la certification FNE, les signatures qualifiées et les autorisations ARTCI nécessitent des contrats, preuves et validations externes.
- Le moteur des règles fiscales doit encore être vérifié pays par pays ; les échéances non confirmées sont indicatives.
- Le module de financement n'est pas encore un scoring bancaire complet et la marketplace nécessite des prestataires référencés.
- Le convertisseur DOCX→PDF existant ne garantit pas la fidélité graphique d'un document complexe ; ne pas considérer une sortie comme une approbation juridique.
- Le problème structurel de `OneApp.tsx` et `engine.server.ts` très couplés n'est que partiellement traité (lazy loading de la comptabilité). Prévoir ensuite une refactorisation par module, instrumentation LCP/INP et tests mobiles.

## 3. Plan de validation avant fusion

Automatique (CI ajoutée dans `.github/workflows/v54-ci.yml`) :

```sh
bun install --frozen-lockfile
bun run test
bunx tsc --noEmit
bun run build
```

Tests fonctionnels manuels obligatoires sur au moins Chrome Android et navigateur desktop :

1. En ligne, activer le coffre via mot de passe de 12+ caractères ; sauvegarder un dossier de formalisation brouillon ; vérifier déchiffrement avec phrase correcte, refus avec mauvaise phrase.
2. Couper données mobiles et Wi-Fi, fermer complètement l'onglet, relancer la PWA à son URL : l'écran de secours doit s'afficher et permettre l'édition des champs non sensibles après déverrouillage.
3. Vérifier qu'aucun document d'identité, mot de passe, clé de signature, données de paiement ou HTML privé n'est présent en clair dans CacheStorage / localStorage / IndexedDB.
4. Tester avec deux comptes et deux entreprises : jamais de lecture croisée. Vérifier le verrouillage après déconnexion.
5. Tester un conflit : modifier le même brouillon sur deux appareils, puis synchroniser l'ancien ; le serveur doit répondre 409 et conserver la dernière version officielle.
6. Simuler connexion perdue pendant un PATCH : une réponse incertaine ne doit jamais créer un second envoi automatique.
7. Vérifier interdiction des paiements, signatures, téléversements, validations et actes officiels hors réseau.
8. Contrôler un abonnement TPE, un PME, un paiement PENDING, un abonnement expiré et le changement d'entreprise.
9. Contrôler la gratuité Entreprenant et le parcours de paiement formalisme hors frais officiels, via prestataire **en environnement test** uniquement.
10. Vérifier les accès RLS, OTP WhatsApp, droits d'administrateur, contrats, PDF et calendriers juridiques existants sans régression.

## 4. Mise en production prudente

- Faire une revue du diff, exécuter la CI, valider le mode offline après installation sur vrais smartphones.
- Faire signer une recette juridique par LEGALIS AFRICA, notamment pour les libellés de factures et contrats.
- Vérifier les paramètres existants `PUBLIC_APP_URL`, `SANKOFA_PUBLIC_URL`, les clés du prestataire de paiement et l'activation Meta sans exposer leur valeur.
- Réviser la CSP et l'audit confidentialité PWA/ARTCI avant lancement public massif.
- **Fusionner uniquement après tests**. La branche séparée permet de revenir à la version `c4ad68c` sans supprimer ni migrer des données.
- Aucun fichier de logo n'a été modifié. Seuls les JPEG officiels fournis sont autorisés pour les prochains supports.
