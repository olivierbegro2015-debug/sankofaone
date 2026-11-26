# Essai de charge du 7 décembre 2026 (copie séparée)
Aucune action ci-dessous n'est lancée sans accord écrit d'Olivier. Budget palier 1 : 10 000 FCFA maximum.

| Date | Étape | Coût |
|---|---|---|
| 4 déc. | Créer la copie séparée « Essai de charge » avec sa propre base, données fictives seulement | taille de base minimale |
| 6 déc. | Accord d'Olivier, puis copie en taille Small | ~2 crédits/jour |
| 7 déc. matin | Essai Small (script `campaign.k6.js`, PEAK=1000) | trafic faible |
| 7 déc. après-midi | Si Small échoue : copie en Medium, même essai | ~4 crédits/jour |
| 8 déc. | Rapport, copie remise à la taille minimale puis supprimée | — |

Garde-fous : le script refuse sankofaone.com et l'aperçu principal ; arrêt automatique au-delà de 1 % d'erreurs ; pas d'IA, d'e-mail, de WhatsApp ni de paiement ; aucune vraie donnée client copiée.
Inscriptions (1 000/jour) : testées séparément sur la copie avec l'envoi d'e-mails coupé, ~1 000 comptes fictifs sur 1 h.
Pendant l'essai : relever la mémoire et les connexions de la base toutes les 5 min.
Réussite : 95 % des pages < 2 s, erreurs < 1 %, mémoire base < 80 %.
