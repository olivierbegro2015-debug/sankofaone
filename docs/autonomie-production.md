# Autonomie Sankofa One — état du 29 novembre 2026

## Conclusion de l’audit
L’autonomie totale **n’est pas acquise**. Les parcours métier déterministes ne consomment pas d’IA, mais la production actuelle utilise Lovable Cloud pour les comptes, données et documents. Sans crédits Cloud, ces services peuvent être mis en pause : aucune modification de texte ou de menu ne supprime cette dépendance.

Hostinger retenu pour un environnement d’essai séparé. Lecture du compte : un VPS en fonctionnement, 2 processeurs, 8 Go mémoire, 100 Go disque, Ubuntu 26.04. La charge existante, Docker, accès d’administration, sauvegardes et capacité de restauration n’ont pas été vérifiés. Son adresse ne correspond pas au relais CinetPay documenté : ne pas les confondre ni modifier le relais.

## Matrice sourcée
| Service | Dépendance actuelle / source | Risque | Alternative à préparer | État / essai |
|---|---|---|---|---|
| Comptes | client.ts + auth-middleware.ts : backend Cloud | indisponibilité Cloud | environnement compatible Auth, clés de signature et callbacks | non migré |
| Données / droits / audit | engine*.server.ts, SQL drizzle/migrations | base indisponible | export PostgreSQL, rôles, RPC, triggers et RLS | aucun export réel effectué |
| Documents | documents.server.ts, financialStatements.server.ts : stockage Cloud | fichiers inaccessibles | copie objets + chemins + politiques | non migré ; DB seule insuffisante |
| Pages / API / mobile | vite.config.ts : TanStack Start SSR ; Capacitor charge HTTPS | hébergement indisponible | serveur compatible SSR et routes serveur | configuration indépendante non testée |
| Médias publics | src/assets/*.asset.json : pointeurs hébergés | médias manquants hors plateforme | exporter et réhéberger les objets référencés | source seule ne contient pas tous les octets |
| Djeli | assistant.functions.ts, whatsappDjeli.server.ts : Gateway | crédits IA / fournisseur | fournisseur configuré séparément, FAQ validée | facultatif ; modèles non remplacés |
| OCR | identity.functions.ts, receipt.functions.ts, utilityBill.functions.ts | crédits IA | saisie utilisateur confirmée | identité : saisie manuelle ajoutée ; reçus/factures disposent de saisie manuelle |
| Traductions | i18n + aiBudget.server.ts translation_cache | couverture non statique complète | conserver traductions validées et cache exporté | cache lisible IA désactivée ; traductions manquantes non inventées |
| Preuves | engineContext.server.ts scanProof | OCR indisponible | contrôle d’authenticité par personnel autorisé | aucun allègement des preuves |
| Veille | legalWatch.server.ts : Firecrawl + IA | crédits et accès | collecte/fournisseur indépendants + validation | analyse automatique différée si IA désactivée ; pas de remplacement prétendu équivalent |
| WhatsApp | whatsappTransport.server.ts : Meta direct ou Gateway | Meta, hébergement, éventuellement Gateway | préserver Meta direct et réception signée | dix menus testés localement ; vrai message encore attendu |
| Paiements | cinetpay*.server.ts, joonapay.server.ts | fournisseur / relais | préserver adapters et rapprochement signé | aucun paiement réel lancé |
| E-mails | lib/email-templates/send-email.ts, routes/lovable/email | clé et service Lovable | fournisseur de courriel + hooks Auth compatibles | non remplacé |
| Plans de situation | seatPlan.server.ts : Maps Gateway | accès fournisseur | compte fournisseur indépendant + adapter | non remplacé |

Coûts réels par service : non mesurés dans cet audit. Zéro crédit Lovable ne signifie pas hébergement, stockage, e-mail ou messages Meta gratuits. Aucun achat ni estimation de capacité à 250 000 utilisateurs effectué.

## Modifications compatibles
- `AI_ENABLED=false` refuse les nouvelles réservations IA, y compris traductions non mises en cache, OCR et revue IA ; n’altère pas les droits métier.
- `DJELI_ENABLED=false` désactive uniquement Djeli et sa transcription WhatsApp, sans supprimer les menus.
- Variables absentes : comportement IA existant conservé ; aucune désactivation réelle appliquée aux secrets de production.
- Ces variables sont des interrupteurs, pas une passerelle multi-fournisseurs ni un circuit breaker durable. Budgets 350 USD : restent des alertes conformément au choix précédent ; aucun nouveau blocage financier imposé.
- Identité : photo et champs saisis manuellement, OCR sur action séparée ; rattachement par les mêmes endpoints autorisés.

## Migration et retour arrière (à exécuter sur copie uniquement)
1. Inventorier chaque route, fonction SQL, table, bucket, objet média, tâche, secret (nom seulement) et callback ; rapprocher l’inventaire source et la base réelle.
2. Obtenir un export complet autorisé de Cloud, incluant utilisateurs/Auth et objets Storage ; les clés privilégiées Cloud ne sont pas récupérables par l’utilisateur. Ne pas promettre qu’un export source contient les mots de passe ou données réelles.
3. Sauvegarde chiffrée quotidienne : objectif validé perte ≤24 h, remise en service ≤4 h. Export fichiers distinct ; tester la restauration avant toute recette.
4. Créer environnement indépendant séparé sur Hostinger après contrôle des ressources et autorisation. Ne pas changer DNS ni réutiliser les ports/services du relais.
5. Adapter build SSR, sessions, e-mails, médias et connecteurs ; Dockerfile seulement après validation du résultat de compilation hors plateforme. Aucun conteneur statique présenté comme équivalent au serveur TanStack.
6. Importer une copie ; tester comptes/isolement, dossiers, immutabilité, documents, abonnements, délais, paiements sandbox, signatures, WhatsApp signé et tâches. Sessions/signatures Auth peuvent exiger une réauthentification ; ne pas garantir la portabilité des mots de passe sans export vérifié.
7. Tester A–K du cahier : crédits à zéro, fournisseur absent, Lovable inaccessible, hors ligne, paiement en panne, reprise, restauration, charge, langue/pays et multi-canal ; **pas encore réalisés sur environnement indépendant**.
8. Validation LEGALIS AFRICA, synchronisation finale et basculement DNS explicitement autorisés ; conserver environnement actuel pour retour arrière. Éviter toute double écriture pendant la synchronisation.

## Réception actuelle
- Publication demandée des corrections WhatsApp uniquement ; elle ne migre ni l’hébergement ni les données.
- Menus : tests locaux du moteur, pas simulation de réception Meta.
- Essai téléphone : Olivier a accepté d’envoyer MENU après confirmation ; aucun callback récent au dernier contrôle.
- Audit et source exportables ; migration, fournisseur IA indépendant, centre de contrôle complet, Docker validé, restauration et charge restent non réceptionnés.