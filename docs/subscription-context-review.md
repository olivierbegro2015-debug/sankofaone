# Relecture ciblée — abonnement et entreprise sélectionnée

## Règle
L’abonnement affiché, ses dates, son historique et ses boutons doivent appartenir à l’entreprise sélectionnée, jamais à celle visitée auparavant.

## Endroits relus
| Endroit | Code lu | Résultat pour cette règle |
|---|---|---|
| Mon abonnement : état, renouvellement, pause, arrêt, reprise, paiement en attente et historique | `src/one/Subscriptions.tsx` | Deux défauts reproduits par tests : une ancienne réponse remplaçait la nouvelle ; un ancien échec affichait une erreur pour la nouvelle entreprise. L’instance entière est maintenant attachée à l’identifiant de l’entreprise, y compris les identifiants de nouvel essai et les contrôles locaux. |
| Accueil client, suggestion d’offre et accès Gérer/Sécuriser/Développer ; accès aux rendez-vous | `src/one/OneApp.tsx` | La lecture de la formule ignore les réponses après changement d’entreprise ; l’espace lu est affiché seulement si son identifiant correspond à l’entreprise active. Les rendez-vous sont montés avec une clé par entreprise. Pas de modification. |
| Offres publiques TPE/PME | `src/one/Welcome.tsx` | Prix catalogue sans lecture de l’abonnement d’une entreprise ; intention et pays transmis à l’inscription. Pas de modification. |
| Lecture serveur de l’abonnement et de ses événements | `src/one/subscription.server.ts` (`loadSubscription`) | Paiements et événements filtrés par `business_id`. Pas de modification. |
| Lecture client et pause/reprise/arrêt côté serveur | `src/one/engineRecords.server.ts`, branche `subscription` | Entreprise de la demande utilisée pour lire, calculer et écrire les événements. Pas de modification. |
| Souscription, renouvellement et supplément TPE→PME | `src/one/payments.functions.ts`, `startPayment` | Identifiant de l’entreprise transmis, propriétaire vérifié pour cette entreprise, supplément calculé pour elle. Pas de modification. |
| Préparation des paiements en base | `drizzle/migrations/0093_lot_e_subscription_events_upgrade.sql` et `0110_youth_card_cancel_stale_pending.sql` | Fonctions `prepare_subscription_upgrade` et `prepare_sankofa_payment` : entreprise vérifiée et stockée dans le paiement. Pas de modification. |
| Confirmation des paiements en base | `drizzle/migrations/0110_youth_card_cancel_stale_pending.sql`, `finalize_sankofa_payment` | Paiement relu par référence de transaction ; rattachement existant conservé. Pas de modification. |
| Rappels automatiques | `src/one/subscription.server.ts` (`runSubscriptionReminders`) | Chaque passage garde son propre identifiant d’entreprise pour paiements, événements, destinataires et déduplication. Pas de modification. |
| Abonnements et fidélisation au back-office | `src/one/AdminSubscriptions.tsx`, branche correspondante dans `src/one/engineAdmin.server.ts`, `src/one/subscriptionStats.ts` | Chiffres agrégés par entreprise dans le périmètre autorisé, sans dépendance à la sélection client. Pas de modification. |

## Vérification et limites
- Les deux tests de réponses tardives échouaient avant correction et passent après correction.
- Un troisième test vérifie que l’ancien abonnement disparaît et que les boutons de souscription restent désactivés pendant le chargement de la nouvelle entreprise.
- Tests des abonnements, rappels et conversions exécutés localement.
- Essai à l’écran du 25 novembre : session du propriétaire vérifiée ; son compte contient une seule entreprise. Une seconde entreprise et deux abonnements distincts ont donc été simulés uniquement dans les réponses reçues par le navigateur, sans les enregistrer en base.
- Trois scénarios réussis sur l’aperçu local (1280×1800 et 635×529) : changer de A vers B pendant le chargement, recevoir une réponse A après la lecture de B, recevoir une panne A après la lecture de B, puis panne B suivie d’un clic sur « Réessayer ». Les boutons restent désactivés pendant la lecture ; la formule PME, les dates et l’historique affichés restent ceux de B après la réponse tardive de A.
- Aucun nouveau défaut constaté dans ces scénarios ; aucun code de l’application modifié pour cet essai. Aucune erreur JavaScript observée et aucune écriture métier transmise par le dispositif d’essai. Les premiers essais dont le format de réponse simulée était incorrect ont été écartés.
- Limite : deux entreprises réelles avec leurs abonnements réels n’ont pas été testées ; les réponses d’abonnement et d’espace entreprise étaient simulées, la session était réelle.
- Lecture des fichiers de migration uniquement : aucune inspection ni exécution des fonctions installées en ligne.
- Aucun paiement, rappel, événement, permission, réglage ou donnée existante modifié. Rien publié.