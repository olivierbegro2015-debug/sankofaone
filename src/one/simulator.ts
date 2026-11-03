// Browser-safe deterministic pre-diagnostic (CDC-SNK-SIM-001). Non-binding; rules await legal approval.
export const RULESET_VERSION = 'CI-OHADA-2026-DEMO-1';
export const SANKOFA_FORMALIZATION_FEE = 20_000;
export const SUBSCRIPTIONS = [
  { code: 'TPE', label: 'TPE', monthly: 5_000 as number | null },
  { code: 'PME', label: 'PME', monthly: 15_000 as number | null },
  { code: 'GE', label: 'Grande entreprise', monthly: null as number | null },
];

export const QUESTIONS = [
  { id: 'stage', q: 'Votre entreprise existe-t-elle déjà ?', a: [['NEW', 'À créer'], ['EXISTING', 'Déjà existante']] },
  { id: 'purpose', q: 'Quel est l’objet principal ?', a: [['PROFIT', 'Lucratif'], ['NONPROFIT', 'Non lucratif']] },
  { id: 'founders', q: 'Combien de porteurs du projet ?', a: [['ONE', 'Une personne'], ['MANY', 'Plusieurs associés']] },
  { id: 'liability', q: 'Votre priorité ?', a: [['PROTECTION', 'Protéger mon patrimoine'], ['SIMPLE', 'La simplicité']] },
  { id: 'investment', q: 'Des investisseurs sont-ils envisagés ?', a: [['YES', 'Oui'], ['NO', 'Non']] },
  { id: 'governance', q: 'Quelle organisation préférez-vous ?', a: [['FLEX', 'Gouvernance adaptable'], ['STANDARD', 'Standard']] },
  { id: 'regulated', q: 'L’activité est-elle réglementée (santé, finance, transport…) ?', a: [['YES', 'Oui'], ['NO', 'Non'], ['UNSURE', 'Je ne sais pas']] },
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
  if (a.investment === 'YES' && a.governance === 'FLEX') { recommended = a.founders === 'ONE' ? 'SASU' : 'SAS'; alternative = a.founders === 'ONE' ? 'SARLU' : 'SARL'; reasons.push('Investisseurs et gouvernance adaptable : la SAS offre des statuts flexibles (AUSCGIE).'); }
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
  if (opts.monthlyRent) lines.push({ label: 'Enregistrement du bail (2,5 % des loyers annuels)', amount: Math.round(opts.monthlyRent * 12 * 0.025), kind: 'CONDITIONNEL' });
  if (opts.monthlyRent) lines.push({ label: 'Timbres du bail (500 FCFA × 4 pages × 4 exemplaires)', amount: 500 * (opts.leasePages ?? 4) * 4, kind: 'CONDITIONNEL' });
  if (opts.importExport) lines.push({ label: 'Code import-export', amount: 30_000, kind: 'CONDITIONNEL' });
  lines.push({ label: 'Honoraires Sankofa (hors frais réglementaires)', amount: SANKOFA_FORMALIZATION_FEE, kind: 'HONORAIRES' });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}
export const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;

export const LANGUAGES = [
  ['fr', 'Français'], ['dyu', 'Dioula / Bambara'], ['bci', 'Baoulé'], ['bet', 'Bété'], ['wo', 'Wolof'], ['mos', 'Mooré'], ['fon', 'Fon'], ['ee', 'Éwé'], ['ha', 'Haoussa'],
] as const;
