# Chargement des pages — 6 décembre 2026

## Mesures visiteurs avant modification

Fenêtre : 29 novembre au 6 décembre 2026, sept jours, hors robots. Chaque série de mesure est ramenée à sa valeur maximale avant calcul du 75e percentile.

| Page | Mesure | Nombre | p75 | Objectif Google | Part « bonne » |
| --- | --- | ---: | ---: | ---: | ---: |
| /pays/ci | Premier contenu FCP | 34 | 5,97 s | ≤ 1,8 s | 50 % |
| /pays/ci | Plus grand contenu LCP | 32 | 5,77 s | ≤ 2,5 s | 68,75 % |
| /pays/ci | Décalages CLS | 33 | 0 | ≤ 0,1 | 90,9 % |
| /pays/ci | Réponse TTFB | 36 | 0,52 s | — | 83,3 % |
| /pays/ci | Interaction INP | 23 | 224 ms | ≤ 200 ms | 69,6 % |

Le nombre de lectures suffit à constater un chargement lent pour FCP/LCP sur CI, mais pas à conclure sur INP. Les autres pages ont moins de 30 lectures par mesure : données insuffisantes pour classer leur vitesse. Exemple /pays/ma : LCP et FCP p75 1,49 s, 11 lectures chacun ; /transition : FCP p75 0,53 s, cinq lectures.

FCP et LCP proches indiquent un retard de l’affichage initial, pas nécessairement une photo arrivant tard seule. Le relevé navigateur a identifié une feuille de police distante ajoutée comme feuille de style bloquante, ainsi que des dépendances d’authentification et de parrainage importées dès l’accueil.

## Optimisations réalisées

- Police Montserrat commune : téléchargement avec média `print`, activation au chargement seulement ; contenu lisible avec la police de secours sans attendre le service de police. Le nom et les graisses de la police sont inchangés.
- Empreinte/visage et connexion WhatsApp : chargement séparé uniquement quand leur formulaire est affiché. Aucun changement des fonctions de connexion ni de leurs autorisations.
- Simple mémorisation du code de parrainage séparée des outils du compte : l’accueil ne charge plus le panneau de parrainage, ses appels et ses dépendances.
- Préférences pays/langue et économie de données lues en parallèle lors de l’ouverture des pages.
- Aucune mise en cache de données privées, aucune suppression de contrôle, aucune modification de prestataire, budget ou compte de paiement.

## Validation

- 59 tests ciblés réussis : police non bloquante, parrainage, langues, démarrage, connexion par clé, inscription et économie de données.
- Navigateur : quatre accueils CI/NG/ZA/EG sur ordinateur et téléphone, images chargées et aucun débordement ni plantage.
- Six pages publiques sur téléphone : CI, offres, simulateur, partenaires, transition, guichet numérique.
- Connexion : champs de mot de passe et option empreinte/visage visibles sur les deux formats ; option WhatsApp observée sur téléphone. Aucun message WhatsApp ni connexion engageante déclenché.
- Vérification réseau de l’aperçu CI : les modules Passkey, WaLogin et ReferralCard ne sont plus téléchargés à l’ouverture de l’accueil.
- Dernier état de compilation disponible : réussi.

Comparaison laboratoire exploratoire : réponse de police volontairement retardée de trois secondes ; une visite avec le HTML publié puis une avec uniquement le chargeur de police corrigé. Premier contenu observé : 1,508 s contre 0,976 s. Il s’agit de deux essais isolés, **pas d’une amélioration p75 prouvée**, ni d’une mesure de tous les réseaux.

## Limites

Les corrections sont dans l’aperçu, non publiées. Une publication autorisée puis au moins 30 nouvelles lectures par page et mesure sont nécessaires pour confirmer un gain réel. Les temps des services WhatsApp, e-mail, IA et paiement restent dépendants de leurs prestataires ; ils ne sont ni modifiés ni annoncés plus rapides par cet essai. Aucun essai de charge en production ni changement de capacité Cloud.