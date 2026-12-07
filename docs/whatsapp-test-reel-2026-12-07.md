# WhatsApp réel — 7 décembre 2026

## Contrôle après publication
- Le message réel « Fonctions » a été reçu dans l’inbox publiée à 08:44:47 UTC (horodatage Meta : 08:44:43).
- La réponse contient le menu et les commandes FONCTIONS et RECHERCHE, ainsi que les six groupes de fonctions de la première page.
- La file de réponse confirme SENT, un seul essai, sans erreur, à 08:44:51 UTC.
- Les callbacks Meta, corrélés avec l’identifiant fournisseur de cette réponse, confirment sent à 08:44:51 puis read à 08:44:52 UTC. Leur traitement est terminé sans erreur.
- Aucun message artificiel, modification Meta, paiement ou écriture métier déclenché pour ce contrôle ; seule la réponse automatique au message d’Olivier a été envoyée par l’application.

## Recherche et accès au stock
- Après avoir ouvert Créer puis commencé une saisie de nom d’entreprise, Olivier a envoyé « Recherche stock » : reçu à 08:46:10 UTC.
- La réponse « Stock et inventaires — Site sécurisé / OUVRIR stock » a été enregistrée à 08:46:11 UTC ; la file confirme SENT, un seul essai, sans erreur. La recherche est donc reconnue malgré la saisie en cours, sans devenir le nom d’entreprise.
- Olivier confirme « La page s’ouvre » sur son téléphone. Cette ouverture est une confirmation utilisateur ; la commande OUVRIR stock n’apparaît pas encore dans les messages consultés. Le contrôle ne prétend donc pas avoir corrélé un clic à une réponse de cette commande.
- Aucun blocage constaté sur la recherche ; aucune correction de code nécessaire sur ce contrôle.

## Limites restantes
Les autres fonctions attendent leurs essais en conversation réelle. L’accès à la page stock n’établit pas une saisie native complète dans WhatsApp, ni une validation des paiements, dépôts ou prestations partenaires.

## Contrôle demandé à 08:53 UTC
- Aucune nouvelle commande cliente dans les échanges consultés depuis RECHERCHE stock.
- Les réponses au menu, à Créer, au début de saisie et à la recherche ont toutes été acceptées en un essai, sans erreur. Leurs callbacks corrélés confirment la lecture ; ceux de la recherche confirment également delivered. Aucun échec Meta observé pour ces réponses.
- Le contact de cette conversation est lié à un compte, en Côte d’Ivoire, au menu, sans STOP ni transfert conseiller. Cette liaison ne vaut pas authentification, abonnement ou autorisation d’écriture.
- Le test réel nécessite les commandes émises par Olivier : ne pas simuler des messages entrants ni agir comme son téléphone.

| Prochaine commande | Vérification attendue | État |
| --- | --- | --- |
| OUVRIR tutorials | Réponse réelle, livraison, ouverture de Tutoriels | Attend le téléphone |
| OUVRIR invoices | Réponse réelle et accès aux factures avec les contrôles de compte existants | Attend le téléphone |
| OUVRIR documents | Réponse réelle et accès aux documents, sans signer | Attend le téléphone |
| OUVRIR partner | Réponse réelle et ouverture de la candidature partenaire, sans activation | Attend le téléphone |

Une question demande ces quatre essais séparés et le résultat des clics. Aucun blocage nouveau démontré et aucune modification de code effectuée à ce stade ; les autres accès ne sont pas déclarés validés.
## 09:07 UTC — Confirmation d'Olivier
Olivier indique que les liens Tutoriels, factures, documents et partenaires s'ouvrent tous. Aucune nouvelle livraison WhatsApp enregistrée après 08:46 UTC, toutes traitées sans erreur.

## Analyse de l'écart (09:33 UTC)
- Côté Sankofa One, le dernier échange enregistré date de 08:46 UTC (« Recherche stock »). Le serveur n'a reçu aucun appel WhatsApp après 08:46:13 UTC : ni message, ni statut, ni refus de signature. Les commandes envoyées vers 09:25 ne sont donc jamais arrivées jusqu'à l'application. Causes possibles hors du code : un autre numéro destinataire, un autre projet choisi dans le réglage des messages entrants, ou le routage des conversations Meta.
- Correction du suivi : dans l'historique, les réponses restaient sur « queued » même une fois lues. Elles passent maintenant à « accepted » à l'envoi, puis à sent, delivered, read ou failed, sans jamais revenir en arrière. Les statuts arrivés en avance sont rattrapés.

## Reprise des échanges (09:50–09:52 UTC)
- Aucune capture reçue avec le message de 09:53 ; comparaison faite sur les messages enregistrés.
- Les commandes « RECHERCHE … » envoyées vers 09:25 ne sont jamais arrivées ; la réception refonctionne depuis 09:50 (Bonjour, 3, 1, Continuer, Sami, 1, Commerce, Abidjan, Confirmer), chaque réponse remise, sans erreur. Le suivi des statuts publié fonctionne (« remise »).
- Blocage trouvé : dans Sécuriser, le choix 1 (Contrats) renvoyait « Tu avais commencé quelque chose » sans dire quoi ; CONTINUER a repris une ancienne saisie de création d’entreprise. Corrigé : le message nomme la démarche en pause et la reprise l’annonce. Non publié.
- Une démarche fictive « Sami » (EI, Commerce, Abidjan) attend une confirmation dans le compte ; rien n’est enregistré tant qu’elle n’est pas confirmée.
