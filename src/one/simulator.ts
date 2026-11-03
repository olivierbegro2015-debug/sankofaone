// Browser-safe deterministic pre-diagnostic (CDC-SNK-SIM-001). Non-binding; rules await legal approval.
export const RULESET_VERSION = 'CI-OHADA-2026-DEMO-1';
export const SANKOFA_FORMALIZATION_FEE = 20_000;
export const SUBSCRIPTIONS = [
  { code: 'TPE', label: 'TPE', monthly: 5_000 as number | null },
  { code: 'PME', label: 'PME', monthly: 15_000 as number | null },
  { code: 'GE', label: 'Grande entreprise', monthly: null as number | null },
];

export const QUESTIONS = [
  { id: 'stage', q: 'Vous voulez créer une nouvelle entreprise ?', a: [['NEW', 'Oui, je crée'], ['EXISTING', 'Non, elle existe déjà']] },
  { id: 'purpose', q: 'Voulez-vous gagner de l’argent avec cette activité ?', a: [['PROFIT', 'Oui'], ['NONPROFIT', 'Non (association)']] },
  { id: 'founders', q: 'Vous êtes seul ou à plusieurs ?', a: [['ONE', 'Seul'], ['MANY', 'À plusieurs']] },
  { id: 'liability', q: 'Si l’entreprise a des dettes, vos biens personnels (maison, épargne) doivent-ils être protégés ?', a: [['PROTECTION', 'Oui, protégez-les'], ['SIMPLE', 'Non, je veux le plus simple']] },
  { id: 'investment', q: 'Des investisseurs vont-ils entrer plus tard dans votre entreprise ?', a: [['YES', 'Oui'], ['NO', 'Non']] },
  { id: 'regulated', q: 'Votre activité demande-t-elle une autorisation (santé, banque, transport…) ?', a: [['YES', 'Oui'], ['NO', 'Non'], ['UNSURE', 'Je ne sais pas']] },
] as const;

export type Answers = Partial<Record<(typeof QUESTIONS)[number]['id'], string>>;
export type SimResult = { recommended: string; alternative: string | null; reasons: string[]; requiresHumanReview: boolean; handoff: 'FORMALISATION' | 'ESPACE_JURIDIQUE'; rulesetVersion: string; status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' };

export function simulate(a: Answers): SimResult {
  const base = { rulesetVersion: RULESET_VERSION, status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' as const };
  const review = a.regulated === 'YES' || a.regulated === 'UNSURE';
  if (a.stage === 'EXISTING') return { ...base, recommended: 'Revue Espace juridique', alternative: null, reasons: ['Une entreprise existante se modifie ou se sécurise ; aucune nouvelle création n’est recommandée automatiquement.'], requiresHumanReview: true, handoff: 'ESPACE_JURIDIQUE' };
  if (a.purpose === 'NONPROFIT') return { ...base, recommended: 'Association (à étudier)', alternative: null, reasons: ['Régime national distinct du RCCM ; pièces et reconnaissance à analyser.'], requiresHumanReview: true, handoff: 'ESPACE_JURIDIQUE' };
  const reasons: string[] = [];
  let recommended: string; let alternative: string | null;
  if (a.investment === 'YES') { recommended = a.founders === 'ONE' ? 'SASU' : 'SAS'; alternative = a.founders === 'ONE' ? 'SARLU' : 'SARL'; reasons.push('Arrivée d’investisseurs : la SAS offre des statuts flexibles (AUSCGIE).'); }
  else if (a.founders === 'ONE' && a.liability === 'SIMPLE' && a.investment !== 'YES') { recommended = 'EI'; alternative = 'SARLU'; reasons.push('Seul, priorité à la simplicité, sans investisseurs : l’entreprise individuelle est la plus légère.', 'Attention : le patrimoine personnel n’est pas séparé.'); }
  else { recommended = a.founders === 'ONE' ? 'SARLU' : 'SARL'; alternative = a.founders === 'ONE' ? 'SASU' : 'SAS'; reasons.push('Protection patrimoniale et structure standard : la SARL limite la responsabilité aux apports.'); }
  if (review) reasons.push('Activité réglementée ou incertaine : agréments à vérifier avant toute formalisation.');
  return { ...base, recommended, alternative, reasons, requiresHumanReview: review, handoff: 'FORMALISATION' };
}

/** CEPICI base fees (fiches CEPICI au 29/10/2026), excluding lease, stamps, notary, proportional duties. */
export function cepiciBaseFee(form: string, taxablePv = false) {
  if (form === 'EI') return 10_000;
  return 15_000 + (taxablePv ? 25_000 : 0);
}
export function quote(form: string, opts: { monthlyRent?: number; leaseMonths?: number; leasePages?: number; taxablePv?: boolean; importExport?: boolean } = {}) {
  const lines: { label: string; amount: number; kind: 'REGLEMENTAIRE' | 'HONORAIRES' | 'CONDITIONNEL' }[] = [
    { label: `Frais CEPICI de base (${form})`, amount: form === 'EI' ? 10_000 : 15_000, kind: 'REGLEMENTAIRE' },
  ];
  if (opts.taxablePv && form !== 'EI') lines.push({ label: 'Procès-verbal au droit fixe', amount: 25_000, kind: 'CONDITIONNEL' });
  // Le bail est obligatoire : enregistrement sur les loyers annuels (12 mois) + timbres.
  const annualRent = (opts.monthlyRent ?? 0) * 12;
  lines.push({ label: 'Enregistrement du bail (2,5 % des loyers annuels)', amount: Math.round(annualRent * 0.025), kind: 'REGLEMENTAIRE' });
  lines.push({ label: 'Timbres du bail', amount: 500 * (opts.leasePages ?? 4) * 4, kind: 'REGLEMENTAIRE' });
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
