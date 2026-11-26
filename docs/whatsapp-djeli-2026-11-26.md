# WhatsApp → Djeli — 26 novembre 2026

## Raccordement ajouté, non publié
- Le rappel existant reste `/api/public/whatsapp/webhook`. Aucune autre fonctionnalité ni présentation modifiée.
- Les questions écrites libres depuis le menu utilisent `runDjeliTurn`, le modèle existant, les sources nationales, les refus déterministes et le contrôle des réponses de Djeli.
- Le pays doit être choisi explicitement dans la conversation ; aucun pays déduit arbitrairement du numéro. La langue utilisée est la langue officielle du pays.
- Le numéro doit être lié au compte par le parcours LIER existant. Les budgets et quotas du compte restent partagés avec le site, avec l’identifiant du message pour le journal de quota. Les contrôles de second facteur et de compte guichet ne sont pas contournés.
- Aucun identifiant d’entreprise n’est transmis à Djeli : ce canal n’autorise pas la lecture privée des dossiers. Les commandes de suivi préexistantes restent inchangées.
- Les commandes existantes, le simulateur guidé, STOP et le passage au conseiller restent prioritaires. Les vocaux restent enregistrés sans transcription.

## Réception et envoi
- Signature et stockage durable précèdent l’accusé de réception. Quand l’hébergement fournit `request.waitUntil`, le traitement continue ensuite, avec récupération des événements inachevés lors des livraisons suivantes et de l’ouverture du panneau WhatsApp (mécanisme existant). Une période sans trafic peut retarder cette récupération.
- Le nouvel appel IA est limité à 20 secondes et n’est pas rejoué automatiquement par le transport. Un marqueur durable avant génération empêche une seconde génération après une interruption ambiguë ; le client est invité à renvoyer lui-même sa question si la réponse n’a pas pu être conservée.
- La réponse est conservée dans la file avant les mises à jour suivantes. Une reprise réutilise cette réponse ; la réservation de l’envoi reste atomique et un résultat réseau inconnu n’est pas renvoyé à l’aveugle.
- La fenêtre utilise l’horodatage Meta original, contrôlé à la réception et juste avant l’envoi. La marge conservatrice existante de 23 heures est conservée à l’intérieur des 24 heures autorisées. Aucun modèle de message n’est envoyé pour rouvrir une fenêtre expirée.

## Vérifications réelles Meta
WABA communiqué par Olivier : `1621835046354146`, enregistré en configuration chiffrée.

| Contrôle | Résultat |
|---|---|
| Lecture du WABA avec le jeton existant | HTTP 200 |
| Lecture des numéros du WABA | HTTP 200, Phone Number ID confirmé |
| Lecture des applications associées | HTTP 200, application SANKOFA ONE déjà associée, une association |

Aucune association ni abonnement opérationnel n’a été recréé. Aucun jeton divulgué.

## Tests
100 tests ciblés réussis : webhook (24), raccordement Djeli (5), requêtes/fenêtre (6), bot guidé (4), socle Djeli (61). Modèle, base et envoi WhatsApp remplacés par des doubles de test ; aucun message réel envoyé et aucune réponse IA payante générée.

Cas contrôlés : question transmise une seule fois, doublon, génération interrompue, réutilisation d’une réponse conservée, réception durable avant réponse longue, message datant de 24 heures, expiration au moment de l’envoi, STOP/conseiller, refus de quota, refus de preuve fabriquée, absence de lecture privée. Compilation automatique sans erreur.

## Validation restante
La nouvelle version n’a pas été publiée : l’accord écrit de publication reste requis. Après publication, envoyer depuis un numéro lié un vrai message, choisir le pays puis poser une question ; vérifier la réponse et les callbacks enregistrés. Ce parcours réel n’est pas encore validé. Le jeton actuel doit être remplacé avant le 25 janvier 2027 conformément au précédent audit. Aucune transcription vocale n’est annoncée.