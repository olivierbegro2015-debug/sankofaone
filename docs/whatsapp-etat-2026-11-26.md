# WhatsApp / Djeli / suppression des données — état au 26 nov. 2026 (15 h UTC)

## Vérifié réellement
- Événements de test Meta reçus et traités : 14:43:11, 14:59:15, 14:59:23 UTC (aucune erreur).
- subscribed_apps du WABA 1621835046354146 : application « Sankofa one » abonnée (HTTP 200).
- Abonnement application : actif, champ messages v27.0.
- Jeton : valide, scopes whatsapp_business_messaging + whatsapp_business_management (+ manage_events). Expire le 25 janv. 2027 : pas permanent.
- Page https://www.sankofaone.com/data-deletion : HTTP 200 sans connexion, formulaire présent.
- Espace équipe « Suppressions de données » : demande test DEL-CA07FE1E9E vérifiée puis clôturée, journal 2 entrées.
- Tests automatiques : 39/39 (webhook, Djeli, requêtes, règles de suppression).

## Opérationnel mais testé seulement en simulation
- Signature X-Hub-Signature-256, déduplication par livraison et par message, stockage avant réponse, reprise sans double envoi, fenêtre 24 h re-vérifiée avant envoi.
- Questions écrites → Djeli (compte lié, quotas partagés, langue officielle du pays, aucun dossier privé lu).

## Dépend de Meta (vérification LEGALIS AFRICA)
- Réception d'un vrai message client et réponse Djeli réelle.

## Limites connues
- Vocaux : conservés, non transcrits ; réponse écrite seulement.
- Multilingue : langues officielles FR/EN/PT/ES/AR ; langues traditionnelles non gérées par WhatsApp.
- Suppression : vérification d'identité et suppression faites à la main par l'équipe.

## Tests à faire après validation Meta
1. Téléphone lié : « Bonjour » → menu ; question libre → réponse Djeli < 1 min, sources et avertissement.
2. Même question renvoyée → une seule réponse.
3. Téléphone non lié → invitation à lier le compte, aucun crédit IA.
4. Question en anglais/portugais sur un pays lusophone → bonne langue.
5. Note vocale → accusé, pas de fausse transcription.
6. STOP → plus aucun message ; conseiller → pas de Djeli.
7. Message > 24 h sans réponse → aucun envoi.
8. Page /data-deletion → demande → traitement dans l'espace équipe.
