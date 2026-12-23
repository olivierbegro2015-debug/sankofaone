// Browser-safe privacy rules shared by the policy page (/confidentialite) and « Mes données »:
// policy version, consent purposes, data register and export redaction.

export const PRIVACY_VERSION = '2026-12-23';
export const PRIVACY_UPDATED = '21 décembre 2026';

export type ConsentPurpose = 'marketing_email' | 'whatsapp_updates' | 'product_research' | 'personalization';
/** Optional uses only; everything needed to run the service is covered by the contract, not by consent. */
export const CONSENTS: { id: ConsentPurpose; title: string; detail: string }[] = [
  { id: 'marketing_email', title: 'Actualités par e-mail', detail: 'Lettre d’information et nouveautés de SANKOFA ONE.' },
  { id: 'whatsapp_updates', title: 'Messages WhatsApp', detail: 'Suivi de dossier et réponses sur ton numéro WhatsApp relié. Tu peux aussi écrire STOP sur WhatsApp.' },
  { id: 'product_research', title: 'Améliorer SANKOFA ONE', detail: 'L’équipe peut te contacter pour un avis ou un court entretien.' },
  { id: 'personalization', title: 'Suggestions adaptées à mon parcours', detail: 'SANKOFA ONE met en premier l’espace qui correspond à ton besoin déclaré et te propose de reprendre un brouillon en pause. Seuls ton besoin, ton pays et l’étape de ton dossier sont utilisés, jamais tes pièces ni tes finances. Sans ce choix, l’affichage reste standard.' },
];
export const isConsentPurpose = (v: string): v is ConsentPurpose => CONSENTS.some(c => c.id === v);

/** Who receives a register line. Only parties the service really sends data to (see PROCESSORS). */
export const REGISTER_RECIPIENTS = {
  TEAM: 'Équipe Legalis Africa',
  HOST: 'Hébergeur (Lovable Cloud et Cloudflare)',
  AI: 'Fournisseur d’IA (Lovable AI Gateway)',
  META: 'Meta (WhatsApp Business)',
  PAY: 'Prestataire de paiement (JoonaPay, CinetPay)',
  GREFFE: 'Greffe du Tribunal de commerce d’Abidjan',
  PARTNER_APP: 'Application partenaire que tu as autorisée',
  PARTNER_PRO: 'Le professionnel partenaire signataire',
  AGENCY: 'Agence du guichet (totaux ; fiches seulement avec ton accord)',
  DEVICE: 'Personne : reste sur l’appareil',
} as const;
export type RegisterRecipient = keyof typeof REGISTER_RECIPIENTS;
/** Where a register line is kept or sent. The database is hosted in the European Union (Ireland). */
export const REGISTER_TERRITORIES = {
  EU: 'Union européenne (Irlande)',
  EU_PROVIDER: 'Union européenne (Irlande) ; prestataire pouvant être hors d’Afrique',
  PROVIDER: 'Prestataire pouvant être hors d’Afrique',
  EU_DEST: 'Union européenne (Irlande) ; pays du destinataire',
  EU_CI: 'Union européenne (Irlande) ; destinataire en Côte d’Ivoire',
  DEVICE: 'Ton appareil seulement',
} as const;
export type RegisterTerritory = keyof typeof REGISTER_TERRITORIES;
export const registerRecipients = (r: { recipients: RegisterRecipient[] }) => r.recipients.map(x => REGISTER_RECIPIENTS[x]).join(' ; ');


/** What is kept, why, on which basis and for how long. Shown on the policy page and in « Mes données ». */
export const DATA_REGISTER: { data: string; purpose: string; basis: string; retention: string; recipients: RegisterRecipient[]; territory: RegisterTerritory }[] = [
  { data: 'Compte : nom, e-mail, téléphone', purpose: 'Te connecter et te joindre', basis: 'Contrat', retention: 'Tant que le compte existe', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Pièce d’identité et informations des associés', purpose: 'Préparer les statuts et les dossiers de création', basis: 'Contrat et obligations légales', retention: 'Durée du dossier, puis archivage légal', recipients: ['TEAM', 'HOST', 'AI'], territory: 'EU_PROVIDER' },
  { data: 'Dossiers, documents et signatures', purpose: 'Créer, gérer et prouver les actes de ton entreprise', basis: 'Contrat et obligations légales', retention: '10 ans pour les pièces comptables (OHADA, AUDCIF art. 24) ; documents signés conservés intacts', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Carte Jeunes (Côte d’Ivoire) : photo de la carte, 4 derniers caractères du numéro, résultat de la vérification ; le numéro lu sur la photo est comparé puis n’est pas gardé', purpose: 'Vérifier ta carte et appliquer la remise Carte Jeunes', basis: 'Ton consentement, donné à l’envoi de la carte', retention: 'Tant que la carte est rattachée à ton compte ; effacée par l’équipe sur ta demande', recipients: ['TEAM', 'HOST', 'AI'], territory: 'EU_PROVIDER' },
  { data: 'Paiements', purpose: 'Facturer les services SANKOFA ONE', basis: 'Contrat et obligations comptables', retention: '10 ans (OHADA, AUDCIF art. 24)', recipients: ['TEAM', 'HOST', 'PAY'], territory: 'EU_PROVIDER' },
  { data: 'Numéro WhatsApp de sécurité', purpose: 'Envoyer le code de connexion', basis: 'Sécurité du compte', retention: 'Tant que le code est activé ; codes envoyés effacés après 30 jours', recipients: ['HOST', 'META'], territory: 'EU_PROVIDER' },
  { data: 'Clés de connexion par empreinte ou visage (clé publique, nom de l’appareil, dates d’ajout et d’utilisation ; jamais l’empreinte ni le visage, qui restent dans ton téléphone)', purpose: 'Te connecter sans mot de passe', basis: 'Sécurité du compte', retention: 'Tant que l’appareil n’est pas retiré ; défis de connexion effacés après 30 jours', recipients: ['HOST'], territory: 'EU' },
  { data: 'Journal de sécurité (sans code ni numéro complet)', purpose: 'Détecter les fraudes et prouver les accès', basis: 'Intérêt légitime : sécurité', retention: '12 mois', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Questions posées à l’assistant IA', purpose: 'Répondre à ta question', basis: 'Contrat', retention: 'Non enregistrées dans ton espace ; transmises au fournisseur d’IA le temps de produire la réponse', recipients: ['AI'], territory: 'PROVIDER' },
  { data: 'Consentements', purpose: 'Prouver tes choix', basis: 'Obligation légale', retention: 'Tant que le compte existe', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Convention de partenariat des professionnels partenaires (versions, signataires, dates, empreintes)', purpose: 'Fixer et prouver les engagements entre le partenaire et Legalis Africa', basis: 'Contrat', retention: 'Chaque version signée est conservée intacte pendant toute la relation, puis archivée comme preuve du contrat', recipients: ['TEAM', 'HOST', 'PARTNER_PRO'], territory: 'EU_DEST' },
  { data: 'Accès donnés aux applications partenaires', purpose: 'Partager l’état de tes démarches avec l’application que tu as autorisée', basis: 'Consentement, retirable à tout moment', retention: 'Tant que l’accès est actif ; trace du retrait conservée avec le dossier ; journal des appels et alertes effacé après 90 jours', recipients: ['HOST', 'PARTNER_APP'], territory: 'EU_DEST' },
  { data: 'Prospects et dossiers envoyés par une application partenaire', purpose: 'Te proposer de continuer avec SANKOFA ONE : rien n’entre dans ton compte sans ton accord', basis: 'Ton consentement, recueilli par l’application puis confirmé par toi dans SANKOFA ONE', retention: 'Effacés dès ton acceptation (copiés dans ton compte), ton refus, le retrait par l’application ou au bout de 30 jours sans réponse ; seul un journal sans données personnelles est conservé', recipients: ['TEAM', 'HOST', 'PARTNER_APP'], territory: 'EU_DEST' },
  { data: 'Alertes WhatsApp : module, type d’alerte, statut d’envoi et de remise', purpose: 'Te prévenir sur WhatsApp de ce qui change dans les modules que tu utilises', basis: 'Ton consentement aux messages WhatsApp, retirable à tout moment (STOP, réglages)', retention: '90 jours', recipients: ['HOST', 'META'], territory: 'EU_PROVIDER' },
  { data: 'Demandes de modification transmises au greffe (e-TribCom, Côte d’Ivoire)', purpose: 'Transmettre ta modification au Tribunal de commerce d’Abidjan sur ton mandat et en suivre la réponse', basis: 'Contrat et ton mandat explicite', retention: 'Durée du dossier, puis archivage légal avec le registre de l’entreprise', recipients: ['TEAM', 'HOST', 'GREFFE'], territory: 'EU_CI' },
  { data: 'E-mails d’activité : choix (dossier reçu, rappel de rendez-vous) et journal des envois', purpose: 'Confirmer la réception d’un dossier et rappeler un rendez-vous confirmé, une seule fois chacun', basis: 'Contrat ; chaque e-mail peut être coupé dans Paramètres', retention: 'Choix : jusqu’à modification ou suppression du compte ; journal des envois : 12 mois', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Profil fiscal : identifiant fiscal, régime, centre des impôts, justificatif et historique', purpose: 'Distinguer les échéances indicatives des obligations vérifiées dans Gérer', basis: 'Contrat et obligations légales', retention: 'Durée du dossier, puis archivage légal avec l’entreprise', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Contrôles PreCheck et qualité déclarée (dirigeant, mandataire) des entreprises existantes', purpose: 'Expliquer les anomalies avant envoi, vérifier les pouvoirs et traiter les litiges sur un même numéro', basis: 'Contrat et intérêt légitime (prévention de la fraude)', retention: 'Durée du dossier, puis archivage légal avec l’entreprise', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Suggestions adaptées : ton choix et la règle appliquée (sans donnée personnelle)', purpose: 'Mettre en premier l’espace utile et proposer une reprise de brouillon', basis: 'Ton consentement, retirable à tout moment dans Mes données', retention: 'Choix : jusqu’à modification ou suppression du compte', recipients: ['HOST'], territory: 'EU' },
  { data: 'Mesures de parcours anonymes (étape vue, pays, canal, sans nom ni numéro)', purpose: 'Mesurer si les parcours sont compris et terminés', basis: 'Intérêt légitime (amélioration du service)', retention: 'Tant que le service fonctionne ; seuls des totaux sont consultés, les petits groupes sont masqués', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Trace technique des réponses de l’assistant (intention, versions du modèle et des règles, sources citées, durée — jamais le texte de tes messages)', purpose: 'Contrôler la qualité, la sécurité et le coût de l’assistant', basis: 'Intérêt légitime (sécurité et qualité du service)', retention: '180 jours', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Messages vocaux WhatsApp d’un numéro relié à ton compte : le son, le temps de le transcrire en texte ; puis la référence technique du message, l’empreinte du numéro et le résultat (compris, non compris, refusé)', purpose: 'Comprendre ta question orale et y faire répondre Djeli ; le texte compris t’est renvoyé avant la réponse pour que tu le vérifies', basis: 'Ta demande : tu envoies le vocal depuis un numéro que tu as relié à ton compte ; STOP arrête tout', retention: 'Son jamais enregistré, effacé dès la fin de la transcription ; référence et empreinte : 30 jours ; texte compris : 90 jours, avec la réponse envoyée', recipients: ['HOST', 'META', 'AI'], territory: 'EU_PROVIDER' },
  { data: 'Messages WhatsApp reçus et réponses envoyées (dont le texte compris d’un vocal)', purpose: 'Répondre une seule fois à chaque message, sans envoi en double, et suivre leur remise', basis: 'Contrat', retention: '90 jours', recipients: ['TEAM', 'HOST', 'META'], territory: 'EU_PROVIDER' },
  { data: 'Voix des locuteurs volontaires (enregistrements, transcriptions, variante, région, consentement daté et droits d’exploitation)', purpose: 'Faire entendre de vraies voix en langues nationales dans Djeli', basis: 'Consentement écrit ou oral du locuteur, retirable à tout moment', retention: 'Jusqu’au retrait du consentement : les enregistrements sont alors effacés, seule la trace du retrait est conservée', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Recensement au guichet numérique d’une agence partenaire (nom ou nom d’usage, téléphone s’il y en a un, lieu, activité, réponses du diagnostic, mandat papier, frais, suivi et journal)', purpose: 'Orienter l’entrepreneur, préparer sa formalisation et l’accompagner pendant 12 mois avec l’agence (GUDE-PME…)', basis: 'Information donnée par l’agent avant l’enregistrement, et mandat signé pour les démarches', retention: 'Durée du dossier et de l’accompagnement, puis archivage légal ; le journal du dossier ne peut pas être modifié', recipients: ['TEAM', 'HOST', 'AGENCY'], territory: 'EU_CI' },
  { data: 'Rappel PNRI : numéro de téléphone, accord séparé daté, conseiller attribué et dates de traitement', purpose: 'Permettre au conseiller de préciser les réponses inconnues et de traiter le rappel sous 24 heures', basis: 'Ton accord explicite au partage de ta fiche et un accord séparé pour être appelé à ce numéro', retention: 'Dans ta fiche de recensement ; le numéro et son accord sont effacés si tu retires cet accord en mettant à jour ta fiche, ou si ta fiche est supprimée. Les messages WhatsApp suivent leur durée propre de 90 jours.', recipients: ['TEAM', 'HOST', 'AGENCY'], territory: 'EU_CI' },
  { data: 'Auto-recensement PNRI : sexe et tranche d’âge facultatifs, accord séparé et daté ; aucune date de naissance', purpose: 'Compter les réponses par catégorie au guichet ivoirien, sans transmettre le sexe ni l’âge dans les fiches nominatives et sans changer l’orientation', basis: 'Consentement explicite facultatif, retirable en mettant à jour le recensement ; le refus ne change pas l’accompagnement', retention: 'Jusqu’au retrait de cet accord dans le recensement : les deux réponses et la date de l’accord sont alors effacées ; sur WhatsApp, les messages déjà échangés suivent leur durée de conservation propre de 90 jours', recipients: ['TEAM', 'HOST', 'AGENCY'], territory: 'EU_CI' },
  { data: 'Carnet hors connexion : montants, dates, nom ou contact du client, dernière copie des chiffres et opérations en attente, chiffrés avec ta phrase secrète locale ; sans photos', purpose: 'Continuer à saisir sans réseau, puis envoyer manuellement les opérations une seule fois', basis: 'Activation volontaire du coffre sur ton appareil', retention: 'Opérations sur cet appareil jusqu’à leur envoi confirmé ou leur retrait ; copie des chiffres 30 jours ; effacement possible du coffre entier', recipients: ['DEVICE'], territory: 'DEVICE' },
  { data: 'Recensement gardé hors connexion sur le téléphone de l’agent du guichet (mêmes informations que le recensement, chiffrées avec la phrase secrète de l’agent)', purpose: 'Recenser un entrepreneur quand il n’y a pas de réseau, puis l’enregistrer une seule fois au retour du réseau', basis: 'Information donnée par l’agent avant l’enregistrement', retention: 'Sur ce téléphone seulement, jusqu’à son envoi (effacé dès qu’il est enregistré) ou sa suppression par l’agent', recipients: ['DEVICE'], territory: 'DEVICE' },
  { data: 'Demandes de modification d’entreprise (adresse du siège ; pour un nouveau gérant : nom, date et lieu de naissance, nationalité, adresse, type et numéro de pièce d’identité ; pour une augmentation de capital : nom des personnes qui apportent, nombre de parts, biens apportés, lieu de dépôt des fonds, commissaire aux apports ; pour une vente de parts : noms du vendeur et de l’acheteur, parts et prix ; pour une demande sur mandat : nom du dirigeant et procuration), actes préparés et historique des changements', purpose: 'Préparer, déposer et suivre la modification au tribunal de commerce, puis tenir l’historique de l’entreprise', basis: 'Contrat et obligations légales', retention: 'Durée du dossier, puis archivage légal avec le registre de l’entreprise ; l’historique ne peut pas être modifié', recipients: ['TEAM', 'HOST'], territory: 'EU' },
  { data: 'Mesure d’audience du site (pages vues, site d’où tu viens, pays, navigateur, type d’appareil, durée, vitesse et erreurs des pages ; clics sur les boutons et liens), sans cookie, sans adresse IP conservée et sans savoir qui tu es', purpose: 'Savoir quelles pages sont utiles, comprises et rapides', basis: 'Intérêt légitime ; pour les clics, ton choix dans le bandeau cookies quand il s’affiche (« Paramètres des cookies » en bas de page)', retention: 'Détails 90 jours ; totaux par jour 1 an', recipients: ['HOST'], territory: 'EU_PROVIDER' },
  { data: 'Ton choix sur les cookies, gardé seulement sur ton appareil', purpose: 'Ne pas te redemander ton choix à chaque visite', basis: 'Obligation légale (prouver ton choix)', retention: '12 mois si tu acceptes, 6 mois si tu refuses', recipients: ['DEVICE'], territory: 'DEVICE' },
  { data: 'Compteurs d’utilisation des aides automatiques', purpose: 'Limiter l’usage quotidien de l’assistant et des lectures automatiques', basis: 'Intérêt légitime (sécurité et maîtrise des coûts)', retention: '90 jours', recipients: ['HOST'], territory: 'EU' },
];

/** Service providers that receive data to run the service. */
export const PROCESSORS: { name: string; role: string }[] = [
  { name: 'Lovable Cloud et Cloudflare', role: 'Hébergement de l’application et des données, et mesure d’audience du site (serveurs pouvant être hors d’Afrique)' },
  { name: 'Lovable AI Gateway', role: 'Réponses de l’assistant IA, transcription des messages vocaux WhatsApp et lecture des pièces que tu choisis de scanner' },
  { name: 'Meta (WhatsApp Business)', role: 'Messages et codes WhatsApp, et réception des messages vocaux que tu envoies, lorsque tu les actives' },
  { name: 'Twilio', role: 'Codes SMS, lorsque tu les actives' },
  { name: 'JoonaPay', role: 'Paiement des services' },
  { name: 'CinetPay', role: 'Paiement des services' },
  { name: 'Google Maps', role: 'Plan de localisation du siège, lorsque tu le demandes' },
];

const SECRET_KEY = /(^|_)(hash|token|secret|password|storage_path|code_hash|ip_hash|provider_payload)($|_)/i;
/** Removes secrets, hashes and internal storage paths from an export, recursively. */
export function redactExport<T>(value: T): T {
  if (Array.isArray(value)) return value.map(v => redactExport(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (!SECRET_KEY.test(k)) out[k] = redactExport(v);
    return out as T;
  }
  return value;
}
