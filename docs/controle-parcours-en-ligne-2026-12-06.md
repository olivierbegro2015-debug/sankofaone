# Contrôle des parcours publiés — 6 décembre 2026

## Périmètre

Contrôle réalisé de 22:24 à 22:31 UTC sur https://www.sankofaone.com, via un compte d’essai connecté, sans utiliser les dossiers d’Olivier. PDF explicitement marqué « ESSAI TECHNIQUE — SANS VALEUR JURIDIQUE ». Aucun paiement, dépôt officiel, agrément, mandat ou preuve fabriqué. Aucune candidature avec inscription professionnelle fictive envoyée. Aucun rôle privilégié ni état payé/immatriculé ajouté pour contourner les contrôles.

## Résultats observés

| Parcours | Essai effectif | Résultat et limite |
| --- | --- | --- |
| Signature simple | Ajout du PDF, téléchargement et contrôle SHA-256, tracé, consentement, enregistrement, nouvelle session et rechargement, téléchargement du PDF signé | Réussi. Original inchangé ; PDF signé de deux pages, dont certificat portant le nom d’essai. Ne valide pas une signature qualifiée ni la valeur juridique d’un acte réel. |
| Signature en série | Deux liens personnels créés depuis l’interface ; deuxième signataire ouvert avant le premier ; lecture du PDF puis signature et consentement pour chacun ; rechargements ; consultation du suivi et téléchargement final | Réussi. Ordre imposé ; boutons bloqués avant lecture/tracé/consentement ; « Tu as déjà signé » après rechargement ; suivi 2/2 ; PDF final de trois pages comportant deux certificats. Liens jamais envoyés à des tiers. |
| Formalisation et dépôt | Profil EI d’essai créé, projet et informations enregistrés, revue finale ouverte sans pièce d’identité | Brouillon confirmé par lecture en base. Pièce d’identité manquante signalée, envoi désactivé. Honoraires de 20 000 FCFA séparés des frais officiels. Préparation d’actes complets et dépôt officiel non testés : aucune identité authentique ou autorisation de dépôt fournie. |
| Paiement | Clic réel sur « Souscrire à l’offre TPE » dans les paramètres | Réponse : « Le paiement Mobile Money sera activé dès la configuration du compte de paiement. » Aucune sortie vers le prestataire ; zéro paiement enregistré pour le compte d’essai, confirmé par lecture en base. Ne valide pas les autres produits, l’encaissement, le retour, le webhook, l’activation ou le remboursement. |
| Partenaires | Choix Banque et ouverture du formulaire cabinet/agrément ; ouverture des rendez-vous et du catalogue expert, puis rechargement | Formulaire accessible. Rendez-vous réservé aux abonnés ; catalogue vide. Lecture en base : zéro partenaire approuvé et zéro prestation active en CI. Aucune candidature envoyée, validation professionnelle simulée, commande ou livraison effectuée. |

## Limites restant à lever

- **Paiements** : compte prestataire réellement configuré et scénario autorisé (sandbox officiel ou transaction réelle explicitement autorisée), puis essais des retours, notifications signées, idempotence, droits et remboursements. Le message observé ne précise pas quel accès prestataire manque ; aucun secret n’a été lu pour ces essais.
- **Dépôts** : dossier authentique complet, mandat et habilitation validés, autorisation explicite et canal officiel accessible. Ni dépôt, ni acceptation, ni preuve administrative vérifiés.
- **Prestations partenaires** : partenaire réellement vérifié, prestation active et accord pour une commande d’essai ; ensuite acceptation, frais de réservation, réalisation et livraison. Banque, assurance et billet d’avion ne sont pas validés par l’ouverture du formulaire.
- **Signature qualifiée** : prestataire habilité et cadre national applicable ; les essais portent seulement sur les signatures simples disponibles.
- **Autres pays et appareils** : ces essais complets portent sur une activité CI et un navigateur ordinateur ; ils ne certifient pas tous les pays, tous les prestataires ou le téléphone.

## Incidents et traçabilité

Aucune erreur JavaScript observée pendant les étapes réussies. Recherche des journaux publiés contenant « error » : aucune entrée retournée dans la dernière heure ; cela n’est pas une garantie exhaustive d’absence d’incident. Quelques essais initiaux de navigateur ont nécessité de fermer la visite guidée ou d’attendre l’affichage après rechargement ; ils ne sont pas comptés comme validations.

Les fichiers signés et traces d’audit d’essai restent immuables conformément aux règles de conservation ; aucune suppression forcée n’a été effectuée. Le compte d’essai est temporaire et ne correspond pas à un professionnel validé.

Captures et scripts de vérification : `/tmp/browser/full-flows/` (temporaires, non livrables). Aucun code de l’application ni réglage de production changé ; aucune publication nécessaire.