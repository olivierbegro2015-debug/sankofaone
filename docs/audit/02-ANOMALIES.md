# Registre des anomalies — première passe (29 décembre 2026)

P0 bloque le lancement ; P1 majeure ; P2 importante ; P3 amélioration.

| Id | Gravité | Sujet | Constat et preuve | État |
|---|---|---|---|---|
| A-01 | P1 | WhatsApp | 21 fonctions renvoient au site, 25 demandent une confirmation dans le compte, 3 se font entièrement dans la conversation | Ouvert (carnet fait) |
| A-02 | P1 | Sauvegarde | Restauration sur une copie jamais démontrée ; l'export complet se lance depuis l'écran du propriétaire. Bloque toute migration (cahiers du 19 déc.) | Ouvert, attend Olivier |
| A-03 | P1 | Paiements | Aucun encaissement réel de bout en bout vérifié (retour, notification, activation, remboursement). Wave : session ouverte puis annulée seulement | Ouvert, attend un paiement réel autorisé |
| A-04 | P1 | Dépôts et partenaires | Aucun partenaire CI approuvé ni dépôt officiel testé (contrôle du 6 déc.) | Ouvert, attend des pièces réelles |
| A-05 | P1 | Carnet | Après une coupure, l'écran disait « rien n'est enregistré » alors que l'opération pouvait l'être | Corrigé, essais et écran |
| A-06 | P1 | Caissier | Les ventes notées sans réseau ne pouvaient plus partir le lendemain | Corrigé, essais et écran |
| A-07 | P2 | Caissier | Aucun moyen de relier son WhatsApp ni de choisir son code | Corrigé, écran |
| A-08 | P2 | Confidentialité WhatsApp | Un code secret envoyé restait dans le message reçu conservé. Contrôle : aucun code trouvé dans les 472 réceptions conservées | Corrigé (masqué après traitement) |
| A-09 | P2 | Composant `semver` | Signalé vulnérable | Corrigé |
| A-10 | P2 | Composant `domutils` | Signalé vulnérable ; la version corrigée demande un changement majeur des outils d'e-mail. Utilisé pour nos propres modèles d'e-mails | Ouvert |
| A-11 | P2 | Rapidité | Objectifs LCP, INP, CLS non mesurés après les derniers changements | Ouvert, après publication |
| A-12 | P2 | Accessibilité | Ni questions audio ni langues traditionnelles dans le carnet et les formulaires WhatsApp | Ouvert, attend des enregistrements de locuteurs |
| A-13 | P3 | Base | 25 règles d'accès recalculent l'identité à chaque ligne (lenteur à grande échelle) ; 1 clé sans index | Ouvert, migration après A-02 |
| A-14 | P3 | Base | Extension `pg_net` dans l'espace public ; 6 fonctions privilégiées appelables par un compte connecté (utilisées par les règles d'accès, à revoir une par une) | Ouvert |
| A-15 | P3 | Tutoriel | Pas de chapitre vidéo pour le carnet WhatsApp | Ouvert |
| A-16 | P1 | Factures | Une facture soldée par le carnet restait « à encaisser » et proposée à la relance (scénario 6) | Corrigé, essais |
| A-17 | P2 | Accès au carnet | Une commerçante qui vient de s'inscrire ne peut pas noter ses ventes (carnet réservé aux abonnés ; scénario 1) | Décision confirmée : abonnés seulement, accès inchangé |
| A-18 | P2 | Langues WhatsApp | Simulateur et messages fréquents désormais dans les cinq langues ; restent en français les intitulés des modèles de contrats | Corrigé en grande partie, essais |
| A-19 | P2 | Langues traditionnelles | Traductions automatiques non relues par des locuteurs ; aucune voix enregistrée | Ouvert, attend des locuteurs |
| A-20 | P2 | Stock | Une vente du carnet ne diminuait pas le stock enregistré (scénario 7) | Corrigé : article choisi explicitement ; PostgreSQL isolé et écran vérifiés ; WhatsApp simulé |
| A-21 | P1 | Export | L’export ne contenait ni le carnet ni les autres données de gestion (scénario 24) | Corrigé, essais |
| A-22 | P1 | Fermeture de compte | Code secret WhatsApp, calculs, recensement et photo de Carte Jeunes n’étaient pas effacés (scénario 25) | Corrigé, essais ; vérifié : aucun compte n’avait encore été fermé |
| A-23 | P1 | WhatsApp | Un code à six chiffres envoyé hors démarche, et le lien personnel de signature, restaient dans l’historique du back-office | Corrigé, essais |
| A-24 | P2 | WhatsApp | Vente enregistrée mal confirmée après une panne ; commandes prises pour des noms ; réponses en échec non reprises ; listes trop longues ; STOP en français | Corrigé, essais |
| A-25 | P2 | WhatsApp | Le nom affiché « Sankofa one » est refusé par Meta | Ouvert, attend Olivier (WhatsApp Manager) |


| A-26 | P1 | Indicateurs Gérer | Les brouillons et les avoirs gonflaient le chiffre d’affaires et les factures émises | Corrigé, tests 800 000 / brouillon exclu |
| A-27 | P1 | Analyse et financement | Les avoirs augmentaient les recettes et la capacité indicative au lieu de les réduire | Corrigé, tests de l’avoir total et priorité du journal |
| A-28 | P1 | Stock WhatsApp | Une longue liste d’articles faisait perdre la conversation après le code | Corrigé : huit articles par page, reprise testée avec 2 000 articles fictifs |
