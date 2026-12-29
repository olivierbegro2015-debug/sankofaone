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
| A-11 | P2 | Rapidité | Mesure du 29 déc. : /pays/ci affiche son contenu principal en 3,2 s sur réseau lent (objectif 2,5 s) ; INP non mesuré | Ouvert |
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
| A-29 | P1 | Statuts | Un dossier peut être préparé et envoyé sans capital ni associés | Décision d’Olivier (29 déc. 16:30) : préparation comme aujourd’hui |
| A-30 | P1 | Statuts mixtes | Plus de quatre associés : noms et biens apportés disparaissaient des statuts | Corrigé, essai |
| A-31 | P1 | Paiements | Une notification rejouée réactivait un paiement remboursé | Corrigé, essai |
| A-32 | P1 | Abonnement | Un supplément TPE → PME payé après la fin du TPE n’ouvrait aucun droit | Corrigé : marqué à rembourser, essai |
| A-33 | P1 | Coffre | Un fichier importé classé « Signés » était présenté comme signé électroniquement | Corrigé |
| A-34 | P1 | Back-office | Au-delà de 1 000 candidatures, les plus anciennes disparaissaient de la file | Corrigé |
| A-35 | P1 | Modifications | Avec la TVA, le paiement d’une modification ne s’ouvrait pas | Corrigé |
| A-36 | P2 | Abonnement | Un PME acheté pendant un TPE (hors supplément) faisait perdre les jours TPE restants | Corrigé : ils reprennent après le PME, essai |
| A-37 | P2 | Commissions | Aucune commission sur les abonnements annuels | Corrigé (base, accord du 29 déc. 16:23) |
| A-38 | P2 | Commissions | Une commission restait à verser après remboursement du client | Corrigé, essai |
| A-39 | P2 | Paiements | Impossible d’enregistrer le remboursement d’un paiement « à rembourser » | Corrigé |
| A-40 | P2 | Espace partenaire | Commissions, clients et compteurs coupés à 500 ou 1 000 lignes | Corrigé |
| A-41 | P2 | Back-office | Coûts IA sous-évalués après 1 000 échanges dans le mois | Corrigé |
| A-42 | P2 | Back-office | Chiffre d’affaires rattaché à la date de demande et non d’encaissement | Corrigé |
| A-43 | P2 | Guichet | Un e-mail de rappel en échec n’était jamais renvoyé | Corrigé |
| A-44 | P2 | Guichet | Le rappel à J+21 revenait au même agent au lieu du responsable | Corrigé |
| A-45 | P2 | Calendrier | 31 janvier + 1 mois donnait début mars | Corrigé, essai |
| A-46 | P2 | Rappels | Une alerte WhatsApp non mise en file n’était jamais retentée | Corrigé |
| A-47 | P2 | Rappels | Le jour même, le rappel disait « demain » | Corrigé |
| A-48 | P2 | Coffre | Un fichier déjà présent sous un autre nom était annoncé comme ajouté | Corrigé : message clair |
| A-49 | P2 | Création hors CI | Capital et associés impossibles à saisir dans le parcours express | Corrigé |
| A-50 | P3 | Création | Un nom d’entreprise très long bloquait l’enregistrement | Corrigé |
| A-51 | P1 | WhatsApp téléphone | Boutons et listes coupés au milieu des mots (ex. « Mon entreprise e ») | Corrigé, essai des limites du téléphone |
| A-52 | P2 | WhatsApp | Textes parasites dans les menus (« ASSISTANCE », « 1/1 », rappel répété) | Corrigé |
| A-53 | P2 | WhatsApp | Choix de la langue seulement en tapant une commande | Corrigé : liste à toucher |
