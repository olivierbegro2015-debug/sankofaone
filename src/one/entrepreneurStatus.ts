// SANKOFA ONE × e-Entreprenant (cahier des charges v1.0, 11/11/2026) — module « entrepreneur_status ».
// Browser-safe, deterministic and versioned orientation towards the OHADA entreprenant status (AUDCG art. 30, 62–65).
// The result is indicative: it never declares an activity, never authorizes it and never invents a legal threshold.
import { COUNTRIES } from './countries';
import { FEATURES } from './featureFlags';

export const ENTREPRENANT_FORM = 'ENTREPRENANT';
/** Server-only `origin` of the formalization record created with an entreprenant business. */
export const ENTREPRENANT_ORIGIN = 'ENTREPRENANT_DECLARATION';
export const ENTREPRENANT_RULESET = 'ENT-OHADA-2026-11-11';
export const ENTREPRENANT_SUMMARY_VERSION = 'ENT-RECAP-1';

export type Solo = 'ALONE' | 'PARTNERS' | 'UNSURE';
export type YesNo = 'YES' | 'NO' | 'UNSURE';
export type Answers = { country: string; activity: string; solo: Solo; revenue: number | 'UNKNOWN'; regulated: YesNo };
export type Outcome = 'POTENTIAL' | 'REVIEW' | 'OTHER_PATH' | 'NOT_CONFIGURED';
export type Alternative = { form: string; label: string };
export type Qualification = { outcome: Outcome; title: string; reasons: string[]; reserves: string[]; alternatives: Alternative[]; ruleset: string; regulatedHint: string | null };

/** National configuration of the pilot. Only listed countries can open an entreprenant dossier. */
export type NationalConfig = {
  country: string; authority: string; officialUrl: string; officialLabel: string; verifiedAt: string;
  sources: { label: string; url: string }[];
  /** No public e-Entreprenant filing portal or API has been confirmed: never claim one. */
  eEntreprenantConfirmed: false;
  /** Revenue ceilings stay null until LEGALIS AFRICA validates them: no amount is compared before that. */
  revenueThresholds: null;
  legalValidation: 'PENDING' | 'VALIDATED';
  note: string;
};
export const NATIONAL_CONFIGS: Record<string, NationalConfig> = {
  CI: {
    country: 'CI',
    authority: 'Côte d’Ivoire PME (société d’État, décret n° 2022-262 du 13 avril 2022)',
    officialUrl: 'https://cipme.ci/',
    officialLabel: 'Site officiel de Côte d’Ivoire PME',
    verifiedAt: '2026-11-11',
    sources: [
      { label: 'AUDCG OHADA, art. 30 et 62 à 65', url: 'https://www.ohada.org/droit-commercial-general/' },
      { label: 'Portail RCCM OHADA : statut de l’entreprenant', url: 'https://rccm.ohada.org/staticPage/index?alias=se' },
      { label: 'Décret sur le statut de l’entreprenant (Ministère du Commerce)', url: 'https://www.commerce.gouv.ci/decret-sur-le-statut-de-lentreprenant/' },
      { label: 'Loi n° 2013-450 sur les données personnelles (ARTCI)', url: 'https://www.autoritedeprotection.ci/lois/' },
    ],
    eEntreprenantConfirmed: false,
    revenueThresholds: null,
    legalValidation: 'PENDING',
    note: 'Pilote. Aucun portail e-Entreprenant de dépôt en ligne ni aucune API n’est confirmé : le dépôt suit la procédure indiquée par Côte d’Ivoire PME. Les sites privés d’entreprenants ne sont pas présentés comme officiels.',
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
  'Le plafond de chiffre d’affaires (art. 30, système minimal de trésorerie) est vérifié par un juriste : Sankofa One n’applique aucun montant non validé.',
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
  if (a.regulated === 'YES') { review = true; reasons.push('Ton activité demande une autorisation : elle devra être jointe, sinon le dossier ne peut pas être déposé.'); }
  else if (a.regulated === 'UNSURE') { review = true; reasons.push('Ton activité pourrait demander une autorisation : un juriste vérifiera.'); }
  else if (base.regulatedHint) { review = true; reasons.push(`Activité souvent encadrée (${base.regulatedHint}) : un juriste vérifiera si une autorisation est nécessaire.`); }
  return { ...base, outcome: review ? 'REVIEW' : 'POTENTIAL', title: review ? 'Statut d’entreprenant — vérification nécessaire' : 'Statut d’entreprenant — à confirmer', reasons, reserves: RESERVES, alternatives };
}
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
