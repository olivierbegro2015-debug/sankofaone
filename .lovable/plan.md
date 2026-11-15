# Audit F13–F22, abonnements, modifications d'entreprise, documents et contrats

Audit en lecture seule : aucun fichier, table, secret ni réglage n'a été modifié, rien n'est publié.
Ce plan demande ton accord **lot par lot**. Accepter ce plan autorise seulement le **Lot A** ; chaque lot suivant aura son propre plan.

## 1. État de référence (vérifié le 15 nov., 23 h)
- 1 200 tests passent (159 fichiers).
- En base : 4 entreprises, 1 paiement « en attente », **aucun paiement confirmé**, 53 dossiers, 87 documents. Ces volumes sont trop faibles pour tirer des chiffres de fidélité.
- Non vérifiable avec mes outils : la restauration d'une sauvegarde hébergée et la version exacte publiée (la dernière publication date du 15 nov. ; les lots 1 à 4 du cahier V6.3 ne sont pas publiés).

## 2. Défaut urgent trouvé (P0)
**Un paiement JoonaPay confirmé ne serait jamais reconnu.** La référence envoyée à JoonaPay contient des lettres et des chiffres, mais la confirmation n'accepte que des chiffres. Le paiement resterait « en attente » et l'abonnement ne s'ouvrirait pas. Aucun client n'est touché pour l'instant, puisqu'aucun paiement réel n'a encore abouti.

## 3. Cahier « abonnements et fidélisation » : ce qui manque
| Sujet | État |
|---|---|
| Prix 20 000 / 5 000 / 15 000, parrainage 10 %, entreprenant gratuit, prise en charge partenaire | Présent ; prix écrits à plusieurs endroits (risque d'écart) |
| Gérer ouvert après preuve officielle + abonnement, par entreprise | Présent |
| Renouvellement anticipé sans perte de jours | **Manque** : la fin = date du paiement + 30 j, les jours restants sont perdus |
| Coupure réseau = « pas d'abonnement » | **Défaut** : l'offre s'affiche au lieu de « réessayer » |
| « Mon abonnement » : début, jours restants, historique, reçus, paiement en cours, conditions | En partie (formule, fin, fonctions seulement) |
| Passage TPE ↔ PME avec calcul du supplément | Manque |
| Rappels J-7, J-3, J-1, J0, J+3 | Manque (les rappels J7/J30/J90 après la preuve existent) |
| Période de grâce, pause, arrêt, réactivation suivie | Manque (aucun prélèvement automatique aujourd'hui) |
| « Ajoute ta première recette ou ta première dépense », bilan de la semaine | Manque |
| Tableau « Abonnements et fidélisation » (abonnés actifs, revenu mensuel, départs, J30/J60/J90) | Manque ; données de test déjà exclues |
| Aide GUDE à l'abonnement distincte de l'aide à la formalisation | Manque (seule la formalisation peut être prise en charge) |
| Formule « Informel Essentiel » 3 000 FCFA cachée | Absente : à préparer désactivée |

## 4. Modification d'entreprise : où on en est
- **Présent** : 5 modifications guidées (siège, augmentation de capital, cession, gérant, dissolution). Ce qu'il faut fournir est affiché. Le suivi du dépôt e-TribCom (Abidjan) avec mandat est vérifié par l'équipe. La fiche officielle de l'entreprise n'est **jamais** changée sur simple déclaration.
- **Manque** :
  - les modifications d'activité, de nom et la réduction de capital ;
  - les contrôles selon le pays, la forme, les statuts, l'organe compétent et le quorum ;
  - la **production automatique des actes** : PV, statuts mis à jour, acte de cession, annonce légale (seule une liste est affichée aujourd'hui) ;
  - la signature des associés ;
  - un devis qui sépare honoraires et frais officiels ;
  - la mise à jour de la fiche entreprise **après** la preuve officielle, en gardant l'ancienne valeur et la date d'effet ;
  - la reprise sans doublon après une coupure.

## 5. Documents et contrats : où on en est
- **Présent** :
  - 64 modèles (Word + PDF) remplis par le client et marqués « projet non validé, non signable » ;
  - adaptation par pays OHADA, et refus du droit ivoirien ailleurs ;
  - formulaires officiels CEPICI remplis automatiquement ;
  - signature à plusieurs, jusqu'à 10 personnes, y compris des personnes extérieures ;
  - fiche d'origine du document, revue interne à deux personnes, versions conservées.
- **Manque** :
  - les contrats ne passent pas par la production sans doublon des dossiers : une coupure peut laisser un Word sans PDF ;
  - aucune trace de la version du modèle et de sa relecture par un juriste ;
  - les parties, l'échéance et le préavis du contrat ne sont pas suivis, donc aucun rappel de fin ou de renouvellement ;
  - le PDF peut être simplifié par rapport au Word ;
  - aucun pré-remplissage depuis la fiche entreprise pour les modèles courants.

## 6. Audit F13 à F22
| Fonction | Base réutilisable | Ce qui manque surtout | Blocage | Taille |
|---|---|---|---|---|
| F21 Règles | Règles pays, fiscales, capacités, simulateur versionnés | Règles en base avec statuts, double contrôle, date d'effet, retour arrière, cas étalons | Juriste par pays | Grande |
| F13 Carnet | Saisie simple, 10 catégories, reçus lus par IA, export | Saisie en 3 gestes séparée de la compta officielle, corrections par contre-écriture, anti-doublon, devise par pays, voix avec confirmation | Hors ligne interdit tant que non validé | Grande |
| F15 Vie d'entreprise | Voir §4 | Voir §4 | Avocat local, frais officiels sourcés | Grande |
| F14 Marchés | Coffre, passeport « appel d'offres », veille | Avis sourcés et datés, critères, liste de pièces, lien SIGOMAP | Droits de reprise des portails | Grande |
| F19 Impact | Entonnoir versionné, masquage < 5, stats guichet, accords de partage | Dictionnaire unique, doublons entre campagnes, emplois déclarés/vérifiés, photos datées des rapports, masquage partout (exports du guichet non masqués) | Convention + consentement | Grande |
| F22 Programmes | Boussole, dossier de financement, partage avec consentement | Catalogue sourcé ouvert/fermé/à confirmer, liste de pièces, rappels choisis | Sources officielles | Moyenne |
| F18 Academy | Djeli, conseils d'accueil, consentement | Leçons, quiz, progression, attestation « non officielle », console de relecture | Relecture des contenus | Moyenne |
| F16 Diaspora | Pays de résidence, rendez-vous visio, mandat vérifié par l'équipe | Résidence/nationalité/pays d'activité séparés, fuseau horaire, apostille, mandat révocable | Règles pays, partenaire habilité | Grande |
| F17 Coop | Simulateur SCOOPS/COOP-CA, registre des coopératives (pas RCCM) | Membres, parts, assemblées, quorum, PV | AUSCOOP + textes nationaux | Grande |
| F20 Export | Exigences import-export, liens officiels | Diagnostic produit/destination, proforma, colisage, sans code douanier deviné | Expert douane | Moyenne |

Points communs à toutes les fonctions :
- **Interrupteurs** : il n'y a aucun interrupteur côté serveur pour couper une fonction, il faut l'ajouter.
- **Rappels** : chaque type de rappel doit avoir sa propre préférence.
- **Tests d'isolement** : ceux qui vérifient qu'une entreprise ne voit pas les données d'une autre restent partiels.

## 7. Prérequis A3 de l'avenant
- Prise en charge financière par entreprise : fait (V6.2).
- Liens documents ↔ dossiers : fait.
- Isolement entre entreprises : vérifié sur l'IA, à étendre.
- Plan de sauvegarde et restauration : à écrire.
- Paiement : défaut P0 du §2.

## 8. Ordre proposé (un accord par lot)
1. **Lot A — Paiements et abonnements fiables (P0)** :
   - corriger la confirmation JoonaPay ;
   - renouvellement anticipé sans perte de jours ;
   - « réessayer » au lieu de l'offre en cas de coupure ;
   - « Mon abonnement » complet (début, jours restants, historique, paiement en cours, conditions) ;
   - un seul endroit pour les prix ;
   - tests REC-01 à REC-08 ;
   - interrupteurs serveur ;
   - plan écrit de sauvegarde et de retour arrière.
2. **Lot B — Fondation des règles (F21)**, en commençant par les règles des modifications et des contrats.
3. **Lot C — Modifications d'entreprise et contrats automatiques (F15 + §4 + §5)** : actes produits automatiquement en projet, signatures, devis séparé, fiche mise à jour après preuve, suivi des échéances de contrats.
4. **Lot D — Carnet (F13)**, première recette/dépense, bilan de la semaine.
5. **Lot E — Fidélisation** : rappels d'échéance, changement de formule, pause/arrêt/réactivation, tableau de bord.
6. **Lot F — F14, F19, F22, F18**, puis aide GUDE aux abonnements.
7. **Lot G — F16, F17, F20**, seulement après validation juridique et un partenaire pilote.

Chaque lot comprend :
- des ajouts seulement, sans rien effacer ;
- un interrupteur pour couper la nouveauté ;
- des tests de non-régression ;
- un retour arrière sans perte de données ;
- **aucune publication sans ton accord écrit**.

## 9. À trancher par toi
- Le passage TPE → PME : payer la différence au prorata des jours restants, ou repartir sur 30 jours à 15 000 ?
- La période de grâce de 7 jours : l'activer maintenant ou plus tard ?
- La pause d'abonnement : limitée à 30 jours ou à 60 jours ?

## Détails techniques
- P0 : `paymentRequest.ts` produit `SNK` + 28 caractères hexadécimaux en majuscules, alors que `applyJoonapayPayment` (webhook + rapprochement) exige `/^SNK\d+$/`. Correctif prévu : accepter `^SNK[0-9A-F]{28}$|^SNK\d+$`, et ajouter un test avec un identifiant réel.
- Abonnement : `engineRecords.server.ts` (GET subscription) et `payments.ts activePlan` calculent la fin à partir de `created_at`. Correctif additif : stocker la période (début, fin) à la finalisation SQL, avec fin = max(échéance en cours, confirmation) + 30 j, sans toucher la table `payments`.
- `OneApp.tsx` : en cas d'échec réseau, `setPlan(null)`. Il faut un état « inconnu » distinct.
- Contrats : la route `library` enregistre le Word avant la conversion en PDF, en dehors de `document_generation_jobs`. Il faut la faire passer par ces jobs (mêmes entrées = réutilisation).
- F15 : `amendments.ts` compte 5 types et `records(kind='registry')` ne produit aucun générateur. Prévu : générateurs dans `libraryPack`, une table d'événements avec instantané avant/après, et l'application à `businesses` seulement après la preuve vérifiée.
- `featureFlags.ts` contient des constantes compilées. Prévu : une table d'interrupteurs lue par le moteur.
