// Browser-safe deterministic pre-diagnostic (CDC-SNK-SIM-001). Non-binding; rules await legal approval.
export const RULESET_VERSION = 'CI-OHADA-2026-5Q-1';
export const SANKOFA_FORMALIZATION_FEE = 20_000;
export const SUBSCRIPTIONS = [
  { code: 'TPE', label: 'TPE', monthly: 5_000 as number | null },
  { code: 'PME', label: 'PME', monthly: 15_000 as number | null },
  { code: 'GE', label: 'Grande entreprise', monthly: null as number | null },
];

export const QUESTIONS = [
  { id: 'activity', q: 'Quel type d’activité souhaitez-vous exercer ?', a: [['COMMERCE', 'Commerce / Vente'], ['SERVICES', 'Services / Prestations'], ['AGRI', 'Agriculture / Élevage'], ['CRAFT', 'Artisanat / Production'], ['OTHER', 'Autre activité']] },
  { id: 'team', q: 'Souhaitez-vous entreprendre seul ou avec d’autres personnes ?', a: [['ONE', 'Seul(e)'], ['MANY', 'Avec des associés'], ['UNSURE', 'Je ne sais pas encore']] },
  { id: 'budget', q: 'Quel budget prévoyez-vous pour démarrer votre activité ?', a: [['LT500K', 'Moins de 500 000 FCFA'], ['500K2M', '500 000 à 2 millions FCFA'], ['GT2M', 'Plus de 2 millions FCFA'], ['UNSURE', 'Je ne sais pas encore']] },
  { id: 'goal', q: 'Quel est votre objectif principal ?', a: [['SIMPLE', 'Démarrer simplement'], ['PROTECT', 'Protéger mon patrimoine personnel'], ['PARTNERS', 'Développer une entreprise avec des associés'], ['INVESTORS', 'Accueillir des investisseurs']] },
  { id: 'country', q: 'Où souhaitez-vous créer votre entreprise ?', a: [['CI', 'Côte d’Ivoire'], ['SN', 'Sénégal'], ['BJ', 'Bénin'], ['TG', 'Togo'], ['OHADA', 'Autre pays OHADA']] },
] as const;

export type Answers = Partial<Record<(typeof QUESTIONS)[number]['id'], string>>;
export type SimResult = { recommended: string; alternative: string | null; reasons: string[]; steps: string[]; requiresHumanReview: boolean; handoff: 'FORMALISATION' | 'ESPACE_JURIDIQUE'; rulesetVersion: string; status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' };

/** Short presentations of the legal forms shown on the simulator page. */
export const LEGAL_FORMS = [
  { code: 'EI', name: 'Entreprise individuelle', who: 'Seul(e), pour démarrer vite', pros: 'Formalités et coûts les plus légers, pas de capital.', cons: 'Vos biens personnels ne sont pas séparés de ceux de l’entreprise.' },
  { code: 'SARLU', name: 'SARL unipersonnelle', who: 'Seul(e), avec protection', pros: 'Responsabilité limitée aux apports, cadre rassurant pour les banques.', cons: 'Statuts et règles de gestion à respecter.' },
  { code: 'SARL', name: 'SARL pluripersonnelle', who: 'À plusieurs associés', pros: 'Forme la plus courante en OHADA, responsabilité limitée.', cons: 'Entrée de nouveaux associés plus encadrée.' },
  { code: 'SASU', name: 'SAS unipersonnelle', who: 'Seul(e), projet évolutif', pros: 'Statuts très libres, idéale pour accueillir des investisseurs plus tard.', cons: 'Statuts à rédiger avec soin.' },
  { code: 'SAS', name: 'SAS pluripersonnelle', who: 'Associés et investisseurs', pros: 'Grande souplesse, entrée d’investisseurs facilitée.', cons: 'Rédaction des statuts plus exigeante.' },
  { code: 'SA', name: 'Société anonyme (SA)', who: 'Grands projets, levées de fonds importantes', pros: 'Crédibilité forte, accès aux marchés financiers (BRVM), capital ouvert.', cons: 'Capital minimum de 10 000 000 FCFA (AUSCGIE art. 387), conseil d’administration et commissaire aux comptes obligatoires.' },
] as const;

/** Non-commercial and cooperative structures offered after the simulator (distinct legal regimes, human review). */
export const OTHER_STRUCTURES = [
  { code: 'SCOOPS', name: 'Société coopérative simplifiée (SCOOPS)', who: 'Au moins 5 membres : agriculture, artisanat, commerce', law: 'Acte uniforme OHADA relatif aux sociétés coopératives (2010)' },
  { code: 'COOP-CA', name: 'Coopérative avec conseil d’administration (COOP-CA)', who: 'Au moins 15 membres, organisation plus structurée', law: 'Acte uniforme OHADA relatif aux sociétés coopératives (2010)' },
  { code: 'ASSOCIATION', name: 'Association', who: 'Projet sans but lucratif : culture, sport, quartier', law: 'Loi ivoirienne n° 60-315 du 21 septembre 1960 relative aux associations' },
  { code: 'ONG', name: 'ONG', who: 'Association à but humanitaire ou de développement', law: 'Loi n° 60-315 et agrément du ministère de l’Intérieur' },
  { code: 'FONDATION', name: 'Fondation', who: 'Affecter un patrimoine à une œuvre d’intérêt général', law: 'Régime national des fondations (reconnaissance par l’État)' },
] as const;

export function simulate(a: Answers): SimResult {
  const base = { rulesetVersion: RULESET_VERSION, status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' as const };
  const solo = a.team !== 'MANY';
  let recommended: string; let alternative: string;
  const reasons: string[] = [];
  if (a.goal === 'INVESTORS') { recommended = solo ? 'SASU' : 'SAS'; alternative = solo ? 'SARLU' : 'SARL'; reasons.push('Vous voulez accueillir des investisseurs : la SAS offre des statuts souples (AUSCGIE).', 'La responsabilité est limitée à vos apports.'); }
  else if (a.goal === 'SIMPLE' && solo) { recommended = 'EI'; alternative = 'SARLU'; reasons.push('Seul(e) et pour démarrer simplement : l’entreprise individuelle est la plus légère.', 'Attention : vos biens personnels ne sont pas séparés.'); }
  else if (a.goal === 'PARTNERS' || !solo) { recommended = 'SARL'; alternative = 'SAS'; reasons.push('À plusieurs : la SARL est la forme la plus utilisée dans l’espace OHADA.', 'Chaque associé n’est engagé qu’à hauteur de ses apports.'); }
  else { recommended = 'SARLU'; alternative = 'SASU'; reasons.push('Vous voulez protéger votre patrimoine : la SARL unipersonnelle limite votre responsabilité.', 'Vous restez seul(e) maître de votre entreprise.'); }
  if (a.team === 'UNSURE') reasons.push('Vous ne savez pas encore si vous serez seul(e) : une forme évolutive vous laisse le choix plus tard.');
  else if (a.activity === 'AGRI') reasons.push('Agriculture / élevage : une société coopérative (OHADA) peut aussi être étudiée.');
  else reasons.push('Le budget seul ne fixe ni la forme ni le capital : il sera confirmé avec vous.');
  const review = a.country === 'OHADA' || a.activity === 'OTHER';
  if (review) reasons.push('Votre pays ou votre activité demande une vérification complémentaire par un juriste.');
  const steps = ['Créer votre ONE ID (inscription par e-mail)', 'Déposer votre CNI ou passeport dans le coffre', 'Nous préparons les statuts, le bail et les formulaires', 'Dépôt au guichet unique après validation humaine'];
  return { ...base, recommended, alternative, reasons: reasons.slice(0, 4), steps, requiresHumanReview: review, handoff: 'FORMALISATION' };
}

/** CEPICI base fees (fiches CEPICI au 29/10/2026), excluding lease, stamps, notary, proportional duties. */
export function cepiciBaseFee(form: string, taxablePv = false) {
  if (form === 'EI') return 10_000;
  return 15_000 + (taxablePv ? 25_000 : 0);
}
/** Domiciliation d'entreprise (option) : 25 000 FCFA par mois, sur 3, 6 ou 12 mois. */
export const DOMICILIATION_MONTHLY = 25_000;
export const DOMICILIATION_DURATIONS = [3, 6, 12] as const;
export const EDFE_URL = 'https://e-impots.gouv.ci';
export const LEASE_MINIMUM_TOTAL = 25_000;
export function leaseFees(monthlyRent: number, pages = 4) {
  if (!Number.isFinite(monthlyRent) || monthlyRent < 0 || monthlyRent > 1e12 || !Number.isSafeInteger(pages) || pages < 1 || pages > 100) throw new Error('Montant du loyer ou nombre de pages invalide.');
  const registration = Math.round(monthlyRent * 12 * 0.025);
  const stamps = 500 * pages * 4;
  const minimumAdjustment = Math.max(0, LEASE_MINIMUM_TOTAL - registration - stamps);
  return { registration, stamps, minimumAdjustment, total: registration + stamps + minimumAdjustment };
}
export function quote(form: string, opts: { domiciliationMonths?: number; monthlyRent?: number; leaseMonths?: number; leasePages?: number; taxablePv?: boolean; importExport?: boolean } = {}) {
  const lines: { label: string; amount: number; kind: 'REGLEMENTAIRE' | 'HONORAIRES' | 'CONDITIONNEL' }[] = [
    { label: `Frais CEPICI de base (${form})`, amount: form === 'EI' ? 10_000 : 15_000, kind: 'REGLEMENTAIRE' },
  ];
  if (opts.taxablePv && form !== 'EI') lines.push({ label: 'Procès-verbal au droit fixe', amount: 25_000, kind: 'CONDITIONNEL' });
  // Le bail est obligatoire : enregistrement sur les loyers annuels (12 mois) + timbres.
  const bail = leaseFees(opts.monthlyRent ?? 0, opts.leasePages ?? 4);
  lines.push({ label: 'Enregistrement du bail (2,5 % des loyers annuels)', amount: bail.registration, kind: 'REGLEMENTAIRE' });
  lines.push({ label: 'Timbres du bail', amount: bail.stamps, kind: 'REGLEMENTAIRE' });
  if (bail.minimumAdjustment) lines.push({ label: 'Complément au minimum des frais du bail (25 000 FCFA)', amount: bail.minimumAdjustment, kind: 'CONDITIONNEL' });
  if (opts.domiciliationMonths && (DOMICILIATION_DURATIONS as readonly number[]).includes(opts.domiciliationMonths)) lines.push({ label: `Domiciliation d’entreprise (25 000 FCFA × ${opts.domiciliationMonths} mois)`, amount: DOMICILIATION_MONTHLY * opts.domiciliationMonths, kind: 'HONORAIRES' });
  if (opts.importExport) lines.push({ label: 'Code import-export', amount: 30_000, kind: 'CONDITIONNEL' });
  lines.push({ label: 'Honoraires Sankofa (hors frais réglementaires)', amount: SANKOFA_FORMALIZATION_FEE, kind: 'HONORAIRES' });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}
export const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;

export const LANGUAGES = [
  ['fr', 'Français'], ['en', 'English'], ['pt', 'Português'], ['es', 'Español'], ['ar', 'العربية'],
  ['dyu', 'Dioula / Bambara'], ['bci', 'Baoulé'], ['bet', 'Bété'], ['sef', 'Sénoufo'], ['wo', 'Wolof'], ['ff', 'Peul / Fulfulde'], ['mos', 'Mooré'], ['fon', 'Fon'], ['ee', 'Éwé'], ['ha', 'Haoussa'],
  ['yo', 'Yoruba'], ['ig', 'Igbo'], ['tw', 'Akan / Twi'], ['ln', 'Lingala'], ['kg', 'Kikongo'], ['sw', 'Swahili'], ['sg', 'Sango'], ['ewo', 'Ewondo'],
  ['rw', 'Kinyarwanda'], ['rn', 'Kirundi'], ['am', 'Amharique'], ['om', 'Oromo'], ['so', 'Somali'], ['ti', 'Tigrigna'], ['ber', 'Amazigh / Berbère'],
  ['mg', 'Malgache'], ['zu', 'Zoulou'], ['xh', 'Xhosa'], ['sn', 'Shona'], ['ny', 'Chichewa'], ['st', 'Sesotho'], ['tn', 'Setswana'], ['ss', 'Swati'], ['kea', 'Créole cap-verdien'], ['mfe', 'Créole mauricien'], ['crs', 'Créole seychellois'], ['umb', 'Umbundu'], ['kmb', 'Kimbundu'], ['zdj', 'Comorien'], ['kri', 'Krio'],
] as const;
/** Traditional languages most spoken per country (in addition to French, English, Portuguese, Spanish, Arabic). */
export const COUNTRY_LANGUAGES: Record<string, string[]> = {
  CI: ['dyu', 'bci', 'bet', 'sef'], SN: ['wo', 'ff'], ML: ['dyu', 'ff'], BF: ['mos', 'dyu', 'ff'], NE: ['ha', 'ff'], BJ: ['fon', 'yo'], TG: ['ee'], GW: ['ff'],
  GN: ['ff', 'dyu'], CM: ['ewo', 'ff'], CD: ['ln', 'sw', 'kg'], CG: ['ln', 'kg'], CF: ['sg'], TD: ['ar'], GA: [], GQ: ['es'], KM: ['zdj'],
  NG: ['ha', 'yo', 'ig'], GH: ['tw', 'ee'], LR: [], SL: ['kri'], GM: ['wo', 'ff'], MR: ['ar', 'ff', 'wo'], CV: ['kea'], ST: ['pt'],
  MA: ['ber'], DZ: ['ber'], TN: [], LY: ['ber'], EG: [], SD: [], SS: [],
  KE: ['sw'], TZ: ['sw'], UG: ['sw'], RW: ['rw', 'sw'], BI: ['rn'], ET: ['am', 'om', 'so', 'ti'], ER: ['ti'], DJ: ['so'], SO: ['so'],
  AO: ['umb', 'kmb'], MZ: ['sw'], ZM: ['ny'], ZW: ['sn'], MW: ['ny'], NA: [], BW: ['tn'], ZA: ['zu', 'xh', 'st', 'tn'], LS: ['st'], SZ: ['ss'], MG: ['mg'], MU: ['mfe'], SC: ['crs'],
};
export const INTERNATIONAL_LANGS = ['fr', 'en', 'pt', 'es', 'ar'];
export const languageName = (code: string) => LANGUAGES.find(([c]) => c === code)?.[1] ?? code;
