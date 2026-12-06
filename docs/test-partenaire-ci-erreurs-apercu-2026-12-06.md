# Erreurs du parcours partenaire CI — essais dans l’aperçu

Le 6 décembre 2026 : **24 scénarios navigateur réussis**, soit 12 cas sur ordinateur et les mêmes sur téléphone 507 × 489. Les captures des messages de conflit ont été relues. Aucun plantage JavaScript observé pendant les scénarios.

## Cas couverts

1. Confirmation du contrôle non cochée : enregistrement et activation fermés.
2. Source trop courte : validation du formulaire, aucun envoi.
3. Date future : refus simulé affiché, activation fermée.
4. Accès interdit : refus simulé affiché, contrôle non enregistré.
5. Candidature modifiée pendant le contrôle : conflit simulé affiché.
6. Erreur serveur : contrôle non enregistré, champs conservés et nouvelle tentative possible.
7. Connexion interrompue : erreur affichée, aucune activation ; nouvelle tentative manuelle de contrôle possible.
8. Réponse lente : bouton d’enregistrement désactivé, une seule demande pendant l’attente.
9. Convention non signée malgré le contrôle : activation fermée.
10. Contrôle lié à une ancienne identité : activation fermée.
11. Conflit pendant l’activation : erreur affichée, candidature fictive toujours en attente.
12. Liste indisponible : erreur affichée, aucune action d’activation possible.

Les reprises après refus simulent uniquement l’enregistrement du contrôle : la confirmation revient décochée, le dossier reste en attente et aucune activation n’est déclenchée.

## Isolation et limites

- Le navigateur ouvre le véritable aperçu localhost avec le compte d’Olivier, sans lui ajouter de rôle ni modifier son profil.
- Les réponses des points d’accès partenaires sont remplacées dans le navigateur par un seul dossier fictif. Les demandes d’activation et de contrôle sont interceptées : elles ne rejoignent jamais Lovable Cloud.
- Toute autre mutation métier détectée par le script est bloquée et fait échouer l’essai. Aucun paiement, signature, notification, publication de prestation ou changement de candidature réelle.
- Les codes d’erreur Cloud sont simulés dans ces essais : cela valide leur gestion par l’interface, pas une panne réelle ni l’intégration du stockage.
- En complément, les huit fichiers de tests existants exécutent les règles serveur et formulaires localement : **58 tests réussis**.
- Aucun essai sur le site publié et aucune publication effectuée.

## Relancer

Depuis le projet, avec Playwright et les outils Lovable disponibles :

```sh
lovable auth-session --json --self
mkdir -p /tmp/browser/partner-ci-errors
cp scripts/test-partner-ci-preview.py /tmp/browser/partner-ci-errors/check_errors.py
python3 /tmp/browser/partner-ci-errors/check_errors.py
```

Le script accepte uniquement localhost:8080 et conserve ses captures dans son dossier temporaire ; il ne contient aucune session ni aucun secret. Une modification du format des réponses TanStack peut nécessiter d’adapter le générateur d’enveloppe du script.