# Copie d’essai Hostinger — préparation autorisée le 29 novembre à 17:38 UTC

## Contrôles effectués
- VPS en fonctionnement, 2 CPU, 8 Go de mémoire, 100 Go disque.
- Deux relevés de la dernière heure : CPU 0,21–0,23 %, mémoire utilisée environ 0,50 Go, disque utilisé environ 1,72 Go. Ce sont des observations ponctuelles, pas une validation de capacité ou une garantie de charge.
- Le connecteur Hostinger refuse la liste des projets Docker : le système installé ne prend pas en charge Docker Manager. Cela **ne démontre pas l’absence de Docker** sur le serveur.
- SSH externe disponible et service SSH du VPS joignable (contrôle réseau uniquement) ; aucune commande exécutée sur le VPS, aucune clé ajoutée au serveur, aucun port ouvert, aucune réinstallation.

## Étape bloquée
La copie n’est pas déployée. La nouvelle demande d’Olivier à 17:43 autorise la préparation d’une clé ED25519 dédiée pour `sankofa-deploy`, répertoire `/opt/sankofa-one`. Clé publique fournie séparément ; privée créée hors dépôt, protégée en mode 600, jamais exportée. Cet environnement est temporaire : sa conservation après redémarrage n’est pas garantie et il n’est pas un coffre de déploiement permanent. Avant connexion, attendre l’installation de la clé publique par l’administrateur et l’empreinte SSH hôte vérifiée par un canal indépendant. Le script `scripts/hostinger-preflight.sh` reste une préparation locale en lecture seule : il ne lit ni configurations, ni clés, ni données applicatives.

### Vérification du 29 novembre à 17:50 UTC
- L’empreinte ED25519 relevée sur le réseau correspond exactement à celle fournie par Olivier depuis sa console ; contrôle strict de la clé hôte activé pour le test.
- Une seule tentative non interactive, avec la clé dédiée et le compte `sankofa-deploy`, a été refusée (`Permission denied`). L’accès n’est donc pas établi : présence du compte, installation de la clé publique et droits restent à vérifier par l’administrateur.
- Aucun mot de passe essayé, aucun accès root tenté, aucune commande exécutée sur le serveur ; existence et droits de `/opt/sankofa-one` non vérifiés. Aucun déploiement ni changement de services, relais, Meta ou DNS.

### Diagnostic du refus à 17:52 UTC
- Nouvelle tentative limitée à `publickey`, authentification par mot de passe et interactive explicitement désactivées. Le serveur reçoit la clé dédiée mais ne l’accepte pas pour `sankofa-deploy` ; aucun ordre distant exécuté.
- Journal serveur relevé par Olivier (29 nov. 17:56) : `Connection closed by invalid user sankofa-deploy`. Cause : le compte `sankofa-deploy` n’existe pas pour sshd (la clé a sans doute été posée sous un autre compte, par exemple root). À vérifier avec `getent passwd sankofa-deploy`, puis créer le compte et y placer la clé ; aucune modification faite par l’assistant.
- L’empreinte de la clé utilisée correspond à celle de la clé publique fournie. Ni le réseau, ni une discordance d’identité hôte, ni une confusion entre ces deux clés ne sont en cause dans cet essai.
- Cause précise non observable sans les journaux et les réglages locaux : compte, emplacement de clé, droits ou restrictions restent à examiner depuis la console existante. Guide de commandes strictement en lecture seule dans `.lovable/reviews/ssh-diagnostic.md`.

## Isolation à respecter après ouverture de l’accès
- Répertoire distinct et nom de projet inédit ; vérifier d’abord qu’ils n’existent pas.
- Aucune réinstallation du VPS pour obtenir Docker Manager ; aucun arrêt de services actuels, modification DNS ou changement au relais CinetPay.
- Aucun montage de répertoire de production, aucun secret Cloud ou connecteur réel, aucun callback Meta/paiement réel dans l’essai.
- Base et stockage distincts ; données fictives au départ, puis copie autorisée seulement après sauvegarde/export vérifiés.
- Aucune exposition publique avant contrôle d’accès et HTTPS ; premier serveur sur interface locale uniquement.
- Ne pas brancher la copie sur les données de production pour contourner l’absence d’export.
- Préparer et tester le serveur TanStack SSR complet, pas une simple copie HTML ; sortie de compilation indépendante encore non réceptionnée.
- Déployer seulement après contrôle des ressources, de l’accès et de la sauvegarde ; vérifier démarrage, connexion, droits, documents et absence d’appels IA avant de déclarer l’autonomie.

## Livrables préparés
Source exportable sans `.env`, dépendances installées ou sorties de compilation ; exemple de noms de variables ; audit des dépendances et étapes de restauration dans `docs/autonomie-production.md`. L’archive ne contient pas la base réelle, les comptes Auth ni les objets hébergés pointés par les fichiers `.asset.json`.