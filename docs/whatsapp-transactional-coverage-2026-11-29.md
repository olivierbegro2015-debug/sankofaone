# WhatsApp transactionnel — inventaire et écarts (29 novembre 2026)

## Portée et méthode
Inventaire des routes, exports createServerFn, modules serveur, écrans et tables publiques existantes. Ne constitue pas une certification de couverture fonctionnelle : les sous-actions et validations de chaque écran restent à recetter.

## 30 novembre — démarches avancées (avant publication)
- Vingt fonctions de saisie native au total, dont dix adaptations avancées : dossiers (nouveau, complément avec révision, préparation, envoi pour contrôle), neuf modifications nationales disponibles via les règles existantes, livre privé, voyages, journal comptable multiligne, profil fiscal, exercice financier, pièces reçues/signature, paiement et transmission FNE.
- Le simulateur reste le premier choix ; les 32 sous-modules existants sont conservés, e-Impôts/portails fiscaux est ajouté en CI (33 fonctions au catalogue). Les raccourcis DOSSIERS/FACTURE/PAIEMENT/FNE utilisent la même sélection que les menus ; seuls les pays/entreprises accessibles sont proposés. Aucune IA pour ces démarches.
- Les fichiers envoyés sur WhatsApp ne sont que des références au message reçu : import uniquement après confirmation authentifiée, liaison au numéro courant et date de la saisie, limite 5 Mo, signature du type de fichier recontrôlée par le coffre. Antivirus : dangereux/suspect bloqué ; indisponible/inconnu exige un accord séparé. Aucune pièce n’est une preuve officielle par défaut.
- Les réponses de modification, de soumission de dossier et de transmission fiscale exigent un consentement distinct dans l’espace sécurisé. Les mandataires choisissent leur mandat et son auteur ; les conditions originales du moteur restent applicables. Les sources comptables/fiscales et PDF à signer sont choisis dans le coffre de cette entreprise, pas depuis un identifiant envoyé dans le chat.
- Paiement : le chat prépare le choix, la confirmation ouvre le prestataire existant avec la référence serveur stable, jamais un statut payé fourni par le client. Signature : réutilise la cérémonie existante avec tracé et consentement ; CONFIRMER ne signe rien. FNE : exclusivement CI, clé entreprise et contrôles originaux ; aucune clé demandée dans WhatsApp.
- Complément 18:29 : FNE propose préparation d’une facture (B2B/B2C/B2G/B2F, NCC si nécessaire, règlement, TVA choisie, point de vente/établissement), complément sous révision, transmission et suivi. Le brouillon n’a aucun numéro FNE ; la référence affichée est seulement celle renvoyée/lue par le circuit DGI existant. Un résultat signé relu ne provoque pas un deuxième envoi ; refus/suivi non envoyé restent distincts. Commande EIMPOTS ou Gérer → e-Impôts/portails fiscaux : mêmes liens officiels que TaxPortalLinks, jamais de connexion automatique, collecte de mot de passe ni transposition du portail CI au Sénégal.
- Réessayer après un résultat perdu ne crée pas un deuxième livre/voyage/journal : ID serveur stable ; le dossier et le journal restent brouillons, les voyages restent des demandes aux agences validées. Compléter/envoyer un dossier vérifie sa révision actuelle ; une préparation incomplète affiche les pièces/informations manquantes, jamais « documents prêts ».
- Vérifications écran : dix nouvelles saisies à 517×529 et 1280×1800, dettes bloquées, langue EN gardant CI, aucun appel IA ni erreur de page. Session réelle : confirmations avec réponses fictives interceptées, choix de pièce obligatoire et consentements séparés ; aucune mutation de production.
- FNE/e-Impôts : préparation B2B complète et choix de transmission vérifiés à l’écran, sous-menu/commande e-Impôts et conservation SN ; session réelle avec résultat fictif intercepté : sélection facture + accord distinct requis avant le bouton « Envoyer à la DGI ». Aucune requête réelle à la DGI et aucun fichier fiscal réel enregistré ; 138 tests ciblés réussis.
- Suite finale complète : 291 fichiers / 2 273 tests réussis, compilation sans erreur. Publication non réalisée ; recettes avec téléphone et DGI réelle attendent autorisation et entreprise volontaire habilitée.
- Limites conservées : modèles non validés, services/paiements non ouverts, nationalités/formes ou cadres comptables non couverts restent refusés par les règles existantes. Les cérémonies de paiement/signature ne deviennent pas des opérations effectuées dans le chat. Les essais téléphoniques et échanges réels prestataire/DGI/agence, l’import réel de pièce et la recette d’un dossier complet restent à faire après publication autorisée et avec les habilitations nécessaires. La bibliothèque avancée de contrats et les actions administratives restent dans leurs espaces autorisés ; ne pas annoncer une parité intégrale de chaque sous-action Web.

## 30 novembre — saisies natives ajoutées
- Dix saisies WhatsApp sans IA : nouvelle entreprise / ajout déjà créée (profil DRAFT, preuve restant à vérifier), contrats selon pays, facture brouillon, financement local, opportunité, assistance, agrément préparatoire, registre associé/décision, échéance depuis Trésorerie.
- Le webhook signé charge seulement les entreprises dont le compte lié est membre ; réponses dans `_waDraft`, 24 h, reprise/correction/annulation, reliaison ne transfère pas les réponses. Aucun mot de passe/code de connexion demandé.
- CONFIRMER dans le chat rend les réponses consultables dans Paramètres → WhatsApp. L’écriture passe ensuite exclusivement par sankofaApi, sa session/second facteur et le moteur existant ; accès/pays/abonnement recontrôlés, consentement et statut officiel non présumés. Un identifiant serveur stable évite un second dossier après échec/reprise.
- 83 tests ciblés passent, dont confirmation/read-back en base simulée à abonnement TPE payé, refus après retrait de membre, sans abonnement, pays changé, STOP/expiration et reprise après échec ; facture fictive et langue/pays vérifiés à l’écran. Carte de confirmation lue avec compte réel, sans saisie réelle.
- **Parité native complète toujours non réalisée** : dossier complet et pièces, modifications de société, signatures/paiements, livres/comptabilité/voyages/états et transmissions restent sur les circuits sécurisés du site. EN/PT/ES/AR du simulateur gardent le lien Web. Les intitulés techniques de contrats ne sont pas tous traduits. Aucun réglage Meta modifié.
- Essai réel d’une nouvelle saisie puis confirmation/read-back après publication : à réaliser avec l’entrepreneur ; ne pas confondre la recette fictive avec une opération réelle.

## État au 30 novembre — simulateur en premier
- Menu : Simulateur, Créer, Sécuriser, Gérer, Développer, Assistance, DJELI ; les 32 fonctions restent au catalogue.
- Le choix 1 et SIMULATEUR ouvrent directement le diagnostic natif français, sans IA. À la fin, le menu principal revient et le choix 2 ouvre Créer. Boussole reste accessible par le sous-menu technique Simulateur.
- Tests : 29 tests ciblés réussis ; diagnostic SN complet et retour Créer vérifiés dans l’aperçu à 516×529, aucun message envoyé ni donnée métier enregistrée.
- **Parité native non réalisée** : EN/PT/ES/AR et les opérations métier utilisent encore des liens vers le site. Ajouter des entrées ne permet pas de remplir, déposer, signer ou payer dans WhatsApp.
- Suite nécessaire : session authentifiée liée au compte et à l’entreprise, brouillons versionnés partagés, formulaires déterministes avec confirmation, pièces contrôlées, autorisations/abonnements du moteur existant, signatures et paiements via les prestataires autorisés ; recette réelle par sous-module. Aucun numéro WhatsApp ne peut remplacer le second facteur ou les contrôles serveur.
- Aucune publication ni configuration Meta modifiée pour ce lot.

## Correspondance des parcours historiques (numéros avant regroupement)
| Web existant | WhatsApp prévu | État de ce lot |
|---|---|---|
| Simulateur | Menu 1 → diagnostic | Parcours historique natif FR, relais Web pour EN/PT/ES/AR |
| Formalisation / entreprise créée / OSC / e-Entreprenant | Menu 2 | Relais vers le Web ; OSC/e-Entreprenant réservés CI |
| Contrats, changements, registre, autorisations, veille | Menu 3 | Relais Web sécurisé, pas de validation par le chat |
| Factures, devis, trésorerie, livre privé, voyages | Menu 4 | Relais Web sécurisé |
| Comptabilité, régime fiscal, échéances, états, FNE | Menu 5 | Relais Web, verrouillages nationaux inchangés |
| Financement, opportunités, trajectoire | Menu 6 | Relais Web sécurisé |
| Partenaires, experts, connexions | Menu 7 | Relais vers pages existantes |
| Dossiers, documents, signatures, paiements | Menu 8 + commandes | Relais Web ; aucun paiement déclaré payé par le chat |
| Entreprises, compte, sécurité, données, parrainage | Menu 9 | Relais Web, entreprise sélectionnée dans le compte connecté |
| Tutoriels, aide, Djeli facultatif | Menu 10 | Djeli uniquement après DJELI ; reprise humaine existante |
| Guichet, relecture, back-office, Voice Studio, administration | Espace Web réservé aux habilités | Pas de commande privilégiée WhatsApp ; conserver contrôle des rôles |
| Pages publiques, annuaire, vérification et liens de partage | Interfaces Web existantes | Pas de génération de lien confidentiel depuis un simple numéro |

## Routes — matrice structurelle exhaustive
| Route source | Équivalent WhatsApp | Réception |
|---|---|---|
| `src/routes/annuaire.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/api/public/cinetpay-return.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/cinetpay-webhook.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/etribcom/webhook.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/activity-emails.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/api-webhooks.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/fiscal-calendar.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/legal-watch.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/proof-scan.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/reminders.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/security-check.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/jobs/staff-alerts.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/joonapay-webhook.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/v1/$.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/api/public/whatsapp/webhook.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/assistant-ia.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/boussole.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/cgu.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/cgv.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/confidentialite.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/confier.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/data-deletion.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/developpeurs.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/djeli.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/entreprenant.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/entreprise.$id.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/guichet-numerique.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/index.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/lot.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/lovable/email/auth/preview.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/lovable/email/auth/webhook.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/lovable/email/transactional/preview.ts` | Service technique existant, pas de menu utilisateur | Réutiliser, vérifier signature/authentification selon le service |
| `src/routes/mentions-legales.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/olivier-begro.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/osc.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/partage.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/partenaires.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/passeport.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/pays.$code.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/pays.index.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/remise.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/reprise.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/reset-password.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/signer.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/simulateur.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/sitemap[.]xml.ts` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/suivi.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/tutoriels.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |
| `src/routes/verifier.$token.tsx` | Lien individuel existant uniquement | Ne jamais fabriquer ni exposer le jeton depuis le chat |
| `src/routes/whatsapp.tsx` | Relais Web existant ou espace réservé | Essai réel WhatsApp → Web en attente |

## Fonctions serveur exportées
| Fichier | Fonction | Canal |
|---|---|---|
| `src/one/account.functions.ts` | `deleteMyAccount` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/api.functions.ts` | `sankofaApi` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/assistant.functions.ts` | `askAssistant` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/assistant.functions.ts` | `djeliSpeak` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/assistant.functions.ts` | `translateDjeliUi` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/authOtp.functions.ts` | `authSecurityStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/authOtp.functions.ts` | `startWhatsAppChallenge` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/authOtp.functions.ts` | `verifyWhatsAppChallenge` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/authOtp.functions.ts` | `authChannelAdmin` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/authOtp.functions.ts` | `saveAuthChannelSettings` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/batchInvite.functions.ts` | `getBatchInvite` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/cinetpaySandbox.functions.ts` | `cinetpaySandboxFiveTests` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/connectors.functions.ts` | `partnerStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/dataDeletion.functions.ts` | `requestDataDeletion` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/dataDeletionAdmin.functions.ts` | `listDeletionRequests` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/dataDeletionAdmin.functions.ts` | `actOnDeletionRequest` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/deskHandover.functions.ts` | `getDeskHandover` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/directory.functions.ts` | `listDirectory` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/directory.functions.ts` | `getPublicBusiness` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/eEntreprenantGuide.functions.ts` | `askEEntreprenantGuide` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/emailLogin.functions.ts` | `emailLoginStart` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/emailLogin.functions.ts` | `emailLoginVerify` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/exchange.functions.ts` | `getRates` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/funnelPublic.functions.ts` | `recordPublicFunnelEvent` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/geo.functions.ts` | `getVisitorCountry` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/identity.functions.ts` | `readIdentityDocument` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/nativeVoice.functions.ts` | `nativeVoiceCatalog` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/nativeVoice.functions.ts` | `nativeVoiceClip` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/nativeVoice.functions.ts` | `nativeTranscribe` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/newsletter.functions.ts` | `subscribeNewsletter` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/osc.functions.ts` | `generateOscPack` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/partnerHandover.functions.ts` | `getPartnerHandover` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyRegisterOptions` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyRegisterVerify` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyRevoke` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyLoginOptions` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyLoginVerify` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passkey.functions.ts` | `passkeyClaimSession` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passport.functions.ts` | `getBusinessPassport` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/passport.functions.ts` | `downloadBusinessPassport` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/payments.functions.ts` | `startPayment` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/payments.functions.ts` | `startBookingPayment` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/payments.functions.ts` | `startChangePayment` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/payments.functions.ts` | `startEfPayment` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/privacy.functions.ts` | `myDataSummary` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/privacy.functions.ts` | `setConsent` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/privacy.functions.ts` | `exportMyData` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/receipt.functions.ts` | `readReceipt` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/recovery.functions.ts` | `getRecoveryPref` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/recovery.functions.ts` | `setRecoveryPref` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/referrals.functions.ts` | `myReferral` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/referrals.functions.ts` | `claimReferral` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/sharing.functions.ts` | `getSharedDocument` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/sharing.functions.ts` | `downloadSharedDocument` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/signing.functions.ts` | `getSigningSession` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/signing.functions.ts` | `downloadSigningDocument` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/signing.functions.ts` | `submitSeriesSignature` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/simulatorTrad.functions.ts` | `translateSimulatorTrad` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/submissionInvite.functions.ts` | `getSubmissionInvite` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/submissionInvite.functions.ts` | `refuseSubmissionInvite` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/supervision.functions.ts` | `integrationStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/tracking.functions.ts` | `getTrackingLink` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/tracking.functions.ts` | `getTrackingStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/translate.functions.ts` | `translateCountryContent` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/utilityBill.functions.ts` | `readUtilityBill` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/verification.functions.ts` | `getDocumentVerification` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/verification.functions.ts` | `checkDocumentFile` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/verification.functions.ts` | `getVerificationLink` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/waLogin.functions.ts` | `waLoginAvailability` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/waLogin.functions.ts` | `waLoginStart` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/waLogin.functions.ts` | `waLoginVerify` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/waLogin.functions.ts` | `waLoginComplete` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappChannelStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappAdminDiagnostics` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappAdminTestSend` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappLinkStatus` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappCreateLinkCode` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsapp.functions.ts` | `whatsappUnlink` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappAlerts.functions.ts` | `getWaAlertSettings` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappAlerts.functions.ts` | `setWaAlertPref` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `listConversations` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `getConversation` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `actOnConversation` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `sendAdvisorMessage` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `openConversationMedia` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/whatsappCenter.functions.ts` | `sendAdvisorFile` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/email/activityEmails.functions.ts` | `getEmailSettings` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/email/activityEmails.functions.ts` | `setEmailPref` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |
| `src/one/v53/v53.functions.ts` | `getUxPreferences` | Web existant ; aucune invocation privilégiée par numéro WhatsApp |

## Modules serveur
- `src/one/accountDeletion.server.ts`
- `src/one/activityBook.server.ts`
- `src/one/adminGrants.server.ts`
- `src/one/agencyDesk.server.ts`
- `src/one/aiBudget.server.ts`
- `src/one/aiEntitlements.server.ts`
- `src/one/apiClients.server.ts`
- `src/one/apiSubmissions.server.ts`
- `src/one/arabicFont.server.ts`
- `src/one/authOtp.server.ts`
- `src/one/authorityRegistry.server.ts`
- `src/one/automation.server.ts`
- `src/one/beninStatutes.server.ts`
- `src/one/campaigns.server.ts`
- `src/one/cepici.server.ts`
- `src/one/cepiciFormat.server.ts`
- `src/one/cepiciForms.data.server.ts`
- `src/one/cepiciForms.server.ts`
- `src/one/checkout.server.ts`
- `src/one/cinetpay.server.ts`
- `src/one/cinetpayV1.server.ts`
- `src/one/contractClauses.server.ts`
- `src/one/contractLibrary.server.ts`
- `src/one/contractTemplates.server.ts`
- `src/one/corporateChange.server.ts`
- `src/one/desk/adminDesk.server.ts`
- `src/one/desk/aid.server.ts`
- `src/one/desk/institution.server.ts`
- `src/one/desk/reminders.server.ts`
- `src/one/desk/sharing.server.ts`
- `src/one/djeli.server.ts`
- `src/one/docCorrections.server.ts`
- `src/one/documents.server.ts`
- `src/one/docxPdf.server.ts`
- `src/one/dossierDocuments.server.ts`
- `src/one/draftDocx.server.ts`
- `src/one/efExport.server.ts`
- `src/one/email/activityEmails.server.ts`
- `src/one/engine.server.ts`
- `src/one/engineAdmin.server.ts`
- `src/one/engineAdminDocs.server.ts`
- `src/one/engineBase.server.ts`
- `src/one/engineBusiness.server.ts`
- `src/one/engineContext.server.ts`
- `src/one/enginePartner.server.ts`
- `src/one/engineRecords.server.ts`
- `src/one/engineReview.server.ts`
- `src/one/etribcom.server.ts`
- `src/one/financialStatements.server.ts`
- `src/one/fiscal.server.ts`
- `src/one/fne.server.ts`
- `src/one/followup.server.ts`
- `src/one/fundingPack.server.ts`
- `src/one/globalPack.server.ts`
- `src/one/handFont.server.ts`
- `src/one/joonapay.server.ts`
- `src/one/legalWatch.server.ts`
- `src/one/libraryPack.server.ts`
- `src/one/libraryTemplates.server.ts`
- `src/one/lifeStage.server.ts`
- `src/one/loginAlert.server.ts`
- `src/one/nationalLaw.server.ts`
- `src/one/nativeVoice.server.ts`
- `src/one/nativeVoiceAccess.server.ts`
- `src/one/notify.server.ts`
- `src/one/openApi.server.ts`
- `src/one/opsQueue.server.ts`
- `src/one/oscFormalization.server.ts`
- `src/one/oscTemplates.server.ts`
- `src/one/outbound.server.ts`
- `src/one/partnerContract.server.ts`
- `src/one/partnerCoverage.server.ts`
- `src/one/passkey.server.ts`
- `src/one/passportPdf.server.ts`
- `src/one/pdfRtl.server.ts`
- `src/one/procedureSteps.server.ts`
- `src/one/profileLookup.server.ts`
- `src/one/proofScan.server.ts`
- `src/one/regionalDeposit.server.ts`
- `src/one/regulatoryRules.server.ts`
- `src/one/reminders.server.ts`
- `src/one/reviewQueue.server.ts`
- `src/one/sarlStatutes.server.ts`
- `src/one/seatPlan.server.ts`
- `src/one/securityCheck.server.ts`
- `src/one/signatureGate.server.ts`
- `src/one/sms.server.ts`
- `src/one/staffAlerts.server.ts`
- `src/one/stateDesk.server.ts`
- `src/one/subscription.server.ts`
- `src/one/switches.server.ts`
- `src/one/trackingToken.server.ts`
- `src/one/v52/egufe.server.ts`
- `src/one/v52/portableDossier.server.ts`
- `src/one/verification.server.ts`
- `src/one/voiceCorpus.server.ts`
- `src/one/voiceEngines.server.ts`
- `src/one/whatsapp.server.ts`
- `src/one/whatsappAntivirus.server.ts`
- `src/one/whatsappDjeli.server.ts`
- `src/one/whatsappInbox.server.ts`
- `src/one/whatsappMessages.server.ts`
- `src/one/whatsappReplies.server.ts`
- `src/one/whatsappTransport.server.ts`
- `src/one/whatsappVoice.server.ts`
- `src/one/youthCard.server.ts`

## Écrans inventoriés
- `src/one/ActTemplatesReview.tsx`
- `src/one/ActivityBookPanel.tsx`
- `src/one/AdminAgencyDesks.tsx`
- `src/one/AdminAuthorityCircuits.tsx`
- `src/one/AdminAutomation.tsx`
- `src/one/AdminCampaigns.tsx`
- `src/one/AdminChanges.tsx`
- `src/one/AdminCorrespondents.tsx`
- `src/one/AdminCountryAdmins.tsx`
- `src/one/AdminDashboard.tsx`
- `src/one/AdminDataDeletion.tsx`
- `src/one/AdminDocCorrections.tsx`
- `src/one/AdminETribCom.tsx`
- `src/one/AdminFormalizationDocs.tsx`
- `src/one/AdminFunnel.tsx`
- `src/one/AdminIntegrations.tsx`
- `src/one/AdminLegalWatch.tsx`
- `src/one/AdminMatrix.tsx`
- `src/one/AdminNativeVoices.tsx`
- `src/one/AdminOps.tsx`
- `src/one/AdminPartnerCommissions.tsx`
- `src/one/AdminPartners.tsx`
- `src/one/AdminReviewers.tsx`
- `src/one/AdminStateDesks.tsx`
- `src/one/AdminSubscriptions.tsx`
- `src/one/AdminSupervision.tsx`
- `src/one/AdminSwitches.tsx`
- `src/one/AdminView.tsx`
- `src/one/AdminVoiceCorpus.tsx`
- `src/one/AdminWaCenter.tsx`
- `src/one/AdminWhatsApp.tsx`
- `src/one/AdvisorAccess.tsx`
- `src/one/AgencyDesk.tsx`
- `src/one/AuthorityRoutes.tsx`
- `src/one/Autopilot.tsx`
- `src/one/BackButton.tsx`
- `src/one/CepiciOfficialList.tsx`
- `src/one/CinetpaySandboxPanel.tsx`
- `src/one/Coach365.tsx`
- `src/one/ConnectedApps.tsx`
- `src/one/ContractLibraryPanel.tsx`
- `src/one/ContractReviewPanel.tsx`
- `src/one/CookieConsent.tsx`
- `src/one/CorporateChanges.tsx`
- `src/one/CountrySearchSelect.tsx`
- `src/one/CountrySelect.tsx`
- `src/one/DataSaverToggle.tsx`
- `src/one/Djeli.tsx`
- `src/one/DocumentTrace.tsx`
- `src/one/DocumentsView.tsx`
- `src/one/EEntreprenantGuide.tsx`
- `src/one/ETribComRequest.tsx`
- `src/one/EfCaseSources.tsx`
- `src/one/EfStatementsView.tsx`
- `src/one/EntreprenantOrientation.tsx`
- `src/one/EntreprenantSources.tsx`
- `src/one/ExpertAppointments.tsx`
- `src/one/FinancialStatementsPanel.tsx`
- `src/one/FirstBusiness.tsx`
- `src/one/FlagImage.tsx`
- `src/one/FneInvoice.tsx`
- `src/one/FormalizationJourney.tsx`
- `src/one/FundingPackPanel.tsx`
- `src/one/GuidedFields.tsx`
- `src/one/GuidedTour.tsx`
- `src/one/HomeGuidance.tsx`
- `src/one/IdentityScan.tsx`
- `src/one/Insights.tsx`
- `src/one/InstallAppCard.tsx`
- `src/one/LedgerView.tsx`
- `src/one/LegalPage.tsx`
- `src/one/LegalWatchPanel.tsx`
- `src/one/Marketplace.tsx`
- `src/one/MyData.tsx`
- `src/one/NationalRequirements.tsx`
- `src/one/NotFoundPage.tsx`
- `src/one/OfflineBar.tsx`
- `src/one/OfflineCenter.tsx`
- `src/one/OneApp.tsx`
- `src/one/Pager.tsx`
- `src/one/PartnerApi.tsx`
- `src/one/PartnerBatches.tsx`
- `src/one/PartnerClientele.tsx`
- `src/one/PartnerContractCard.tsx`
- `src/one/PartnerLinks.tsx`
- `src/one/PartnerView.tsx`
- `src/one/Passkey.tsx`
- `src/one/PassportShare.tsx`
- `src/one/PasswordInput.tsx`
- `src/one/PostCreationSteps.tsx`
- `src/one/PublicProfileCard.tsx`
- `src/one/RecordDialog.tsx`
- `src/one/RecordsView.tsx`
- `src/one/RecoveryPrefCard.tsx`
- `src/one/ReferralCard.tsx`
- `src/one/RegionalQuoteCard.tsx`
- `src/one/RegistrationClaim.tsx`
- `src/one/ReviewerSpace.tsx`
- `src/one/RulesPanel.tsx`
- `src/one/SeriesSignature.tsx`
- `src/one/SettingsView.tsx`
- `src/one/SignatureDialog.tsx`
- `src/one/SimTradLang.tsx`
- `src/one/SimpleAccounting.tsx`
- `src/one/SiteFooter.tsx`
- `src/one/SlideRow.tsx`
- `src/one/StaffFormalization.tsx`
- `src/one/StaffRegionalDeposit.tsx`
- `src/one/StateDesk.tsx`
- `src/one/StateDeskTransmit.tsx`
- `src/one/StructureGuide.tsx`
- `src/one/Subscriptions.tsx`
- `src/one/TaxPortalLinks.tsx`
- `src/one/Trajectoire.tsx`
- `src/one/TravelRequests.tsx`
- `src/one/TutorialCountries.tsx`
- `src/one/VaultShares.tsx`
- `src/one/WaLogin.tsx`
- `src/one/Welcome.tsx`
- `src/one/WhatsAppAlertsCard.tsx`
- `src/one/WhatsAppLinkCard.tsx`
- `src/one/WhatsAppSecurity.tsx`
- `src/one/YouthCard.tsx`
- `src/one/desk/DeskAid.tsx`
- `src/one/desk/DeskCensusDetail.tsx`
- `src/one/desk/DeskCensusForm.tsx`
- `src/one/desk/DeskCensusList.tsx`
- `src/one/desk/DeskDashboard.tsx`
- `src/one/desk/DeskImport.tsx`
- `src/one/desk/DeskOfflineDrafts.tsx`
- `src/one/desk/DeskOrganization.tsx`
- `src/one/desk/DeskSharing.tsx`
- `src/one/desk/DeskTariffs.tsx`
- `src/one/desk/DeskVaultGate.tsx`
- `src/one/email/EmailAlertsCard.tsx`
- `src/one/loadError.tsx`
- `src/one/v5/AssociatesEditor.tsx`
- `src/one/v5/DossierCards.tsx`
- `src/one/v5/DossierExpress.tsx`
- `src/one/v5/DossierTrack.tsx`
- `src/one/v5/EntreprenantFollowup.tsx`
- `src/one/v5/HomeSections.tsx`
- `src/one/v5/PublicShell.tsx`
- `src/one/v5/SeatLease.tsx`
- `src/one/v5/Shell.tsx`
- `src/one/v5/V31.tsx`
- `src/one/v52/PrecheckPanel.tsx`
- `src/one/v52/TaxProfileCard.tsx`
- `src/one/v53/experience/AdaptHint.tsx`
- `src/one/v53/experience/GererDemo.tsx`

## Tables publiques (lecture réelle information_schema)
- `account_deletions`
- `acquisition_campaign_events`
- `acquisition_campaigns`
- `act_template_validations`
- `activity_book_entries`
- `admin_export_log`
- `admin_scope_events`
- `admin_scopes`
- `ai_entitlement_ledger`
- `ai_interactions`
- `ai_usage`
- `api_access_requests`
- `api_clients`
- `api_grants`
- `api_request_log`
- `api_submission_events`
- `api_submissions`
- `api_webhook_deliveries`
- `api_webhooks`
- `audit`
- `auth_challenges`
- `auth_channel_settings`
- `auth_factors`
- `auth_security_events`
- `authority_circuit_events`
- `authority_circuits`
- `automation_state`
- `autopilot_events`
- `business_passport_events`
- `business_passports`
- `business_products`
- `businesses`
- `campaign_attributions`
- `client_followups`
- `consent_events`
- `corporate_change_requests`
- `corporate_events`
- `data_deletion_events`
- `data_deletion_requests`
- `desk_agent_events`
- `desk_agents`
- `desk_aid_decisions`
- `desk_census`
- `desk_charges`
- `desk_dossier_events`
- `desk_dossiers`
- `desk_imports`
- `desk_sharing_agreements`
- `desk_sharing_consents`
- `desk_sharing_exports`
- `desk_tariffs`
- `desk_units`
- `document_correction_decisions`
- `document_corrections`
- `document_generation_jobs`
- `document_lineage`
- `document_prechecks`
- `document_reviews`
- `document_shares`
- `documents`
- `email_login_challenges`
- `email_notification_log`
- `email_notification_prefs`
- `etrib_events`
- `etrib_transmissions`
- `expert_appointments`
- `feature_switch_events`
- `feature_switches`
- `financial_statement_cases`
- `financial_statement_certifications`
- `financial_statement_sources`
- `financial_statement_versions`
- `fne_credentials`
- `fne_submissions`
- `formalization_procedure_events`
- `funnel_events`
- `funnel_rate_buckets`
- `invoice_counters`
- `journal`
- `legal_watch_countries`
- `legal_watch_items`
- `legal_watch_state`
- `login_devices`
- `memberships`
- `message_usage`
- `native_voice_candidates`
- `native_voice_corpus_clips`
- `native_voice_corpus_reviews`
- `native_voice_events`
- `native_voice_phrases`
- `native_voice_recordings`
- `native_voice_speakers`
- `native_voice_validations`
- `newsletter_subscribers`
- `notifications`
- `ops_assignments`
- `partner_applications`
- `partner_batch_items`
- `partner_batches`
- `partner_commission_settings`
- `partner_commissions`
- `partner_contracts`
- `partner_handovers`
- `partner_services`
- `passkey_challenges`
- `passkey_credentials`
- `payments`
- `pending_admin_grants`
- `precheck_runs`
- `profiles`
- `record_documents`
- `records`
- `recovery_preferences`
- `referrals`
- `regional_correspondents`
- `regional_deposit_events`
- `regional_deposit_quotes`
- `regional_missions`
- `regulatory_rule_events`
- `regulatory_rule_versions`
- `regulatory_rules`
- `reviewer_designations`
- `rule_applications`
- `security_reports`
- `service_orders`
- `signature_requests`
- `signature_review_exceptions`
- `signature_signers`
- `sms_codes`
- `sms_second_factors`
- `sms_verified_sessions`
- `staff_alert_cursor`
- `state_agents`
- `state_filing_events`
- `state_filings`
- `subscription_events`
- `sync_operations`
- `tax_profile_events`
- `tax_profiles`
- `translation_cache`
- `travel_requests`
- `user_consents`
- `user_roles`
- `voice_engines`
- `wa_identities`
- `wa_login_challenges`
- `whatsapp_alert_outbox`
- `whatsapp_alert_prefs`
- `whatsapp_contacts`
- `whatsapp_events`
- `whatsapp_link_codes`
- `whatsapp_messages`
- `whatsapp_reply_outbox`
- `whatsapp_voice_messages`
- `whatsapp_webhook_events`
- `youth_card_events`
- `youth_card_links`

## Limitations et validations restantes
- Vérification finale : 281 fichiers de tests, 2 167 tests réussis ; compilation de l’aperçu sans erreur. Captures publiques et connectées inspectées ; aucune donnée métier modifiée pendant l’essai navigateur.
- Essais navigateur : connexion au Sénégal en anglais et simulateur au Sénégal en portugais ; lien authentifié ouvre Gérer sur le compte existant sans écriture. Le pays/langue de l’espace privé suit l’entreprise sélectionnée (LEGALIS AFRICA en CI), non le pays du lien ; la sélection multi-entreprises dans le chat n’est pas construite.
- Tests automatiques : navigation des dix rubriques, persistance contact sur base simulée, refus d’accès privé par numéro seul, DJELI explicite, STOP IA/AI, transcription désactivée par défaut, liens HTTPS et redirections fermées. Aucun essai réel Meta effectué.
- Menus envoyés en texte dans ce lot : listes/boutons interactifs sortants et WhatsApp Flows natifs non raccordés. Vérifier droits/configuration, publication/version des Flows et échanges chiffrés avant activation. Aucun Flow déclaré prêt.
- Reprise conversationnelle et choix pays/langue stockés dans whatsapp_contacts.answers ; ce n’est pas une copie des brouillons métier. Pas de synchronisation temps réel bidirectionnelle des formulaires entre WhatsApp et Web.
- Les accès sensibles restent sur le Web authentifié avec ses facteurs et autorisations ; le numéro lié seul ne devient jamais une session métier.
- Français natif du simulateur existant ; autres langues via le simulateur Web. Pas de voix africaine sans consentement et validation.
- Certains outils Web (OCR, veille, revue de contrat) restent intrinsèquement IA : leur relais ne signifie pas indépendance aux crédits IA. Le moteur de navigation n’appelle pas ces outils.
- Paiements CinetPay, relais et états confirmés inchangés ; aucun encaissement réel de test. Templates de notification à approuver par Meta avant usage.
- Accusés de livraison : inbox durable existante conservée ; rapprochement complet des callbacks, timestamps et erreurs avec tous les envois reste à compléter et recetter. Ne pas assimiler accepté à livré.
- Reprise des erreurs dépend du trafic suivant et de la supervision existante : une période sans trafic peut retarder les reprises.
- Aucune fonctionnalité native nouvelle déclarée opérationnelle sans un vrai téléphone, la réception signée stockée et la réponse reçue ; attend publication autorisée et essai réel.
- Statistiques conversion/abandon/coût par module et transfert de dossier complet restent à réaliser.
