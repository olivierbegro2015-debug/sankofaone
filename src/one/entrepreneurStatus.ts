// SANKOFA ONE × e-Entreprenant (cahier des charges v1.0, 11/11/2026) — module « entrepreneur_status ».
// Browser-safe, deterministic and versioned orientation towards the OHADA entreprenant status (AUDCG art. 30, 62–65).
// The result is indicative: it never declares an activity, never authorizes it and never invents a legal threshold.
import { COUNTRIES } from './countries';
import { FEATURES } from './featureFlags';

export const ENTREPRENANT_FORM = 'ENTREPRENANT';
/** Server-only `origin` of the formalization record created with an entreprenant business. */
export const ENTREPRENANT_ORIGIN = 'ENTREPRENANT_DECLARATION';
export const ENTREPRENANT_RULESET = 'ENT-OHADA-2026-11-11.2';
export const ENTREPRENANT_SUMMARY_VERSION = 'ENT-RECAP-1';

export type Solo = 'ALONE' | 'PARTNERS' | 'UNSURE';
export type YesNo = 'YES' | 'NO' | 'UNSURE';
export type Answers = { country: string; activity: string; solo: Solo; revenue: number | 'UNKNOWN'; regulated: YesNo };
export type Outcome = 'POTENTIAL' | 'REVIEW' | 'OTHER_PATH' | 'NOT_CONFIGURED';
export type Alternative = { form: string; label: string };
export type Qualification = { outcome: Outcome; title: string; reasons: string[]; reserves: string[]; alternatives: Alternative[]; ruleset: string; regulatedHint: string | null };

/** A legal reference shown to the client and the back-office. `TO_CONFIRM` = not verified on a primary source. */
export type LegalRef = { ref: string; summary: string; url: string; source: 'PRIMARY' | 'OFFICIAL_SITE' | 'SECONDARY'; status: 'VERIFIED' | 'TO_CONFIRM' };
/** National configuration of the pilot. Only listed countries can open an entreprenant dossier. */
export type NationalConfig = {
  country: string; authority: string; officialUrl: string; officialLabel: string; verifiedAt: string;
  /** Official fallback page when the authority's site is unreachable. */
  fallbackUrl: string; fallbackLabel: string;
  /** Name of the document the authority delivers after the declaration. */
  receiptName: string;
  legalBasis: LegalRef[];
  /** Points not confirmed on a primary source: always displayed, never hidden. */
  uncertainties: string[];
  /** National reserves added to the orientation result. */
  reserves: string[];
  /** The national text requires a personal phone number in the declarant's name. */
  requiresPersonalPhone: boolean;
  /** Above this declared revenue (lowest national ceiling) the dossier only goes to human review; nobody is excluded on it. */
  reviewAboveRevenue: number | null;
  /** No e-Entreprenant API is open to Sankofa One: never claim one (the platform itself is used by redirection only). */
  eEntreprenantConfirmed: false;
  /** Ceilings applied automatically stay null until LEGALIS AFRICA validates which text prevails. */
  revenueThresholds: null;
  legalValidation: 'PENDING' | 'VALIDATED';
  note: string;
};
const CI_DECREE = 'https://pme.gouv.ci/static/docs/textesjuridiques/pme/decret_statut_de_l_entreprenant.pdf';
export const NATIONAL_CONFIGS: Record<string, NationalConfig> = {
  CI: {
    country: 'CI',
    authority: 'Côte d’Ivoire PME (décret n° 2017-409 du 21 juin 2017, art. 3)',
    officialUrl: 'https://cipme.ci/',
    officialLabel: 'Site officiel de Côte d’Ivoire PME',
    fallbackUrl: 'https://pme.gouv.ci/views/sur-les-pme/',
    fallbackLabel: 'Textes officiels du Ministère de la Promotion des PME',
    receiptName: 'attestation de déclaration',
    verifiedAt: '2026-11-11',
    legalBasis: [
      { ref: 'AUDCG OHADA du 15 décembre 2010, art. 30', summary: 'Définition de l’entreprenant : personne physique, sur simple déclaration ; plafond de chiffre d’affaires par renvoi au système minimal de trésorerie.', url: 'https://rccm.ohada.org/staticPage/index?alias=se', source: 'OFFICIAL_SITE', status: 'VERIFIED' },
      { ref: 'AUDCG OHADA, art. 62 et 63', summary: 'Déclaration sans frais ; pièces : identité, extrait d’acte de mariage le cas échéant, déclaration sur l’honneur complétée par le casier judiciaire sous 75 jours, certificat de résidence, autorisation le cas échéant.', url: 'https://www.ohada.org/droit-commercial-general/', source: 'OFFICIAL_SITE', status: 'VERIFIED' },
      { ref: 'Décret n° 2017-409 du 21 juin 2017, art. 2', summary: 'Conditions : 18 ans ou mineur émancipé, activité civile, commerciale, artisanale ou agricole, pièce d’identité à jour, nature et lieu d’exercice de l’activité, téléphone personnel à son nom.', url: CI_DECREE, source: 'PRIMARY', status: 'VERIFIED' },
      { ref: 'Décret n° 2017-409, art. 3 et 4', summary: 'Déclaration gratuite auprès de Côte d’Ivoire PME, qui délivre une attestation de déclaration ; elle dispense des autres formalités liées à la déclaration de l’activité.', url: CI_DECREE, source: 'PRIMARY', status: 'VERIFIED' },
      { ref: 'Décret n° 2017-409, art. 5 et 7', summary: 'Statut acquis pour cinq ans, renouvelable ; perdu si le chiffre d’affaires dépasse deux années de suite 30 millions FCFA (négoce), 20 millions (artisanat) ou 10 millions (services).', url: CI_DECREE, source: 'PRIMARY', status: 'VERIFIED' },
      { ref: 'Décret n° 2017-409, art. 9 à 11', summary: 'Local professionnel ou domiciliation à la résidence ; livre chronologique des recettes et dépenses conservé cinq ans ; registre des achats pour la vente de marchandises.', url: CI_DECREE, source: 'PRIMARY', status: 'VERIFIED' },
      { ref: 'AUDCIF OHADA du 26 janvier 2017, art. 13', summary: 'Seuils du système minimal de trésorerie : 60 millions FCFA (négoce), 40 millions (artisanat), 30 millions (services).', url: 'https://lexci.ci/codes/ohada/86186f68-fc3d-4a8a-860f-9e0cb35fa758', source: 'SECONDARY', status: 'VERIFIED' },
      { ref: 'Décret n° 2022-262 du 13 avril 2022', summary: 'Création de la société d’État « Côte d’Ivoire PME ».', url: 'https://cipme.ci/gouvernance/', source: 'OFFICIAL_SITE', status: 'VERIFIED' },
      { ref: 'Loi n° 2013-450 du 19 juin 2013', summary: 'Protection des données à caractère personnel : transmission des données seulement avec ton accord.', url: 'https://www.autoritedeprotection.ci/lois/', source: 'OFFICIAL_SITE', status: 'VERIFIED' },
      { ref: 'Décret n° 2024-381 du 12 juin 2024 (carte de commerçant)', summary: 'Viserait aussi l’entreprenant personne physique ; texte original non consulté.', url: 'https://blog.ivoire-juriste.com/2024/07/la-carte-de-commercant-en-cote-d-ivoire-obligatoire-pour-qui.html', source: 'SECONDARY', status: 'TO_CONFIRM' },
    ],
    uncertainties: [
      'Le décret de 2017 désigne l’« Agence Côte d’Ivoire PME », devenue la société d’État « Côte d’Ivoire PME » en 2022 : la reprise de cette mission est à confirmer auprès d’elle.',
      'L’inscription se fait sur pde.ci, la plateforme des entreprenants de Côte d’Ivoire. Le lien entre la carte d’entreprenant délivrée par pde.ci et l’attestation de déclaration du décret n° 2017-409, ainsi que les pièces exactes demandées, sont à confirmer auprès de Côte d’Ivoire PME. Aucune API n’est ouverte à Sankofa One.',
      'Plafond de chiffre d’affaires : le décret ivoirien (30, 20 ou 10 millions FCFA) et les seuils OHADA du système minimal de trésorerie (60, 40 ou 30 millions) diffèrent. Le seuil applicable doit être validé par un juriste.',
      'Publication du décret n° 2017-409 au Journal officiel non vérifiée : la copie consultée est celle du Ministère des PME.',
      'Carte de commerçant (décret n° 2024-381) : obligation éventuelle pour l’entreprenant à vérifier sur le texte officiel.',
      'Les pièces de l’article 63 de l’Acte uniforme réellement demandées par Côte d’Ivoire PME sont à confirmer.',
    ],
    reserves: [
      'En Côte d’Ivoire, la déclaration est gratuite et se fait auprès de Côte d’Ivoire PME, qui délivre une attestation de déclaration (décret n° 2017-409, art. 3 et 4).',
      'Le statut est acquis pour cinq ans, renouvelable (décret n° 2017-409, art. 5).',
    ],
    requiresPersonalPhone: true,
    reviewAboveRevenue: 10_000_000,
    eEntreprenantConfirmed: false,
    revenueThresholds: null,
    legalValidation: 'PENDING',
    note: 'Pilote. Sources vérifiées le 11 novembre 2026. Les points marqués « à confirmer » attendent la validation de LEGALIS AFRICA.',
  },
};

export const SOLO_OPTIONS: [Solo, string][] = [['ALONE', 'Seul(e)'], ['PARTNERS', 'Avec des associés'], ['UNSURE', 'Je ne sais pas']];
export const REGULATED_OPTIONS: [YesNo, string][] = [['YES', 'Oui'], ['NO', 'Non'], ['UNSURE', 'Je ne sais pas']];
export const QUESTIONS = [
  'Dans quel pays exerces-tu ?',
  'Quelle activité exerces-tu ou veux-tu exercer ?',
  'Tu travailles seul(e) ou avec des associés ?',
  'Quel est ton chiffre d’affaires annuel estimé ?',
  'Ton activité exige-t-elle une autorisation particulière ?',
] as const;

/** Indicative hints of activities usually subject to a licence or approval. They only trigger a human review. */
const REGULATED_HINTS: [RegExp, string][] = [
  [/pharma|m[ée]dic|clinique|sant[ée]|infirmi|laboratoire|soins/i, 'santé ou pharmacie'],
  [/transport|taxi|gbaka|woro|moto[- ]?taxi|d[ée]m[ée]nagement|livraison de personnes/i, 'transport de personnes ou de marchandises'],
  [/[ée]cole|cr[èe]che|enseignement|formation professionnelle/i, 'enseignement ou garde d’enfants'],
  [/gardiennage|s[ée]curit[ée] priv|vigile/i, 'sécurité privée'],
  [/transfert d.argent|microfinance|bureau de change|cr[ée]dit|assurance/i, 'finance ou assurance'],
  [/immobili|agence de location/i, 'immobilier'],
  [/maquis|\bbar\b|d[ée]bit de boisson|alcool|\bcave\b/i, 'débit de boissons'],
  [/carburant|station[- ]service|gaz butane/i, 'produits pétroliers ou gaz'],
  [/\bor\b|orpaill|\bmines?\b|carri[èe]re/i, 'mines ou carrières'],
  [/\barmes?\b|munition|explosif/i, 'armes'],
  [/v[ée]t[ée]rinaire|abattoir|boucherie/i, 'activités vétérinaires ou viande'],
];
export function regulatedHint(activity: string): string | null {
  for (const [re, label] of REGULATED_HINTS) if (re.test(activity)) return label;
  return null;
}

const RESERVES = [
  'Cette orientation ne constitue ni une déclaration officielle ni une autorisation d’exercer.',
  'La déclaration d’activité de l’entreprenant prévue par l’Acte uniforme OHADA est sans frais (art. 62).',
  'Le plafond de chiffre d’affaires (art. 30, système minimal de trésorerie) est vérifié par un juriste : Sankofa One n’exclut personne sur un montant non validé.',
  'Le régime fiscal est distinct du statut juridique.',
];

const isOhada = (c: string) => Boolean(COUNTRIES.find(x => x.code === c)?.ohada);
export const entreprenantEnabled = (country: string) => FEATURES.formalisation_entreprenant_ci && Boolean(NATIONAL_CONFIGS[country]);
/** The entreprenant choice is offered only in OHADA states (vocabulary disabled elsewhere, RB-10). */
export const entreprenantOffered = (country: string) => isOhada(country);

/** Deterministic orientation from the five answers (FR-02, FR-03, FR-04, § 3.2). */
export function qualifyEntreprenant(a: Answers): Qualification {
  const base = { ruleset: ENTREPRENANT_RULESET, regulatedHint: regulatedHint(a.activity) };
  if (!isOhada(a.country)) return { ...base, outcome: 'OTHER_PATH', title: 'Une autre forme est à prévoir',
    reasons: ['Dans ton pays, Sankofa One t’oriente vers les formes prévues par le droit local.'],
    reserves: ['Cette orientation ne constitue ni une déclaration officielle ni une autorisation d’exercer.'],
    alternatives: [{ form: 'EI', label: 'Entreprise individuelle selon le droit local' }] };
  if (a.solo === 'PARTNERS') return { ...base, outcome: 'OTHER_PATH', title: 'Avec des associés, crée une société',
    reasons: ['Le statut d’entreprenant est réservé à une personne seule. À plusieurs, il faut une société.'],
    reserves: RESERVES.slice(0, 1),
    alternatives: [{ form: 'SARL', label: 'SARL (plusieurs associés)' }, { form: 'SAS', label: 'SAS' }, { form: 'SCOOPS', label: 'Coopérative simplifiée' }] };
  const alternatives: Alternative[] = [{ form: 'EI', label: 'Entreprise individuelle classique' }, { form: 'SARLU', label: 'SARL à associé unique' }];
  if (!entreprenantEnabled(a.country)) return { ...base, outcome: 'NOT_CONFIGURED', title: 'Statut prévu, démarche pas encore prête',
    reasons: ['Le statut d’entreprenant existe dans ton pays, mais Sankofa One n’a pas encore validé la démarche nationale.'],
    reserves: RESERVES.slice(0, 2), alternatives };
  const reasons: string[] = ['Tu exerces seul(e) une activité individuelle : le statut d’entreprenant pourrait convenir.'];
  let review = false;
  if (a.solo === 'UNSURE') { review = true; reasons.push('Tu ne sais pas encore si tu auras des associés : un conseiller vérifiera avec toi.'); }
  if (a.revenue === 'UNKNOWN') { review = true; reasons.push('Ton chiffre d’affaires n’est pas connu : le plafond légal sera vérifié avec toi.'); }
  const cfg = NATIONAL_CONFIGS[a.country];
  if (typeof a.revenue === 'number' && cfg?.reviewAboveRevenue != null && a.revenue > cfg.reviewAboveRevenue) { review = true; reasons.push('Ton chiffre d’affaires dépasse le plus bas plafond national : selon ton activité, un juriste vérifiera si le statut reste possible.'); }
  if (a.regulated === 'YES') { review = true; reasons.push('Ton activité demande une autorisation : elle devra être jointe, sinon le dossier ne peut pas être déposé.'); }
  else if (a.regulated === 'UNSURE') { review = true; reasons.push('Ton activité pourrait demander une autorisation : un juriste vérifiera.'); }
  else if (base.regulatedHint) { review = true; reasons.push(`Activité souvent encadrée (${base.regulatedHint}) : un juriste vérifiera si une autorisation est nécessaire.`); }
  return { ...base, outcome: review ? 'REVIEW' : 'POTENTIAL', title: review ? 'Statut d’entreprenant — vérification nécessaire' : 'Statut d’entreprenant — à confirmer', reasons, reserves: [...RESERVES, ...(cfg?.reserves ?? [])], alternatives };
}
/** A personal phone number (digits, spaces, dots, dashes, parentheses, optional +), required when the national text asks for one. */
export const isPhoneNumber = (v: unknown) => typeof v === 'string' && /^\+?[0-9 ().-]{8,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 8;
export const personalPhoneRequired = (country: string) => Boolean(NATIONAL_CONFIGS[country]?.requiresPersonalPhone);
export const canPrepare = (q: Qualification) => q.outcome === 'POTENTIAL' || q.outcome === 'REVIEW';
/** An authorization piece is mandatory when the person said the activity needs one (RB-08, FR-07). */
export const authorizationRequired = (a: Pick<Answers, 'regulated'> | undefined) => a?.regulated === 'YES';

const pick = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list as readonly unknown[]).includes(v) ? v as T : undefined;
/** Keeps only the five known answers; returns null when one is missing (never guessed). */
export function sanitizeAnswers(raw: unknown): Answers | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Record<'country' | 'activity' | 'solo' | 'regulated' | 'revenue', unknown>>;
  const country = typeof r.country === 'string' && /^[A-Z]{2}$/.test(r.country) ? r.country : undefined;
  const activity = typeof r.activity === 'string' ? r.activity.trim().slice(0, 400) : '';
  const solo = pick(r.solo, ['ALONE', 'PARTNERS', 'UNSURE'] as const);
  const regulated = pick(r.regulated, ['YES', 'NO', 'UNSURE'] as const);
  const revenue = r.revenue === 'UNKNOWN' ? 'UNKNOWN' : typeof r.revenue === 'number' && Number.isSafeInteger(r.revenue) && r.revenue >= 0 && r.revenue <= 1e13 ? r.revenue : undefined;
  if (!country || activity.length < 2 || !solo || !regulated || revenue === undefined) return null;
  return { country, activity, solo, revenue, regulated };
}

/** Separate statuses shown to the client and the back-office (§ 7.1): Sankofa, channel, official. */
export type OfficialState = 'NONE' | 'RECEIVED' | 'VERIFIED';
export function entreprenantStatus(status: string, data: Record<string, unknown>) {
  const sankofa = status === 'DRAFT' ? (data['reviewNote'] ? 'Compléments demandés' : 'Brouillon')
    : status === 'IN_REVIEW' ? 'En vérification'
    : status === 'APPROVED' ? (data['redirectedAt'] ? 'Redirigé vers le site officiel' : 'Prêt pour dépôt')
    : status === 'OFFICIAL_PROOF_RECORDED' ? 'Terminé' : status;
  const official: OfficialState = status === 'OFFICIAL_PROOF_RECORDED' ? 'VERIFIED' : data['receiptDocumentId'] ? 'RECEIVED' : 'NONE';
  const officialLabel = { NONE: 'Aucune déclaration officielle confirmée', RECEIVED: 'Justificatif reçu, non vérifié', VERIFIED: 'Justificatif officiel vérifié' }[official];
  const next = status === 'DRAFT' ? 'Compléter et valider le dossier' : status === 'IN_REVIEW' ? 'Vérification par LEGALIS AFRICA'
    : status === 'APPROVED' ? (official === 'RECEIVED' ? 'Vérifier le justificatif auprès de l’autorité' : data['redirectedAt'] ? 'Déposer auprès de l’autorité puis ajouter le justificatif' : 'Ouvrir le site officiel et déposer')
    : 'Aucune';
  return { sankofa, channel: 'Redirection vers le site officiel (mode A)', official, officialLabel, next };
}

/** Stable text summarised in the recap PDF and hashed at submission (FR-09). */
export function summaryPayload(data: Record<string, unknown>, country: string) {
  const s = (k: string) => String(data[k] ?? '').trim();
  return JSON.stringify({ v: ENTREPRENANT_SUMMARY_VERSION, country, name: s('companyName'), activity: s('activity'), address: s('address'), manager: s('manager'), contact: s('contact'), maritalStatus: s('maritalStatus'), pieces: ['identityDocumentId', 'residenceDocumentId', 'marriageDocumentId', 'authorizationDocumentId', 'criminalRecordDocumentId'].map(k => [k, s(k)]), honour: data['honourDeclaration'] === true, transmission: data['transmissionConsent'] === true });
}
