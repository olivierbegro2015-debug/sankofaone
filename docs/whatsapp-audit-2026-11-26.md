# Audit WhatsApp Business — Sankofa One

Date : 26 novembre 2026. Aucun message WhatsApp, e-mail ou paiement réel envoyé pendant cet audit.

## Rappel réellement déployé

https://www.sankofaone.com/api/public/whatsapp/webhook

Le rappel préexistait : il n’a pas été recréé. L’application traite la validation GET de Meta et les POST signés ; elle conserve également le chemin compatible avec le connecteur Lovable, non connecté dans ce projet.

## Contrôles réels

| Contrôle | Résultat |
| --- | --- |
| HTTPS et accès public au rappel | Confirmés, sans page de connexion |
| GET avant configuration | HTTP 503, aucun Verify Token enregistré |
| GET après saisie sécurisée | HTTP 200, challenge exact retourné |
| POST avec signature invalide après configuration | HTTP 401 |
| Lecture du numéro chez Meta | HTTP 200 ; numéro attendu, CLOUD_API, VERIFIED |
| Autorisations du jeton | whatsapp_business_management et whatsapp_business_messaging accordées |
| Inspection du jeton | Valide et lié à l’application attendue ; expiration le 25 janvier 2027 à 14:28:30 UTC : ce n’est pas un jeton sans expiration |
| Abonnement de l’application | Initialement absent ; configuré sur l’URL ci-dessus, objet whatsapp_business_account, champ messages ; relecture Meta active |
| Journaux avant raccordement | Aucun événement, message ou vocal enregistré |

Le WABA ID reste inconnu : l’abonnement du compte WhatsApp à cette application n’est pas encore vérifié. L’abonnement actif de l’application ne suffit pas à prouver que le compte lui transmet effectivement ses messages.

## Protections corrigées

- Lecture du corps POST bornée pendant le téléchargement, même sans Content-Length fiable.
- Validation structurée des lots ; rejet des lots malformés ou trop grands au lieu de les tronquer silencieusement.
- Une livraison concurrente ne se déclare plus terminée tant que le premier traitement peut encore échouer.
- Une panne de stockage des références vocales provoque une réponse 500 et laisse la livraison à reprendre.
- Les réponses différées expirent selon l’horodatage original du message Meta, pas selon la date d’une relance. Marge conservatrice : 23 heures, à l’intérieur de la fenêtre de service de 24 heures.
- Les horodatages absents, invalides ou futurs n’autorisent pas de réponse libre.
- Un résultat d’envoi ambigu reste à vérifier, sans renvoi automatique à l’aveugle.

## Secrets

WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN et WHATSAPP_ACCESS_TOKEN ont été saisis par le propriétaire dans le formulaire chiffré. Aucun contenu de secret n’a été affiché dans le rapport ou dans les résultats des tests.

Le Verify Token n’est pas récupérable en clair depuis l’application. Il faut utiliser la valeur copiée lors de sa saisie sécurisée ; si elle est perdue, la remplacer dans le formulaire sécurisé puis mettre exactement la même nouvelle valeur dans Meta Developers, application SANKOFA ONE, WhatsApp, Configuration, Webhook. Ne jamais la transmettre dans le chat.

## Tests

54 tests ciblés réussis : validation GET, signature du corps original, rejet des signatures erronées, déduplication, STOP, références vocales, panne de stockage, réservations concurrentes, reprise des réponses, résultat réseau ambigu, corps borné et fenêtre de service ; ainsi que les tests de redirection pays. Les appels fournisseur de ces tests sont simulés : aucun message de test n’a été envoyé à un client.

La compilation après corrections est réussie. L’accueil /pays depuis Google a été vérifié sur le site publié : photo pays affichée, repères de suivi conservés, choix Angola mémorisé prioritaire, aucune erreur JavaScript observée.

## Limites et travaux non terminés

- WABA ID à fournir pour vérifier et terminer l’association du compte WhatsApp à l’application.
- Aucun vrai message entrant suivi jusqu’à une réponse reçue sur un téléphone : fonctionnement bout en bout non confirmé.
- Le moteur WhatsApp existant est un guide déterministe (menu, simulateur, suivi et conseiller), pas un appel à l’IA Djeli. Le raccordement à l’orchestrateur IA reste à réaliser ; ne pas contourner les droits de compte et quotas pour le brancher au rappel public.
- Les vocaux sont reçus comme références de média et entraînent une réponse écrite d’indisponibilité. Ils ne sont pas téléchargés ni transcrits ; aucun moteur vocal ni droit linguistique n’a été inventé.
- Le jeton valide actuel doit être remplacé avant son expiration si un accès réellement permanent est voulu.

Statut : rappel déployé, validation et abonnement application actifs ; canal complet, Djeli IA et transcription vocale non validés.