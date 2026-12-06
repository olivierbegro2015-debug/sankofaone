# Chargement des autres pages — 6 décembre 2026

## Mesures visiteurs

Derniers sept jours, robots exclus ; une valeur maximale par série et métrique avant p75. Aucune autre page que /pays/ci ne dispose de 30 mesures par métrique : impossible de classer leur rapidité réelle avec confiance. Seuils Google : FCP 1 800 ms, LCP 2 500 ms, INP 200 ms, CLS 0,1.

| Page | Mesure | Nombre | p75 | Taux bon |
|---|---|---:|---:|---:|
| / | CLS | 2 | 0.426 | 0% |
| / | FCP | 2 | 1801.000 | 50% |
| / | INP | 2 | 164.000 | 100% |
| / | LCP | 2 | 4584.000 | 0% |
| /annuaire | CLS | 2 | 0.004 | 100% |
| /annuaire | FCP | 2 | 4535.000 | 50% |
| /annuaire | INP | 1 | 216.000 | 0% |
| /annuaire | LCP | 2 | 4748.000 | 50% |
| /boussole | CLS | 2 | 0.015 | 100% |
| /boussole | FCP | 2 | 630.000 | 100% |
| /boussole | INP | 1 | 40.000 | 100% |
| /boussole | LCP | 2 | 630.000 | 100% |
| /entreprenant | CLS | 1 | 0.240 | 0% |
| /entreprenant | FCP | 1 | 728.000 | 100% |
| /entreprenant | LCP | 1 | 728.000 | 100% |
| /guichet-numerique | CLS | 1 | 0.000 | 100% |
| /guichet-numerique | FCP | 1 | 960.000 | 100% |
| /guichet-numerique | INP | 1 | 88.000 | 100% |
| /guichet-numerique | LCP | 1 | 960.000 | 100% |
| /offres | CLS | 1 | 0.001 | 100% |
| /offres | FCP | 1 | 784.000 | 100% |
| /offres | LCP | 1 | 784.000 | 100% |
| /partenaires | CLS | 1 | 0.008 | 100% |
| /partenaires | FCP | 1 | 1268.000 | 100% |
| /partenaires | LCP | 1 | 1268.000 | 100% |
| /simulateur | CLS | 3 | 0.000 | 100% |
| /simulateur | FCP | 3 | 984.000 | 100% |
| /simulateur | INP | 1 | 120.000 | 100% |
| /simulateur | LCP | 3 | 984.000 | 100% |
| /transition | CLS | 5 | 0.000 | 100% |
| /transition | FCP | 5 | 528.000 | 80% |
| /transition | INP | 3 | 88.000 | 100% |
| /transition | LCP | 4 | 1391.000 | 75% |
| /tutoriels | CLS | 1 | 0.000 | 100% |
| /tutoriels | FCP | 1 | 2768.000 | 0% |
| /tutoriels | LCP | 1 | 2768.000 | 0% |

## Essai contrôlé en ligne, avant correction

16 pages × ordinateur/téléphone = 32 ouvertures, HTTP 200, sans erreur JavaScript. Cache désactivé. Téléphone : 507 × 489, processeur ralenti ×4, 100 ms de latence et 200 000 octets/s. Ordinateur : 1280 × 1800, réseau normal. Une lecture par page/appareil : relevé de laboratoire, pas p75 visiteurs, pas garantie tous réseaux.

| Page | FCP ordinateur ms | LCP ordinateur ms | FCP téléphone ms | LCP téléphone ms |
|---|---:|---:|---:|---:|
| /offres | 1900 | 1900 | 2048 | 2048 |
| /simulateur | 1912 | 1912 | 716 | 6148 |
| /boussole | 1388 | 1388 | 708 | 708 |
| /transition | 1808 | 1808 | 1368 | 1368 |
| /annuaire | 1292 | 1292 | 1736 | 1736 |
| /partenaires | 1120 | 1120 | 700 | 700 |
| /olivier-begro | 1416 | 1416 | 756 | 904 |
| /osc | 1564 | 1564 | 756 | 756 |
| /guichet-numerique | 1020 | 1020 | 956 | 956 |
| /outils-gestion | 2160 | 2160 | 1952 | 1952 |
| /suivi-pnri | 1300 | 1300 | 760 | 760 |
| /tutoriels | 1392 | 1392 | 796 | 3824 |
| /whatsapp | 352 | 352 | 740 | 6180 |
| /confidentialite | 276 | 276 | 1340 | 1340 |
| /data-deletion | 1992 | 1992 | 1600 | 1600 |
| /assistant-ia | 360 | 360 | 736 | 736 |

## Causes et corrections

- Toute page chargeait automatiquement OneApp via une instruction exécutée à l’import de la configuration de `/`. Suppression de ce téléchargement anticipé : le compte reste chargé à l’ouverture effective de `/` et lors de la connexion. Aucun changement de permissions, de données ni de règles commerciales.
- Couverture du tutoriel PNG : 136 566 → 27 832 octets en WebP identique, soit −79,6 %. Préchargement limité à /tutoriels ; vidéo toujours `preload="none"` sans téléchargement avant lecture.
- LCP tardif de /simulateur dans cet essai : bandeau cookies apparu après l’hydratation (et non image de résultat). /whatsapp : message initial après hydratation. Le consentement n’a pas été caché ou désactivé pour embellir les scores.

## Comparaison isolée et limites

Quatre pages × deux appareils × deux variantes × deux lectures. Variante corrigée obtenue en interceptant seulement le bundle publié pour supprimer l’expression de téléchargement et en remplaçant le PNG par le WebP. Les requêtes chutent : /offres 168 → 79 ; /outils-gestion 175 → 82–83 ; /tutoriels 172 → 94 ; /whatsapp 168 → 93. OneApp absent des requêtes corrigées. L’interception sert le bundle décompressé et biaise les octets et temps : aucune réduction de temps de ce montage n’est présentée comme résultat réel. Les premiers affichages varient sensiblement entre essais ; seules les suppressions de requêtes et la taille de l’image sont des gains établis.

## Vérification de l’aperçu

- Script conservé : `scripts/test-page-loading-preview.py`.
- 32 ouvertures des 16 pages, connecté, ordinateur et téléphone, sans téléchargement de OneApp ni erreur JavaScript ni débordement.
- Rapprochement avec deux lignes fictives : correspondance affichée, enregistrement disponible ; aucun clic d’écriture.
- Espace client /?espace=1#dashboard toujours accessible, compte reconnu.
- 37 tests des redirections, polices, langues et calculs réussis.
- Rien publié. Après publication autorisée, mesurer à nouveau les visiteurs ; au moins 30 mesures par page/métrique avant de conclure sur leur p75.
