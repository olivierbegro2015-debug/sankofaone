# Vérification et activation d’un partenaire ivoirien fictif

Essai du 6 décembre 2026, demandé par Olivier BEGRO.

## Isolation

Le dossier « DOSSIER FICTIF — AUCUN AGRÉMENT RÉEL » existe uniquement en mémoire dans les tests. Ses références ne sont ni des justificatifs ni une preuve de vérification officielle.

Le vrai formulaire administrateur et les véritables règles des points d’accès de contrôle et d’activation sont exécutés ensemble. Les lectures de la liste, la persistance, la contresignature et les notifications sont remplacées par des doubles locaux. Aucun compte n’a reçu de rôle administrateur ; aucune candidature, convention, notification ou prestation n’a été enregistrée dans Lovable Cloud.

## Résultats

| Scénario | Résultat constaté |
| --- | --- |
| Candidature CI sans contrôle | Bouton d’activation fermé ; création d’une prestation refusée par les règles serveur. |
| Contrôle confirmé, source et date renseignées | Contrôle lié à l’identité exacte du dossier et à l’administrateur fictif ; candidature toujours en attente, aucune contresignature. |
| Contrôle valide et convention fictive signée | Action explicite d’activation ; contresignature simulée une fois ; candidature active uniquement en mémoire. |
| Fermeture et remontage du formulaire | Le contrôle et l’état actif sont relus depuis la persistance simulée ; l’activation n’est plus proposée. |
| Convention non signée | Activation fermée à l’écran et refus serveur si l’action est appelée directement ; candidature toujours en attente. |
| Source de contrôle incomplète | Refus serveur ; aucune écriture ni contresignature ; activation fermée. |

58 tests réussis dans huit fichiers : parcours intégré fictif, contrôle CI, formulaire, conventions, professions, prestations et mode test.

## Limites

- L’essai intégré utilise un environnement de formulaire automatisé local, pas le site publié ni un véritable registre professionnel.
- La persistance vérifiée est celle du double en mémoire : cet essai ne valide pas un rechargement sur Cloud.
- La contresignature du parcours fictif est simulée : aucun document engageant n’est signé.
- Aucun appel de publication de prestation, commande, paiement ou livraison après activation n’est effectué.
- La vérification et l’activation d’un véritable partenaire restent subordonnées à son dossier authentique, au contrôle réel de son inscription et à sa convention signée.
- Aucune publication du site n’a été demandée ni effectuée pour cet essai.

Commande reproductible :

```sh
bunx vitest run src/test/partner-ci-activation-flow.test.tsx src/test/partner-ci-verification.test.ts src/test/partner-ci-verification-form.test.tsx src/test/partner-contract-flow.test.ts src/test/partner-contract.test.ts src/test/partner-professions.test.ts src/test/partner-services.test.ts src/test/partner-demo.test.ts --maxWorkers=2
```