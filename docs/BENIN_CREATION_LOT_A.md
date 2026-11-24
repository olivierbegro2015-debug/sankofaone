# Bénin — documents de création, lot A

## Sources lues le 24 novembre 2026

1. [Décret n° 2014-220 du 26 mars 2014, gouvernement du Bénin](https://sgg.gouv.bj/doc/decret-2014-220/download) : 16 pages, décret et statuts-types annexés SARL pluripersonnelle et unipersonnelle.
2. [Guide pratique APIEx](https://monentreprise.bj/APIEX_Guide_pratique_v2_3e1993847e.pdf) : 17 pages, dont pièces SARL/SUARL, pp. 6-7, statuts sous seing privé, versement ou tableau des apports et procédure numérique.
3. [Procédure de création APIEx](https://monentreprise.bj/API_Ex_Procedure_de_creation_e7d406da42.pdf) : formulaire unique rempli sur monentreprise.bj, documents, paiement externe.
4. [AUDCG publié sur le portail officiel béninois](https://monentreprise.bj/Acte_uniforme_OHADA_du_15_decembre_2010_portant_sur_le_droit_commercial_general_451385d3c7.pdf) : articles 45 et 47 contrôlés sur les pages originales 18 et 20, extraction textuelle mal encodée complétée par lecture OCR.

Les documents publics ont été téléchargés seulement dans `/tmp`. Aucun exemple client ni fichier confidentiel n’a été repris.

## Règles retenues et limites

- Article 2 : statuts privés permis pour SARL et SARL unipersonnelle. L’obligation de dépôt notarial par défaut des modèles sénégalais n’est pas transposée.
- Article 3 : mentions requises, notamment identité de chaque apporteur, apport, titres remis, capital et fonctionnement. Les données manquantes restent à compléter.
- Article 6 : capital fixé librement dans les statuts et parts de valeurs nominales égales ; aucun minimum de 1 million FCFA ni valeur nominale numérique inventée.
- Articles 7-8 : versement dans un établissement agréé au nom de la société en formation, avec récépissé réel. Aucun versement n’est déduit du capital déclaré et aucun reçu n’est produit.
- Article 9 : autres dispositions OHADA conservées ; les annexes sont une base de projet, pas une validation juridique actuelle.
- AUDCG article 45 : déclaration d’une personne physique ; article 47 : personne morale. Le projet béninois utilise l’article correspondant.
- Le guide actuel APIEx annonce que les statuts SARL/SUARL sont générés par son propre portail. Sankofa produit une adaptation préparatoire des annexes, pas une copie de cette sortie officielle et pas un formulaire unique APIEx fabriqué.
- Le lien « Pièces requises » de la page officielle n’a pas renvoyé un PDF exploitable. Le guide intégral lisible a été utilisé à la place, sans inventer de lien de remplacement.

## Documents préparés

- Fiche de renseignements EI ou personne morale, à reporter sur le formulaire unique du guichet : interne et non officielle.
- Déclaration sur l’honneur selon l’article 45 ou 47 AUDCG : projet à confirmer et signer par le déclarant ; aucune déclaration personnelle n’est présumée vraie.
- Liste des dirigeants : projet existant localisé, sans certification fabriquée.
- Statuts SARL/SARLU : adaptation des annexes officielles, dans la présentation Word existante sans logo ni armoiries ivoiriens ; paire PDF automatique via le convertisseur actuel.
- Formes hors SARL : ce lot n’ajoute aucune exemption notariale ni modèle national non vérifié. Les parcours précédents restent inchangés.

Les statuts sont préparés avec les seuls nom, activité, siège, capital déclaré et gérant proposé du dossier. Le gérant n’est pas assimilé à un associé. L’identité des associés, leur répartition, le montant effectivement versé, le dépositaire, la référence du récépissé, les dates et signatures restent blancs faute de données confirmées.

## Points en attente

- Validation des projets par un juriste habilité avant usage client signé/déposé ; ce lot n’enregistre aucune approbation.
- Déclaration de régularité et de conformité : exigence de l’article 47 AUDCG, modèle fiable et revue à obtenir. Le modèle générique non validé n’est pas utilisé au Bénin ; l’inventaire ne prétend pas que le pack est officiel ou complet.
- Aucun récépissé bancaire, RCCM, IFU, notification CNSS, certificat DGT, QR officiel ou attestation administrative généré.
- Le choix et l’authenticité du récépissé externe, les pièces de tous les associés, apports particuliers et éventuels commissaires aux apports restent à examiner par l’équipe.
- Pas de révision des tarifs, modalités de paiement ni obligations fiscales d’après des passages de guide seulement ; ces sujets dépassent le lot.

## Architecture et conservation

- La base juridique et les restrictions béninoises sont browser-safe dans `beninCreation.ts` ; les paragraphes nationaux sont server-only dans `beninStatutes.server.ts`, appelés par le générateur existant.
- Les anciens modèles de DSV et de conformité non validée sont explicitement bloqués pour BJ dans toutes les générations de bibliothèque ; la Côte d’Ivoire, le Sénégal et le Togo gardent leurs règles.
- Les données de bibliothèque ne déduisent plus, pour BJ, que le gérant est associé/fondateur.
- L’empreinte d’entrée reçoit la version nationale uniquement pour BJ. Un dossier béninois régénéré réutilise les mêmes documents avec les mêmes entrées/version ; les jobs des autres pays ne changent pas. Aucun dossier conservé n’est réécrit ni régénéré automatiquement.
- Pas de migration, de nouvelle permission, de rôle, de prix ni d’appel administratif. Génération et archivage restent dans le moteur existant et les documents immuables.
- Retour arrière : retirer BJ du catalogue de format et la branche nationale du générateur dans une version ultérieure, sans supprimer de fichier stocké ni de job.

## Vérifications

- 50 tests ciblés réussis : règles BJ, huit fichiers Word/PDF archivés en mémoire, refus DSV, gérant non associé, données de versement absentes, version BJ et régressions SN/TG/CI et moteur de formalisation.
- Génération temporaire d’un Word et PDF SARLU fictifs : deux pages PDF, texte lisible, source 2014-220, mentions de projet, informations de versement laissées en pointillés ; première page inspectée visuellement.
- Dernière compilation automatique OK. Les avertissements du service e-mail dans le test moteur préexistaient et sont liés au service simulé.
- Aucun essai sur un dossier réel, aucune inscription sur monentreprise.bj, aucun paiement ou dépôt, aucune publication. L’essai fournisseur et l’acceptation administrative ne sont pas établis.