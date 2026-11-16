# Plan détaillé — Omnicanal lots 2 à 8 et États financiers lots 2 à 7

Rien n'est modifié et rien n'est publié. **Approuver ce plan ne lance aucun lot.** Chaque lot attend ton accord écrit (« Lance le lot X »), puis un rapport avant le suivant, puis un accord séparé pour publier.

Pour chaque lot : ce qui change pour toi, ce dont il dépend, ce que tu dois décider avant, et comment on vérifie.

---

## Partie 1 — Omnicanal

```text
Lot 2 Liens et QR de campagne
  └─ Lot 3 Parrainage étendu
       └─ Lot 4 Agents : commissions
  └─ Lot 5 Partenaires : 3 modes
Lots 2 à 5 ─► Lot 6 Back-office Omnicanal + interrupteurs par pays/canal
Lot 6 ─► Lot 7 WhatsApp complet (test réel = clés Meta)
Lot 6 ─► Lot 8 Référencement et entonnoirs par pays
```

### Lot 2 — Liens de campagne, QR codes et suivi de l'origine
- **Ce qui change :** dans le back-office, tu crées un lien de campagne (pays, canal : affiche, radio, salon, réseau social…) et tu télécharges son QR code. Tu peux le couper à tout moment. On voit combien d'inscriptions, de dossiers et de paiements viennent de chaque campagne.
- **Dépend de :** rien d'extérieur.
- **À décider avant :** qui crée les campagnes (toi seul, ou aussi les admins d'un pays pour leur pays) ; combien de temps une inscription reste liée à une campagne (proposé : 30 jours) ; si deux campagnes touchent la même personne, laquelle compte (proposé : la première).
- **Vérifications :** aucun nom, téléphone ni document dans le lien ou le QR ; un lien coupé mène à la page normale du pays ; pays et langue gardés.

### Lot 3 — Parrainage étendu
- **Ce qui change :** QR de parrainage dans « Paramètres » ; les partenaires approuvés peuvent parrainer avec le même lien. Avantages inchangés : 10 % sur le premier paiement, 1 mois offert.
- **Dépend de :** lot 2.
- **À décider avant :** la remise client quand le parrain est un partenaire (la même ou une autre) ; si les agents du guichet (GUDE, CEPICI) peuvent parrainer. Proposé : non, ce sont des agents publics.
- **Vérifications :** une simple inscription ne donne rien ; s'auto-parrainer reste refusé ; un même client ne compte qu'une fois.

### Lot 4 — Réseau d'agents : commissions par étape et alertes de fraude
- **Ce qui change :** pour les apporteurs de clients, chaque client passe par des étapes visibles : prospect, dossier ouvert, payé, réalisé, commission due, réglée, annulée. Des alertes signalent les cas douteux : même appareil, même numéro, rafales d'inscriptions.
- **Dépend de :** lot 3.
- **À décider avant :** qui sont ces agents (commerciaux Sankofa, partenaires…) ; le montant ou le taux par étape (aujourd'hui 10 % pour les partenaires) ; qui valide un règlement (proposé : deux personnes) ; comment tu paies les commissions. Sankofa n'étant pas un établissement de paiement, l'appli enregistre le règlement mais ne verse pas l'argent.
- **Vérifications :** aucune commission avant un paiement confirmé ; une annulation ou un remboursement annule la commission ; tout est journalisé.

### Lot 5 — Partenaires : 3 façons d'apporter des clients
- **Ce qui change :** 1) lien ou QR (lot 2) ; 2) l'accès technique existant, avec un espace d'essai rempli de fausses données marquées « TEST » ; 3) saisie au nom du client, seulement avec son mandat et son accord.
- **Dépend de :** lot 2 ; consentements clients déjà en place.
- **À décider avant :** quels métiers ont droit à la saisie au nom du client (proposé : métiers réglementés vérifiés seulement) ; la forme du mandat demandé.
- **Vérifications :** l'espace d'essai ne touche jamais les vrais dossiers ; la limite d'appels est réellement testée ; sans accord du client, rien n'est transmis.

### Lot 6 — Back-office « Omnicanal & Acquisition » et interrupteurs par pays et par canal
- **Ce qui change :** une seule rubrique dans le back-office avec l'état de chaque canal, les messages à traiter et les campagnes. Chaque interrupteur peut couper un canal dans un seul pays (exemple : WhatsApp coupé au Sénégal, ouvert en Côte d'Ivoire).
- **Dépend de :** lots 2 à 5.
- **À décider avant :** si un admin d'un pays peut couper un canal dans son pays ou si c'est toi seul. Les admins « CI » restent limités à la Côte d'Ivoire.
- **Vérifications :** un canal n'est « actif » qu'après un vrai test récent ; une clé enregistrée ne suffit pas ; les interrupteurs actuels gardent le même effet.

### Lot 7 — WhatsApp complet
- **Ce qui change :** le menu passe de 3 à 6 choix : créer, suivre, gérer, mes documents, question à Djeli, conseiller. Un lien de reprise court, à usage unique et qu'on peut retirer permet de continuer sur le site sans doublon. Le back-office affiche « réponse envoyée confirmée » et « parcours complet testé ».
- **Dépend de :** lot 6 ; **les clés WhatsApp Business de Meta** (toujours en attente) pour un vrai test ; des modèles de message approuvés par Meta pour écrire après 24 h.
- **À décider avant :** la durée du lien de reprise (proposé : 24 h) ; le numéro qui sert au test, le tien et jamais celui d'un client.
- **Vérifications :** consentement « oui », STOP et règle des 24 h inchangés ; aucune pièce demandée sur WhatsApp ; sans clés Meta, les statuts restent « non testé ».

### Lot 8 — Référencement et entonnoirs par pays
- **Ce qui change :** suivi par pays et par canal du chemin visite → inscription → dossier → paiement ; textes des pages pays mieux faits pour Google, sans toucher au design.
- **Dépend de :** lots 2 et 6 ; l'accès à Google Search Console pour mesurer l'effet.
- **À décider avant :** les pays prioritaires ; ta relecture des nouveaux textes avant publication.
- **Vérifications :** pages privées toujours exclues ; une seule adresse par page ; aucune amélioration annoncée sans mesure.

### Lots 9 à 12, toujours fermés
Messenger/Instagram (comptes Meta), SMS (**fermé : « plus aucun SMS »**), USSD (opérateur et code de l'ARTCI), assistance par téléphone (prestataire et voix natives avec droits). Rien n'est préparé sans ta décision et les contrats.

---

## Partie 2 — États financiers et liasse fiscale (Côte d'Ivoire)

```text
Lot 2 Import + plan comptable + contrôles
  └─ Lot 3 États SN / SMT (modèles DGI 2026)
       └─ Lot 4 Paiement unique (prix approuvés + JoonaPay)
            └─ Lot 5 Revue par l'expert-comptable + preuve de dépôt
                 └─ Lot 6 Pilote 5 dossiers ─► ouverture de l'interrupteur
                      └─ Lot 7 Autres pays OHADA
```

### Lot 2 — Import des comptes, plan comptable complet et contrôles C01 à C12
- **Ce qui change :** dans « Mes états financiers », le dirigeant envoie sa balance, son grand livre et son N-1 (CSV ou Excel). Il voit un aperçu, les doublons sont refusés et les contrôles C01 à C12 bloquent tant qu'il reste une erreur.
- **Dépend de :** lot 1 (fait) ; le plan comptable SYSCOHADA révisé officiel.
- **À décider avant :** les formats acceptés (Excel, CSV, exports de logiciels comme Sage) ; la confirmation que l'import ne modifie jamais la comptabilité simple actuelle.
- **Vérifications :** N-1 absent = « non disponible », jamais 0 ; aucune correction automatique ; fichiers d'origine gardés intacts.

### Lot 3 — Production des états (système normal et SMT)
- **Ce qui change :** bilan, compte de résultat, tableau des flux (système normal seulement), notes annexes, en PDF et Excel versionnés, avec la mention « projet non validé ».
- **Dépend de :** lot 2 ; **les modèles officiels DGI 2026** (e-impots). Sans eux, je ne produis que des états SYSCOHADA marqués « projet », jamais appelés « liasse DGI ».
- **À décider avant :** me fournir les modèles DGI 2026, ou accepter des projets SYSCOHADA seulement en attendant.
- **Vérifications :** totaux qui se tiennent (actif = passif, résultat identique partout) ; aucune marque ni aucun sceau DGI copié ; une nouvelle version n'efface jamais l'ancienne.

### Lot 4 — Paiement unique JoonaPay
- **Ce qui change :** paiement à l'acte pour le dossier, sans abonnement, sans rien activer en TPE ou PME.
- **Dépend de :** lot 3 ; **ton accord sur les prix** (SMT 75 000, normal 150 000 FCFA, régularisation et visa sur devis) ; **des clés JoonaPay qui marchent** (dernier test refusé, secret de confirmation manquant).
- **À décider avant :** le moment du paiement (proposé : après les contrôles, avant la revue) ; le nombre de corrections incluses.
- **Vérifications :** prix fixés côté serveur ; un paiement non confirmé ne débloque rien ; pas de double paiement.

### Lot 5 — Revue par un professionnel habilité et preuve de dépôt
- **Ce qui change :** un expert-comptable inscrit à l'ordre vise ou rejette le dossier, et demande des pièces si besoin. La preuve de dépôt DGI est enregistrée seulement à partir de l'accusé réel, contrôlé par l'équipe.
- **Dépend de :** lot 4 ; **un expert-comptable approuvé comme partenaire**, après vérification de son inscription.
- **À décider avant :** qui est ce professionnel ; ses délais ; sa rémunération (commission de 10 % ou autre).
- **Vérifications :** « généré », « validé », « déposé » et « accusé DGI » restent séparés ; aucune preuve fabriquée ; l'IA n'approuve jamais.

### Lot 6 — Pilote avec 5 dossiers réels anonymisés
- **Ce qui change :** rien pour les clients. On compare chaque rubrique produite avec les liasses réelles déposées, puis je te remets un rapport des écarts.
- **Dépend de :** lots 2 à 5 ; **5 dossiers anonymisés** fournis par toi ou par l'expert-comptable.
- **À décider avant :** au vu du rapport, tu décides d'ouvrir ou non le service aux dirigeants (interrupteur).

### Lot 7 — Autres pays OHADA
- **Ce qui change :** même service, pays par pays.
- **Dépend de :** pilote ivoirien réussi ; seuils SMT et calendrier officiels de chaque pays ; un professionnel habilité dans chaque pays.
- **À décider avant :** la liste et l'ordre des pays ; ton accord pour chacun.

---

## Validations à chaque lot
1. Ton accord écrit pour ce lot précis.
2. Ajouts seulement, interrupteur coupé par défaut, aucune donnée effacée, retour arrière possible.
3. Tests automatiques des règles, contrôle à l'écran sur ordinateur et téléphone, dans les 5 langues.
4. Un rapport : ce qui a changé, ce qui a été testé, ce qui ne l'a pas été.
5. Ton accord séparé pour publier.

## Toujours en attente
- Tes 9 modèles d'actes à valider dans « Modifications ».
- Ta décision sur les ~120 textes trop pâles (couleurs).
- Les clés Meta WhatsApp, JoonaPay et Google Maps.

## Détails techniques
- Migrations additives dans drizzle/migrations, avec réutilisation des tables existantes : funnel_events (origine), referrals, partner_commissions et partner_commission_settings (commissions), api_clients et api_request_log (bac à sable, limite d'appels), feature_switches (colonnes pays et canal nullables, null = global), financial_statement_cases (lot 1).
- Lot 2 : table de campagnes (code aléatoire, pays, canal, actif) ; attribution stockée côté serveur, jamais dans le QR.
- Lot 7 : jetons de reprise hachés comme document_shares (usage unique, expiration, retrait).
- EF : moteur déterministe, paquet de règles versionné par pays, exercice et système ; tables financial_statement_sources / mappings / checks / versions / reviews / proofs ; bibliothèque d'écriture Excel à ajouter ; produits EF_SMT_CI / EF_SN_CI hors SUBSCRIPTION_PRODUCTS, prix dans payments.ts avec EF_PRICE_APPROVED.
- Toutes les écritures passent par le moteur serveur actuel ; règles d'accès par pays (adminScope) inchangées.
