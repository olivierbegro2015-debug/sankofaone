# Sankofa One — projets Android et iOS

Ces projets Capacitor conservent le site TanStack Start hébergé, les comptes existants et tous les contrôles serveur. Ce sont des projets sources, pas des APK/AAB/IPA signés ni des applications déjà publiées.

## Préparer le lancement

Le guide détaillé de signature, comptes développeur et soumission est dans `mobile/PUBLICATION.md`.
Les textes français, visuels de préparation et informations à fournir pour les fiches sont décrits dans `mobile/FICHES-BOUTIQUES.md` ; les captures finales devront provenir des applications installées.

1. Publier d’abord le site à une adresse HTTPS stable. L’adresse configurée par défaut n’est pas encore publiée. Ne pas distribuer les applications avant cette étape.
2. Si l’adresse change, définir `SANKOFA_MOBILE_URL` avec son origine HTTPS, puis exécuter `bun run mobile:sync`. N’utiliser ni adresse de prévisualisation ni identifiants dans cette variable.
3. Confirmer l’identifiant provisoire `com.sankofaone.app` avant d’enregistrer les applications dans les boutiques.
4. Ouvrir `bun run mobile:android` dans Android Studio (SDK et JDK compatibles requis) ou `bun run mobile:ios` sur un Mac équipé de Xcode.
5. Configurer la signature avec vos comptes développeur. Ne jamais déposer de clés de signature, certificats, profils de distribution ou mots de passe dans le dépôt.

## Contrôles avant distribution

- Tester la connexion par e-mail et code, la récupération de compte, les liens de confirmation et la déconnexion sur de vrais appareils.
- Tester OCR/import d’images, signature tactile, téléchargement des PDF et ouverture des liens e-Impôts/FNE/CinetPay.
- Djeli écrit reste disponible via le site. La reconnaissance vocale Web Speech n’est pas garantie dans les vues mobiles : une adaptation native et des tests appareils sont nécessaires avant de promettre le microphone.
- Vérifier les retours de paiement et les liens externes ; les connexions sociales éventuelles demandent un parcours adapté aux applications mobiles.
- L’application charge un site distant : une première ouverture nécessite Internet. Le mode hors ligne du navigateur ne garantit pas une ouverture hors ligne de cette enveloppe native.
- Préparer politique de confidentialité, déclarations de données, captures d’écran, support, suppression du compte et fiches des boutiques.
- Apple et Google décident de l’acceptation. Une simple enveloppe web peut être refusée ; valider la valeur mobile et les fonctionnalités avant soumission.

## État de cette livraison

Projets natifs et icônes préparés. Compilation, installation sur appareils, signature et publication non vérifiées dans cet environnement Linux sans Android SDK ni Xcode.