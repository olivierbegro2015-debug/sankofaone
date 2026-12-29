# Audit des indicateurs Gérer et Développer — 29 décembre 2026

## Périmètre effectivement relu

- Indicateurs de facturation, factures récentes, séries mensuelles et créances.
- Analyse d’activité, rapport mensuel, capacité indicative de remboursement et export CSV.
- Préparation du dossier de financement : formulaire, contrôles, calculs, génération et archivage (lecture, sans nouvelle génération réelle).
- Outils de gestion, stock et règles du registre (lecture).

Cette revue ne constitue ni une validation fiscale ni un audit comptable des entreprises.

## Corrections vérifiées

| Sujet | Défaut | Correction | Preuve |
|---|---|---|---|
| Chiffre d’affaires facturé | Les brouillons étaient ajoutés aux recettes, les avoirs aussi | Seuls les documents émis comptent ; les avoirs sont déduits ; le compteur ne comprend plus les brouillons | `invoice-credit-indicators.test.ts` : 1 000 000 − 200 000 = 800 000, brouillon 3 000 000 exclu |
| Analyse et capacité indicative | Un avoir total augmentait les recettes au lieu de les annuler | Série de recettes nette des avoirs, également pour les parts clients et la moyenne | Même test : facture 1 000 000 et avoir 1 000 000 = recettes et marge zéro ; priorité de la comptabilité validée conservée |
| Stock après vente | Aucune liaison entre une vente et l’article du registre | Choix explicite de l’article et du nombre de pièces ; enregistrement indivisible ; annulation restitue les pièces réellement sorties | Migration appliquée ; test PostgreSQL local isolé ; écran 1280/360, dirigeant et caissier, réponses fictives |

## WhatsApp, vérifications associées

- Menu raccourci sans supprimer les sept entrées ; choix cliquables quand la réponse contient une seule liste courte.
- Les commandes affichées sont en minuscules ; le nom SANKOFA ONE, les sigles légaux, les montants et les liens ne sont pas réécrits.
- Article proposé après code secret vérifié, seconde confirmation par code avant l’écriture.
- Catalogue présenté par pages de huit, afin de ne pas perdre la conversation à cause d’une longue liste ; reprise testée avec 2 000 articles fictifs.
- Aucun message réel envoyé, aucun article ni vente créé dans Lovable Cloud pour ces essais.

## Restes et limites

- Le stock « entrées, sorties et inventaires » des outils personnels est un autre registre : il n’est pas confondu avec les articles de l’entreprise.
- Aucun rapprochement automatique par nom ou montant, aucune modification rétroactive des anciennes ventes.
- Marges par produit : les hypothèses de coût et le traitement détaillé des avoirs restent à examiner ; ne pas les présenter comme une comptabilité vérifiée.
- Essai WhatsApp sur le téléphone réel après publication, notamment l’apparition des listes et boutons.
- Audits détaillés des autres modules, coûts, notation et rapport final toujours ouverts.
