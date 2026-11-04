# Signature et publication — Sankofa One

## État actuel

- Projets Android et iOS générés, icônes préparées, synchronisation réussie.
- Identifiant provisoire commun : `com.sankofaone.app`. Le confirmer avant création des fiches ; le changer ensuite peut nécessiter une nouvelle application.
- Version initiale : 1.0, numéro de compilation : 1.
- Le site distant doit être publié à une adresse HTTPS stable avant les tests de distribution. La prévisualisation Lovable n’est pas une adresse de distribution.
- Aucun APK/AAB/IPA signé n’a été produit. Aucune soumission aux boutiques n’a été effectuée.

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
7. **Votre compte Google obligatoire :** remplir les conditions de test affichées pour votre compte avant de demander l’accès à la production. Ne pas confondre un test interne avec la qualification pour la production.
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

- **Site non publié :** la version mobile charge le site hébergé ; une application ne doit pas être distribuée avec une adresse non disponible.
- **Tests natifs non réalisés :** cet environnement n’a ni SDK Android ni Mac/Xcode. Les tests navigateur ne remplacent pas ceux des applications.
- **Suppression du compte :** le parcours n’est pas encore implémenté. Prévoir une demande accessible dans l’application et une page web pour Google, en expliquant les obligations légales de conservation ; ne pas supprimer les preuves immuables à l’aveugle.
- **Abonnements :** vérifier les règles de paiement des boutiques pour les fonctionnalités numériques avant de proposer CinetPay dans les applications. Distinguer honoraires de prestations réelles et abonnements numériques ; ne pas présumer une exemption.
- **Voix et fichiers :** adapter les accès natifs si nécessaire et déclarer uniquement les permissions réellement utilisées. La voix Web Speech et les téléchargements du navigateur ne sont pas garantis dans les vues natives.
- **Confidentialité :** les déclarations doivent refléter les données réellement traitées (identité, coordonnées, documents, données d’entreprise, conversations IA et prestataires). Faire valider les textes, durées et bases de conservation.
- **Valeur mobile :** une simple enveloppe de site peut être refusée, notamment selon la règle Apple 4.2 ; l’approbation n’est jamais garantie.
- **Dépendances :** le dernier contrôle a signalé des vulnérabilités dans des bibliothèques existantes ; correction et nouvelle vérification requises avant diffusion.

## Validation finale

- [ ] Éditeur légal, identifiant et URL définitifs confirmés.
- [ ] Comptes développeur créés et vérifiés.
- [ ] Site publié ; accès administrateur toujours réservé au propriétaire.
- [ ] Tests appareils et parcours de suppression terminés.
- [ ] Paiements des boutiques et protection des données validés.
- [ ] AAB Android et archive iOS signés sans secret dans le dépôt.
- [ ] Fiches, déclarations, accès examinateur et tests boutiques terminés.
- [ ] Soumission acceptée puis publication autorisée par l’éditeur.