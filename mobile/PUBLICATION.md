# Signature et publication — Sankofa One

## État actuel (mis à jour le 18 décembre 2026)

- Projets Android et iOS prêts dans le dépôt, identifiant `com.sankofaone.app`, version 1.0, numéro de compilation 1.
- Les deux applications chargent le site publié `https://www.sankofaone.com` (vérifié en ligne le 18 décembre 2026).
- Autorisations déclarées le 18 décembre : appareil photo, photos et micro sur iPhone (textes d’explication en français) ; appareil photo et micro sur Android, demandés seulement quand l’utilisateur photographie une pièce ou parle à Djeli.
- La suppression du compte existe dans l’application (« Mes données »), comme l’exigent les deux boutiques.
- Aucun APK/AAB/IPA signé n’a été produit et rien n’a été déposé : cet environnement n’a ni Android Studio, ni Mac/Xcode, ni vos clés de signature, ni accès à vos comptes Google Play et Apple Developer.
- Restent donc à faire sur vos équipements et vos comptes : compiler, signer, tester sur de vrais téléphones, créer les fiches et soumettre (étapes ci-dessous).

## Ce qui exige vos comptes

| Étape | Compte Google Play | Compte Apple Developer |
|---|---|---|
| Préparer le code et les visuels | Non | Non |
| Compiler Android et créer une clé de signature locale | Non | Sans objet |
| Tester Android en installation directe | Non | Sans objet |
| Créer la fiche Google Play, tests via Play, signature Play et publication | Oui | Non |
| Développer dans le simulateur iOS sur Mac | Non | Pas d’adhésion payante nécessaire |
| Distribution TestFlight/App Store, certificats et profils de distribution iOS | Non | Oui, adhésion active |
| Accepter les contrats et compléter la vérification de l’éditeur | Oui, pour Google | Oui, pour Apple |

Les applications doivent appartenir à vos comptes ou à ceux de votre société. Vous acceptez les contrats et complétez les vérifications d’identité directement auprès des plateformes. Invitez ensuite un intervenant avec un rôle adapté si nécessaire ; ne partagez jamais votre mot de passe ni un code de double authentification dans le chat.

## Android — ordre de publication

1. **Sans compte développeur :** installer Android Studio, les SDK et le JDK compatibles avec la version de Capacitor ; publier le site puis lancer `bun run mobile:sync` et `bun run mobile:android`.
2. **Sans compte développeur :** tester sur un téléphone Android, notamment connexion, documents, clavier, signature tactile, liens externes et retours de paiement.
3. **Sans compte développeur :** dans Android Studio, utiliser *Build → Generate Signed Bundle / APK → Android App Bundle*. Créer une clé d’envoi dans un keystore sécurisé, sélectionner la version release et produire un AAB signé. Conserver hors dépôt le keystore, l’alias et les mots de passe ; garder une sauvegarde chiffrée contrôlée par l’éditeur.
4. **Votre compte Google obligatoire :** créer/valider le compte Play Console, choisir le type personnel ou organisation correspondant à l’éditeur réel et terminer les vérifications demandées.
5. **Votre compte Google obligatoire :** créer l’application « Sankofa One », configurer Play App Signing et déposer l’AAB dans un canal de test. Distinguer la clé d’envoi conservée par l’éditeur de la clé de signature de l’application gérée par Play.
6. **Votre compte Google obligatoire :** compléter la fiche, les captures d’écran, la catégorie, les coordonnées de support, les pays, la classification, les déclarations de publicité, la rubrique sécurité des données et l’accès fourni aux examinateurs.
7. **Votre compte Google obligatoire :** pour un compte personnel créé après le 13 novembre 2023, effectuer un test fermé avec au moins 12 testeurs inscrits continuellement pendant 14 jours, puis demander l’accès à la production. Vérifier les conditions affichées pour votre compte ; un test interne ne remplace pas cette étape.
8. **Votre compte Google obligatoire :** soumettre la version, répondre aux remarques et choisir une mise à disposition progressive après acceptation.

Le fichier attendu est normalement `android/app/build/outputs/bundle/release/app-release.aab`, selon les variantes configurées. La signature n’est pas configurée dans le dépôt ; aucun secret fictif ne remplace la clé de l’éditeur.

## iOS — ordre de publication

1. **Sans adhésion payante :** préparer un Mac équipé de Xcode compatible, lancer `bun run mobile:sync`, puis `bun run mobile:ios`. Tester les écrans dans le simulateur ; cela ne constitue pas un test de distribution sur appareil.
2. **Votre compte Apple obligatoire :** adhérer à l’Apple Developer Program pour l’éditeur réel. Pour une organisation, préparer sa dénomination juridique, son autorité de signature et le numéro D‑U‑N‑S demandé par Apple. Activer la double authentification du compte Apple.
3. **Votre compte Apple obligatoire :** enregistrer l’identifiant d’application et créer la fiche dans App Store Connect avec le même Bundle ID.
4. **Votre compte Apple obligatoire :** dans Xcode → cible App → *Signing & Capabilities*, sélectionner votre équipe. La signature automatique peut gérer les certificats et profils ; sans équipe, l’application n’est pas signée pour la distribution.
5. **Votre compte Apple obligatoire :** sélectionner une destination générique iOS, puis *Product → Archive → Distribute App → App Store Connect*. Téléverser avec un rôle autorisé ; aucun certificat ni profil privé ne doit être commité.
6. **Votre compte Apple obligatoire :** tester via TestFlight sur des iPhone réels. Les tests externes peuvent exiger une revue bêta. Valider microphone, pièces, PDF, signature, paiements et connexion avant soumission.
7. **Votre compte Apple obligatoire :** renseigner description, captures iPhone/iPad selon les appareils ciblés, support, confidentialité, classification, disponibilité, déclaration de chiffrement et notes de revue.
8. **Votre compte Apple obligatoire :** sélectionner la compilation, fournir un compte client dédié à la revue si nécessaire et soumettre. Ne jamais fournir votre compte administrateur aux examinateurs. Après acceptation, choisir publication manuelle ou automatique.

## Obstacles à lever avant soumission

- **Tests natifs non réalisés :** cet environnement n’a ni SDK Android ni Mac/Xcode. Les tests navigateur ne remplacent pas ceux des applications.
- **Suppression du compte :** le parcours existe dans « Mes données » ; indiquer aussi son adresse web dans la fiche Google Play.
- **Abonnements :** vérifier les règles de paiement des boutiques pour les fonctionnalités numériques avant de proposer CinetPay dans les applications. Distinguer honoraires de prestations réelles et abonnements numériques ; ne pas présumer une exemption.
- **Voix et fichiers :** adapter les accès natifs si nécessaire et déclarer uniquement les permissions réellement utilisées. La voix Web Speech et les téléchargements du navigateur ne sont pas garantis dans les vues natives.
- **Confidentialité :** les déclarations doivent refléter les données réellement traitées (identité, coordonnées, documents, données d’entreprise, conversations IA et prestataires). Faire valider les textes, durées et bases de conservation.
- **Valeur mobile :** une simple enveloppe de site peut être refusée, notamment selon la règle Apple 4.2 ; l’approbation n’est jamais garantie.
- **Dépendances :** effectuer un contrôle actualisé des bibliothèques avant diffusion ; leur sécurité n’a pas été réévaluée pendant cette préparation documentaire.

## Frais et règles à confirmer dans vos comptes

- Google Play : inscription à 25 USD, paiement unique selon la documentation officielle consultée.
- Apple : adhésion payante à renouveler ; confirmer le montant applicable dans l’inscription officielle avant paiement.
- Google a annoncé une transition de vérification des développeurs Android et d’enregistrement des packages en 2026 : vérifier les actions demandées dans votre Play Console, sans présumer que la création de la fiche suffit.
- Ces frais sont distincts des honoraires Sankofa One et d’éventuels coûts d’appareils, de Mac ou de prestations de publication.

## Sources officielles

- Apple — [inscription](https://developer.apple.com/programs/enroll/), [D‑U‑N‑S](https://developer.apple.com/help/account/membership/D-U-N-S/), [App Store Connect](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-workflow/), [règles de revue](https://developer.apple.com/app-store/review/guidelines/), [confidentialité](https://developer.apple.com/app-store/app-privacy-details/).
- Google — [compte et frais](https://support.google.com/googleplay/android-developer/answer/6112435?hl=fr), [signature](https://support.google.com/googleplay/android-developer/answer/9842756?hl=fr), [tests obligatoires](https://support.google.com/googleplay/android-developer/answer/14151465?hl=fr), [sécurité des données](https://support.google.com/googleplay/android-developer/answer/10787469?hl=fr), [suppression de compte](https://support.google.com/googleplay/android-developer/answer/13327111?hl=fr), [enregistrement des packages](https://support.google.com/googleplay/android-developer/answer/16984799?hl=fr).

Guide préparé le 4 novembre 2026 ; les boutiques peuvent faire évoluer leurs conditions. Les comptes, contrats et statuts de validation de l’éditeur n’ont pas été consultés.

## Validation finale

La checklist opérationnelle ci-dessous précise où exécuter chaque action. Une case vide signifie « à réaliser ou à vérifier », pas « déjà livré ».

- [ ] Éditeur légal, identifiant et URL définitifs confirmés.
- [ ] Comptes développeur créés et vérifiés.
- [ ] Site publié ; accès administrateur toujours réservé au propriétaire.
- [ ] Tests appareils et parcours de suppression terminés.
- [ ] Paiements des boutiques et protection des données validés.
- [ ] AAB Android et archive iOS signés sans secret dans le dépôt.
- [ ] Fiches, déclarations, accès examinateur et tests boutiques terminés.
- [ ] Soumission acceptée puis publication autorisée par l’éditeur.

## Checklist opérationnelle, étape par étape

### Repères

- **ICI** : préparation dans ce projet, sans connexion à vos comptes développeur. Les corrections fonctionnelles indiquées restent à réaliser ; cette checklist ne les implémente pas.
- **POSTE ANDROID** : votre ordinateur avec Android Studio et un téléphone ; pas de compte Play requis pour compiler et signer localement.
- **MAC** : votre Mac avec Xcode ; les étapes de distribution exigent aussi votre équipe Apple.
- **GOOGLE** : votre Play Console, ou un intervenant invité avec les droits nécessaires.
- **APPLE** : votre Apple Developer / App Store Connect, ou un intervenant invité avec les droits nécessaires.

### 1 — Préparer ici avant toute signature

- [ ] **ICI + décision de l’éditeur** — Confirmer le nom Sankofa One, l’éditeur légal, `com.sankofaone.app`, les pays de lancement et les langues réellement prises en charge. Résultat : identité commune aux projets et aux fiches boutiques.
- [ ] **ICI + autorisation de publication** — Publier le site à une adresse HTTPS stable et l’ouvrir hors prévisualisation. Mettre cette origine dans `SANKOFA_MOBILE_URL` (obligatoire), puis synchroniser les projets. Résultat : l’application ne dépend plus d’une adresse de prévisualisation.
- [ ] **ICI** — Préparer titre, descriptions, coordonnées de support, icônes et liste des captures à produire sur appareils. Résultat : dossier de fiche boutique ; les dimensions finales seront celles demandées par chaque portail.
- [ ] **ICI + validation de l’éditeur** — Préparer l’inventaire des données et prestataires, les liens publics de confidentialité/support et les durées de conservation. Résultat : réponses documentées pour App Privacy et Data safety, sans déclarer à tort « aucune donnée collectée ».
- [ ] **ICI** — Vérifier et compléter la suppression du compte dans l’application et la demande web pour Google ; tester les droits et préciser les données conservées légalement. Résultat : parcours réellement utilisable avant revue.
- [ ] **ICI + validation des règles boutiques** — Déterminer quels paiements correspondent à des prestations et lesquels débloquent des fonctionnalités numériques ; adapter le parcours si les achats intégrés sont requis. Résultat : décision documentée, pas de contournement présumé avec CinetPay.
- [ ] **ICI** — Vérifier les permissions et les parcours natifs à adapter : voix, photos/fichiers, liens de connexion, PDF et paiements. Résultat : aucune permission sans usage et aucun bouton promis mais inopérant.
- [ ] **ICI** — Refaire les tests pertinents et le contrôle de sécurité après les corrections. Résultat : anomalies bloquantes traitées avant création des versions candidates.
- [ ] **ICI + éditeur** — Préparer un compte client de revue à données non sensibles et des instructions d’accès fiables, y compris pour les codes de connexion. Transmettre les accès uniquement dans les champs sécurisés des boutiques, jamais les accès administrateur.

### 2 — Android : signer sur votre ordinateur

- [ ] **POSTE ANDROID** — Installer Android Studio, SDK et JDK compatibles ; récupérer les sources sans secrets et ouvrir le projet avec `bun run mobile:android` après synchronisation.
- [ ] **POSTE ANDROID** — Vérifier l’identifiant, `versionName` et `versionCode` ; augmenter `versionCode` à chaque nouveau dépôt. Vérifier le niveau Android cible exigé par Play au moment de la soumission.
- [ ] **POSTE ANDROID** — Installer une version de test sur un téléphone et parcourir la grille de tests de la section 4 avant de signer la candidate.
- [ ] **POSTE ANDROID** — Ouvrir *Build → Generate Signed Bundle / APK → Android App Bundle* ; créer ou sélectionner le keystore et l’alias de clé d’envoi appartenant à l’éditeur.
- [ ] **POSTE ANDROID** — Sauvegarder le keystore et ses informations de récupération dans un stockage chiffré distinct du dépôt ; contrôler que l’éditeur peut les retrouver. Ne pas envoyer la clé ni son mot de passe dans le chat.
- [ ] **POSTE ANDROID** — Choisir la variante `release` et produire l’AAB signé. Résultat attendu : `app-release.aab`, avec identifiant et version contrôlés ; un APK de debug ne convient pas à la soumission.

### 3 — Android : tester et soumettre dans Google Play

- [ ] **GOOGLE — titulaire** — Créer le compte, régler l’inscription et terminer les vérifications d’identité/organisation ainsi que les contrats demandés ; inviter les intervenants plutôt que partager le compte.
- [ ] **GOOGLE** — Créer la fiche avec le nom, la langue principale et la catégorie ; confirmer l’identifiant lors du premier dépôt, avant de figer la publication.
- [ ] **GOOGLE** — Activer/configurer Play App Signing ; vérifier l’association de la clé d’envoi. Résultat : Play reconnaît l’AAB signé et gère la signature distribuée.
- [ ] **GOOGLE** — Déposer l’AAB dans le canal de test interne, ajouter les testeurs et leur communiquer le lien d’inscription ; attendre que la version soit disponible.
- [ ] **GOOGLE + TÉLÉPHONES** — Installer depuis Google Play, et non seulement depuis Android Studio ; exécuter la section 4 et consigner la version, l’appareil et les résultats.
- [ ] **GOOGLE — si compte personnel concerné** — Pour un compte personnel créé après le 13 novembre 2023 : organiser un test fermé avec au moins 12 testeurs inscrits continuellement pendant 14 jours, puis demander l’accès à la production avec les réponses sur les tests. Confirmer la règle affichée dans votre console.
- [ ] **GOOGLE** — Compléter captures, description, contact, confidentialité, Data safety, publicité, public cible, classification, accès examinateur et lien web de suppression ; vérifier aussi les démarches de vérification Android demandées.
- [ ] **GOOGLE** — Lever les erreurs de la console et créer la version de production avec notes et pays de distribution. Si la candidate change, déposer un nouveau `versionCode` et retester les parcours affectés.
- [ ] **GOOGLE — éditeur autorisé** — Envoyer pour examen ; répondre aux remarques sans promettre une date d’acceptation, puis déclencher la diffusion selon les réglages de publication retenus.
- [ ] **GOOGLE + TÉLÉPHONE** — Vérifier la fiche publique et installer la version publiée ; tester connexion et documents, puis surveiller les erreurs et avis.

### 4 — Grille commune de tests sur appareils réels

À répéter sur Android depuis Play et sur iPhone depuis TestFlight. Tester iPad aussi si la fiche cible cet appareil. Pour chaque ligne, conserver modèle, système, numéro de compilation et résultat ; les captures ne doivent pas exposer de CNI, de document privé ou de secret.

- [ ] Première ouverture, logo, pays, langues, arabe droite-à-gauche, clavier et défilement : aucun écran vide ni contrôle inaccessible.
- [ ] Inscription, confirmation et connexion e-mail/OTP, récupération et déconnexion : accès correct au compte et messages compréhensibles. Ne pas annoncer les SMS tant que leur envoi réel n’est pas activé et testé.
- [ ] Simulateur → sauvegarder/poursuivre → inscription → espace client : données et navigation cohérentes.
- [ ] Formalisation : ajout de pièce de test, proposition OCR confirmée par le client, soumission, suivi et lecture du document généré ; aucune fausse preuve officielle.
- [ ] Contrat : génération, signature tactile avec consentement, nouveau PDF signé lisible et original préservé.
- [ ] Photo/fichier, refus puis autorisation des permissions, téléchargement et partage/ouverture de PDF : résultat accessible sur l’appareil.
- [ ] Djeli : texte, langue choisie, lecture vocale et microphone si effectivement pris en charge ; refus du microphone géré sans blocage.
- [ ] Liens officiels et assistance : ouverture correcte, puis retour dans Sankofa One.
- [ ] Paiement, seulement lorsque le service réel et le parcours boutique sont validés : succès, annulation, retour dans l’app et statut relu ; aucun abonnement attribué sur la seule redirection.
- [ ] Perte de réseau puis retour, fermeture/réouverture et changement de compte : limites hors ligne explicites, aucune donnée d’un autre utilisateur ni écriture doublonnée.
- [ ] Suppression du compte : demande accessible, confirmation et traitement conformes aux règles de conservation annoncées.

**Critère de passage :** aucun échec bloquant sur les fonctionnalités proposées à la revue. Une fonctionnalité non disponible doit être corrigée ou exclue de l’offre et des descriptions avant soumission.

### 5 — iOS : configurer et signer avec votre équipe Apple

- [ ] **APPLE — titulaire** — Activer l’adhésion Apple Developer, la double authentification et les contrats ; pour une organisation, terminer la vérification juridique/D‑U‑N‑S demandée. Inviter un intervenant avec les droits nécessaires si besoin.
- [ ] **APPLE** — Enregistrer le Bundle ID définitif, puis créer la fiche Sankofa One dans App Store Connect avec cet identifiant, un SKU interne unique et la langue principale.
- [ ] **MAC** — Installer Xcode et synchroniser les sources ; ouvrir `bun run mobile:ios`, vérifier le Bundle ID, la version et le numéro de compilation. Utiliser un nouveau numéro pour chaque candidate déposée.
- [ ] **MAC + APPLE** — Dans la cible App, ouvrir *Signing & Capabilities*, sélectionner votre équipe et activer la signature automatique, ou fournir des profils valides gérés par l’éditeur. Résultat : aucune erreur de signature et profils adaptés à la distribution.
- [ ] **MAC** — Tester dans le simulateur puis sur un iPhone réel ; vérifier les permissions et les usages déclarés. Le simulateur seul ne valide ni microphone ni distribution.
- [ ] **MAC + APPLE** — Sélectionner une destination iOS générique, lancer *Product → Archive*, puis valider l’archive dans Organizer. Corriger les erreurs avant envoi.
- [ ] **MAC + APPLE** — Choisir *Distribute App → App Store Connect* et téléverser avec un rôle autorisé. Résultat : compilation traitée et visible dans App Store Connect ; aucun certificat privé stocké dans le dépôt.

### 6 — iOS : TestFlight et soumission App Store

- [ ] **APPLE** — Compléter les informations de conformité/chiffrement demandées pour rendre la compilation testable ; ne pas répondre au hasard aux questions de chiffrement.
- [ ] **APPLE** — Ajouter les testeurs internes éligibles ou constituer un groupe externe TestFlight ; fournir les notes et informations requises pour la revue bêta externe le cas échéant.
- [ ] **APPLE + IPHONE/IPAD** — Installer via TestFlight et exécuter la section 4. Corriger les échecs, augmenter le numéro de compilation, téléverser et retester si nécessaire.
- [ ] **APPLE** — Compléter titre, description, mots-clés, captures des appareils ciblés, support, confidentialité, App Privacy, classification, droits sur les contenus, prix et disponibilité.
- [ ] **APPLE** — Sélectionner la compilation testée, remplir les notes de revue et les accès client dédiés ; expliquer la valeur mobile et les services réels sans prétendre à une validation officielle non obtenue.
- [ ] **APPLE — éditeur autorisé** — Vérifier tous les champs obligatoires, ajouter la version à la soumission et envoyer à App Review ; répondre aux remarques et resoumettre si demandé.
- [ ] **APPLE — éditeur autorisé** — Après acceptation, publier manuellement si cette option a été choisie, ou vérifier la publication automatique ; l’envoi à la revue ne signifie pas que l’application est déjà publique.
- [ ] **APPLE + IPHONE/IPAD** — Ouvrir la fiche publique, installer depuis l’App Store et vérifier connexion, documents et liens ; surveiller les erreurs et préparer les mises à jour.

### 7 — Dossier de clôture à conserver

- [ ] Identifiants définitifs, versions publiées, liens des deux fiches et responsable de publication enregistrés.
- [ ] Résultats des tests, déclarations de données et décisions de paiement conservés avec la version concernée.
- [ ] Sauvegarde chiffrée de la clé d’envoi Android et accès de récupération vérifiés par l’éditeur ; échéances Apple suivies, sans secrets dans le projet.
- [ ] Date de renouvellement Apple et procédure de mise à jour des deux boutiques définies.

**Ce qui reste externe à cet environnement :** la compilation et les tests natifs sur vos équipements, la signature liée à vos clés/équipe, la vérification de vos comptes, les contrats, les dépôts et les décisions d’acceptation Apple/Google. Aucune de ces étapes n’est cochée comme réalisée par la préparation du guide.