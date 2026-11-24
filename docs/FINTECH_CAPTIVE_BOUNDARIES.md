# Fintech captive : périmètre de conception uniquement

## Statut

SANKOFA FINTECH est un nom de travail interne : projet non autorisé et non déployé. Ce document ne constitue ni un agrément, ni une offre de paiement, ni une preuve de validation juridique des prestataires existants.

Source de cadrage : cahier utilisateur « SANKOFA ONE — Paiements et Fintech Captive », version 1.1, 23 novembre 2026, notamment chapitres 21 à 28. Les références réglementaires de ce cahier devront être relues sur les sources officielles avant toute démarche.

## Deux périmètres indépendants

| Périmètre | Application existante | Projet de recherche futur |
|---|---|---|
| Objet | Acheter les prestations Sankofa One auprès d’un prestataire de paiement contractuellement habilité | Étudier une architecture, sans service financier réel |
| Argent | Le prestataire exécute les paiements, selon son contrat | Aucun fonds, portefeuille, compte monétaire ou transfert |
| Données | Données métier existantes protégées par les contrôles d’accès | Données synthétiques uniquement |
| Connexions | Connecteurs marchands déjà présents, sans changement d’activation | Aucun secret, compte marchand, réseau bancaire ou callback de production |
| Interface | Parcours existants, sans menu fintech | Aucune page ni route publique dans cette application |

L’amélioration du paiement marchand doit rester utilisable même si le projet de recherche n’est jamais développé.

## Livrable de cette étape

Cette étape ajoute uniquement le présent cadrage documentaire. Elle ne crée aucun laboratoire, fournisseur, compte, route, tâche planifiée, portefeuille, solde fictif client ou interrupteur de fintech dans l’application. Les contrôles d’infrastructure d’un éventuel laboratoire ne sont pas réalisés ni certifiés par ce document.

## Conditions d’un éventuel laboratoire

Une décision distincte doit autoriser sa création dans un environnement séparé, sans copie automatique des données réelles. Son code doit être absent de l’application déployée ; ses identités, droits, stockage et secrets doivent être distincts. Ses simulations ne doivent produire ni ordre financier exécutable, ni preuve officielle, ni écriture dans les comptes réels.

Même un laboratoire prêt ou des tests réussis ne valent pas autorisation de mise en service. Une éventuelle activité réglementée exige une nouvelle décision, un avis juridique sur les actes réellement fournis, les justificatifs d’habilitation applicables, les contrats et une recette de sécurité et de rapprochement.

## Règles conservées pour le paiement marchand

- Réutiliser les paiements existants et leurs confirmations serveur, sans reconstruire la base ni réécrire les paiements déjà confirmés.
- Garder JoonaPay et la préparation CinetPay ; aucune activation ou demande de clés CinetPay sans instruction spécifique.
- Ne pas basculer vers un autre prestataire après une réponse inconnue sans résoudre la tentative initiale.
- Ne jamais accepter le retour du navigateur comme preuve de paiement.
- Ne collecter ni carte bancaire complète, ni code de paiement, ni PIN opérateur. Les codes de connexion à Sankofa ne sont pas des codes financiers.
- Ne pas ouvrir les ventes des dépôts en région ou des états financiers, ni facturer des dépassements IA par cette seule demande.
- Garder les prix, remises, commissions et exceptions Carte Jeunes déjà approuvés.
- Les frais officiels restent distincts ; aucun encaissement ou reversement pour une autorité ou un tiers n’est ajouté sans validation du circuit juridique.
- Aucune connexion PI-SPI directe, conversion de devises propre, émission de monnaie ou intégration euro numérique n’est activée.
- Aucune publication sans accord écrit d’Olivier.