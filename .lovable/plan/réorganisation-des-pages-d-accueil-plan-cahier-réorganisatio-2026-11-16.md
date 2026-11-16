# Réorganisation des pages d'accueil — plan (cahier « Réorganisation UX/UI »)

Audit fait en lecture seule. Rien n'est changé tant que tu n'as pas validé ce plan. Rien n'est publié sans ton accord écrit.

## Ce que l'audit a trouvé

Accueil public (page pays) — ordre actuel :
1. En-tête (logo officiel, pays, langue, connexion) — conforme ; sur téléphone, le bouton « Connexion » est caché.
2. Bannière « Crée ton entreprise facilement et rapidement » — pas le titre demandé.
3. Trois choix « Aujourd'hui, tu veux… » — existent, mais pas avec les mots demandés.
4. Bandeau PAES 2026 — trop haut, sans lien de preuve.
5. Les 5 étapes + « À la fin, je reçois » — expliquent la création, pas le suivi.
6. Les 4 espaces — présents, mais avant les prix.
7. « Disponible partout » (ordinateur, mobile, WhatsApp) et un grand bloc pays (autorité, monnaie, étapes nationales).
8. « Nos prix » — trop bas ; les boutons TPE et PME perdent l'offre choisie.
9. Public visé, puis pied de page (contacts).
Manquent : une FAQ, une vraie liste des pays où le service est ouvert, une rubrique partenaires sur l'accueil. Le prix de la formalisation est montré deux fois.

Accueil client connecté :
- Ton abonnement : déjà bien fait (« n'a pas pu être vérifié » n'est jamais montré comme « pas d'abonnement »).
- « Entreprise immatriculée » : seulement avec la preuve officielle — conforme.
- Mais la prochaine action et les échéances arrivent sous les 4 espaces ; pour une entreprise déclarée déjà immatriculée, il n'y a pas de bloc « prochaine action » ; Djeli n'est mis en avant que pendant la création.

## Ce que je propose

Accueil public, dans l'ordre du cahier :
1. En-tête compact ; bouton « Connexion » visible aussi sur téléphone.
2. Bannière « Ton activité. Ton entreprise. Ton avenir. » avec la photo du pays (actuelle).
3. Trois boutons : « Formaliser mon activité », « Créer mon entreprise », « Gérer mon entreprise » → mêmes parcours qu'aujourd'hui (simulateur avec intention et pays ; en Côte d'Ivoire, l'entreprenant renvoie toujours vers e-Entreprenant).
4. « Comment ça marche » : 5 étapes courtes + comment suivre ton dossier (une seule explication, les répétitions retirées).
5. Prix du pays choisi (formalisation, TPE, PME, sur devis), en monnaie locale ; les boutons gardent l'offre choisie jusqu'à l'inscription.
6. Les 4 espaces : Créer, Gérer, Sécuriser, Développer.
7. PAES 2026 et preuves de confiance — avec un lien vers l'annonce officielle (à me fournir), sinon bandeau gardé tel quel, sans ajouter de nouvelle affirmation.
8. Pays ouverts (niveau de service par pays), partenaires, FAQ courte (6 questions, réponses tirées des règles déjà en place), assistance (WhatsApp, téléphone, e-mail).

Accueil client connecté, dans cet ordre :
1. Ma prochaine action (pour tous les cas, y compris entreprise déclarée).
2. Mes démarches en cours.
3. Mes échéances.
4. Les 4 espaces.
5. Djeli, toujours visible.

Gardés sans changement : logos officiels, couleurs du pays, traductions, langues, règles d'abonnement, accès aux modules, back-office, partenaires, guichet GUDE-PME, paiements, base de données.

## Vérifications avant de te montrer le résultat
- Visiteur et client connecté, ordinateur et téléphone, plusieurs pays et langues (dont l'arabe).
- Les 3 boutons mènent au bon parcours avec le pays et la langue.
- Prix par pays, offre gardée jusqu'à l'inscription.
- Reprise d'un dossier après connexion, modules réservés, parcours partenaire et guichet.
- Tests automatiques, vitesse de chargement mesurée avant / après.

## Retour arrière
Changements faits seulement dans l'affichage (pages d'accueil). Revenir en arrière = remettre l'ancien ordre ; aucune donnée touchée.

## Détails techniques
- Fichiers : src/one/Welcome.tsx (ordre des sections, nouveaux blocs FAQ / pays / partenaires), src/one/v5/V31.tsx (bannière, AwardBanner), src/one/intake.ts (libellés des 3 intentions + traductions dans appI18n), src/one/v5/Shell.tsx (connexion mobile), src/one/OneApp.tsx (ordre de l'accueil connecté, AutopilotPanel dans la branche « déjà immatriculée »).
- Offre gardée : passer offre=TPE/PME à openLogin('signup') puis vers « Mon abonnement ».
- Nouveaux textes via L() + addTranslations (en, pt, es, ar) ; mise à jour de src/test/intents-official-language.test.ts.
- Mesure : Playwright (temps de chargement, poids des images) avant / après.
