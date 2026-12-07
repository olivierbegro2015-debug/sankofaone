// Bankability pack: business plan, pitch deck, teaser and one pager built from the owner's own answers.
// Browser-safe and deterministic: the same answers always give the same figures. Nothing here assesses solvency.
export const FUNDING_PACK_VERSION = 'BANKPACK-2026-11-12.1';

export type FundingDoc = 'BUSINESS_PLAN' | 'PITCH_DECK' | 'TEASER' | 'ONE_PAGER';
export type FundingLang = 'fr' | 'en' | 'pt' | 'es';
export type FundingValues = Record<string, string>;
export const FUNDING_LANGS: [FundingLang, string][] = [['fr', 'Français'], ['en', 'English'], ['pt', 'Português'], ['es', 'Español']];

export const FUNDING_DOCS: { id: FundingDoc; label: string; text: string; formats: string }[] = [
  { id: 'BUSINESS_PLAN', label: 'Business plan', text: 'Le dossier complet de ton projet, à remettre à ta banque.', formats: 'Word + PDF' },
  { id: 'PITCH_DECK', label: 'Pitch deck', text: 'Les diapositives pour présenter ton projet en 10 minutes.', formats: 'PDF' },
  { id: 'TEASER', label: 'Teaser', text: 'Deux pages pour donner envie à un financeur, avec ou sans ton nom.', formats: 'PDF' },
  { id: 'ONE_PAGER', label: 'One pager', text: 'Ton projet résumé sur une seule page.', formats: 'PDF' },
];

type Kind = 'text' | 'long' | 'number' | 'percent' | 'select';
export type FundingField = { key: string; label: string; kind: Kind; required: boolean; max?: number; min?: number; options?: [string, string][]; hint?: string };

export const STAGES: [string, string][] = [['IDEA', 'Idée'], ['LAUNCH', 'Démarrage'], ['ACTIVE', 'En activité'], ['GROWTH', 'En croissance']];
export const FUNDING_TYPES: [string, string][] = [['LOAN', 'Prêt bancaire'], ['EQUITY', 'Entrée d’investisseurs au capital'], ['GRANT', 'Subvention'], ['MIXED', 'Plusieurs sources']];

export const FUNDING_FIELDS: FundingField[] = [
  { key: 'tagline', label: 'Ton projet en une phrase', kind: 'text', required: true, max: 160 },
  { key: 'stage', label: 'Où en es-tu ?', kind: 'select', required: true, options: STAGES },
  { key: 'problem', label: 'Le problème que tu résous', kind: 'long', required: true },
  { key: 'solution', label: 'Ta solution', kind: 'long', required: true },
  { key: 'offer', label: 'Tes produits ou services', kind: 'long', required: true },
  { key: 'targetCustomers', label: 'Tes clients', kind: 'long', required: true },
  { key: 'marketSize', label: 'La taille de ton marché', kind: 'long', required: false },
  { key: 'competitors', label: 'Tes concurrents', kind: 'long', required: false },
  { key: 'advantage', label: 'Ce qui te rend différent', kind: 'long', required: true },
  { key: 'businessModel', label: 'Comment tu gagnes de l’argent', kind: 'long', required: true },
  { key: 'channels', label: 'Comment tu vends', kind: 'long', required: false },
  { key: 'team', label: 'Toi et ton équipe', kind: 'long', required: true },
  { key: 'employees', label: 'Nombre d’employés', kind: 'number', required: false, min: 0, max: 100000 },
  { key: 'lastRevenue', label: 'Chiffre d’affaires des 12 derniers mois', kind: 'number', required: false, min: 0 },
  { key: 'revenueY1', label: 'Chiffre d’affaires prévu sur les 12 prochains mois', kind: 'number', required: true, min: 1 },
  { key: 'growth', label: 'Croissance prévue par an (%)', kind: 'percent', required: true, min: 0, max: 300 },
  { key: 'grossMargin', label: 'Marge brute (%)', kind: 'percent', required: true, min: 1, max: 100 },
  { key: 'fixedCosts', label: 'Charges fixes sur 12 mois (loyer, salaires…)', kind: 'number', required: true, min: 0 },
  { key: 'fixedGrowth', label: 'Hausse des charges fixes par an (%)', kind: 'percent', required: false, min: 0, max: 100 },
  { key: 'amountNeeded', label: 'Montant recherché', kind: 'number', required: true, min: 1 },
  { key: 'fundingType', label: 'Type de financement', kind: 'select', required: true, options: FUNDING_TYPES },
  { key: 'useOfFunds', label: 'Utilisation des fonds (une ligne par poste, ex. Équipement : 2 000 000)', kind: 'long', required: true },
  { key: 'ownContribution', label: 'Ton apport personnel', kind: 'number', required: false, min: 0 },
  { key: 'contact', label: 'Contact pour les financeurs (téléphone ou e-mail)', kind: 'text', required: true, max: 120 },
];
const LONG_MAX = 1200;

/** Number typed with spaces, dots or commas as thousands separators. */
export function toNumber(v: string | undefined): number | null {
  if (v === undefined) return null;
  const s = String(v).replace(/[\s\u00A0\u202F]/g, '').replace(/,(?=\d{1,2}$)/, '.').replace(/[.,](?=\d{3}(\D|$))/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** First problem in the answers for the requested documents, or null when everything can be generated. */
export function fundingPackError(values: FundingValues, docs: FundingDoc[]): string | null {
  if (!docs.length) return 'Choisis au moins un document.';
  if (docs.some(d => !FUNDING_DOCS.some(x => x.id === d))) return 'Document inconnu.';
  for (const f of FUNDING_FIELDS) {
    const raw = (values[f.key] ?? '').trim();
    if (!raw) { if (f.required) return `Complète : ${f.label}.`; continue; }
    if (f.kind === 'text' || f.kind === 'long') { if (raw.length > (f.max ?? LONG_MAX)) return `Texte trop long : ${f.label} (${f.max ?? LONG_MAX} caractères maximum).`; continue; }
    if (f.kind === 'select') { if (!f.options!.some(([k]) => k === raw)) return `Choix invalide : ${f.label}.`; continue; }
    const n = toNumber(raw);
    if (n === null) return `Indique un nombre : ${f.label}.`;
    if (f.min !== undefined && n < f.min) return `Valeur trop basse : ${f.label}.`;
    if (f.max !== undefined && n > f.max) return `Valeur trop haute : ${f.label}.`;
    if (n > 1e13) return `Valeur trop haute : ${f.label}.`;
  }
  if (!parseUseOfFunds(values['useOfFunds'] ?? '').length) return 'Décris au moins un poste dans l’utilisation des fonds.';
  return null;
}

export type UseOfFunds = { label: string; amount: number | null };
/** "Équipement : 2 000 000" lines → items; a line without an amount stays a plain item. */
export function parseUseOfFunds(text: string): UseOfFunds[] {
  return text.split(/\n+/).map(l => l.trim()).filter(Boolean).slice(0, 12).map(l => {
    const m = l.match(/^(.*?)[\s:–—-]+([\d][\d\s.,\u00A0\u202F]*)\s*(f\s?cfa|fcfa|xof|xaf|[a-z]{3})?\s*$/i);
    if (m && m[1]!.trim()) { const n = toNumber(m[2]); if (n !== null && n > 0) return { label: m[1]!.trim().replace(/[:\s]+$/, ''), amount: n }; }
    return { label: l, amount: null };
  });
}

export type YearFigures = { year: number; revenue: number; grossProfit: number; fixedCosts: number; result: number };
/** Three-year projection from the owner's own hypotheses (not audited, not a forecast by Sankofa). */
export function projectFinancials(values: FundingValues): { years: YearFigures[]; breakEvenRevenue: number; fundingCoverage: number | null } {
  const r1 = toNumber(values['revenueY1']) ?? 0, g = (toNumber(values['growth']) ?? 0) / 100;
  const m = (toNumber(values['grossMargin']) ?? 0) / 100, f1 = toNumber(values['fixedCosts']) ?? 0;
  const fg = (toNumber(values['fixedGrowth']) ?? 5) / 100;
  const years = [1, 2, 3].map(year => {
    const revenue = Math.round(r1 * (1 + g) ** (year - 1));
    const fixedCosts = Math.round(f1 * (1 + fg) ** (year - 1));
    const grossProfit = Math.round(revenue * m);
    return { year, revenue, grossProfit, fixedCosts, result: grossProfit - fixedCosts };
  });
  const need = toNumber(values['amountNeeded']), own = toNumber(values['ownContribution']) ?? 0;
  return { years, breakEvenRevenue: m > 0 ? Math.round(f1 / m) : 0, fundingCoverage: need ? Math.round((own / (need + own)) * 100) : null };
}

/** 12500000 → "12 500 000" (plain spaces so every PDF font can print it). */
export function groupDigits(n: number): string {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return n < 0 ? `-${s}` : s;
}
export const currencyLabel = (code?: string) => !code || code === 'XOF' || code === 'XAF' ? 'FCFA' : code;
export const fmtMoney = (n: number, currency?: string) => `${groupDigits(n)} ${currencyLabel(currency)}`;

/** Headings printed in the documents, per document language. */
export type DocText = Record<'part' | 'summary' | 'project' | 'problem' | 'solution' | 'offer' | 'market' | 'customers' | 'marketSize' | 'competition' | 'competitors' | 'advantage' | 'model' | 'channels' | 'team' | 'employees' | 'financials' | 'year' | 'revenue' | 'grossProfit' | 'fixed' | 'result' | 'breakEven' | 'lastRevenue' | 'funding' | 'amount' | 'type' | 'use' | 'own' | 'contact' | 'stage' | 'country' | 'activity' | 'legalForm' | 'keyFacts' | 'keyFigures' | 'opportunity' | 'why' | 'confidential' | 'sector' | 'thanks' | 'hypotheses' | 'disclaimer' | 'preparedOn' | 'margin', string>;
export const DOC_TEXT: Record<FundingLang, DocText> = {
  fr: { part: 'PARTIE', summary: 'Résumé', project: 'Le projet', problem: 'Le problème', solution: 'La solution', offer: 'Produits et services', market: 'Marché et clients', customers: 'Clients visés', marketSize: 'Taille du marché', competition: 'Concurrence et avantage', competitors: 'Concurrents', advantage: 'Notre différence', model: 'Modèle économique et ventes', channels: 'Canaux de vente', team: 'Équipe', employees: 'Employés', financials: 'Prévisions financières', year: 'Année', revenue: 'Chiffre d’affaires', grossProfit: 'Marge brute', fixed: 'Charges fixes', result: 'Résultat avant impôts', breakEven: 'Chiffre d’affaires d’équilibre', lastRevenue: 'Chiffre d’affaires des 12 derniers mois', funding: 'Besoin de financement', amount: 'Montant recherché', type: 'Type', use: 'Utilisation des fonds', own: 'Apport du dirigeant', contact: 'Contact', stage: 'Stade', country: 'Pays', activity: 'Activité', legalForm: 'Forme juridique', keyFacts: 'En bref', keyFigures: 'Chiffres clés', opportunity: 'L’opportunité', why: 'Pourquoi investir', confidential: 'Projet confidentiel', sector: 'Secteur', thanks: 'Merci', hypotheses: 'Hypothèses du dirigeant, non auditées.', disclaimer: 'Document préparé par le dirigeant avec SANKOFA ONE à partir de ses propres informations. Les prévisions sont des hypothèses non auditées. Ce document ne constitue ni une offre de titres, ni une promesse ou une garantie de financement.', preparedOn: 'Préparé le', margin: 'Marge brute' },
  en: { part: 'PART', summary: 'Executive summary', project: 'The project', problem: 'The problem', solution: 'The solution', offer: 'Products and services', market: 'Market and customers', customers: 'Target customers', marketSize: 'Market size', competition: 'Competition and edge', competitors: 'Competitors', advantage: 'Our edge', model: 'Business model and sales', channels: 'Sales channels', team: 'Team', employees: 'Employees', financials: 'Financial projections', year: 'Year', revenue: 'Revenue', grossProfit: 'Gross profit', fixed: 'Fixed costs', result: 'Profit before tax', breakEven: 'Break-even revenue', lastRevenue: 'Revenue over the last 12 months', funding: 'Funding request', amount: 'Amount sought', type: 'Type', use: 'Use of funds', own: 'Founder contribution', contact: 'Contact', stage: 'Stage', country: 'Country', activity: 'Activity', legalForm: 'Legal form', keyFacts: 'At a glance', keyFigures: 'Key figures', opportunity: 'The opportunity', why: 'Why invest', confidential: 'Confidential project', sector: 'Sector', thanks: 'Thank you', hypotheses: 'Founder assumptions, unaudited.', disclaimer: 'Document prepared by the founder with SANKOFA ONE from their own information. Projections are unaudited assumptions. This document is neither an offer of securities nor a promise or guarantee of funding.', preparedOn: 'Prepared on', margin: 'Gross margin' },
  pt: { part: 'PARTE', summary: 'Resumo', project: 'O projeto', problem: 'O problema', solution: 'A solução', offer: 'Produtos e serviços', market: 'Mercado e clientes', customers: 'Clientes-alvo', marketSize: 'Dimensão do mercado', competition: 'Concorrência e vantagem', competitors: 'Concorrentes', advantage: 'A nossa diferença', model: 'Modelo de negócio e vendas', channels: 'Canais de venda', team: 'Equipa', employees: 'Trabalhadores', financials: 'Previsões financeiras', year: 'Ano', revenue: 'Volume de negócios', grossProfit: 'Margem bruta', fixed: 'Custos fixos', result: 'Resultado antes de impostos', breakEven: 'Volume de negócios de equilíbrio', lastRevenue: 'Volume de negócios dos últimos 12 meses', funding: 'Necessidade de financiamento', amount: 'Montante procurado', type: 'Tipo', use: 'Utilização dos fundos', own: 'Contribuição do promotor', contact: 'Contacto', stage: 'Fase', country: 'País', activity: 'Atividade', legalForm: 'Forma jurídica', keyFacts: 'Em resumo', keyFigures: 'Números-chave', opportunity: 'A oportunidade', why: 'Porquê investir', confidential: 'Projeto confidencial', sector: 'Setor', thanks: 'Obrigado', hypotheses: 'Hipóteses do promotor, não auditadas.', disclaimer: 'Documento preparado pelo promotor com a SANKOFA ONE a partir das suas próprias informações. As previsões são hipóteses não auditadas. Este documento não constitui uma oferta de títulos nem uma promessa ou garantia de financiamento.', preparedOn: 'Preparado em', margin: 'Margem bruta' },
  es: { part: 'PARTE', summary: 'Resumen', project: 'El proyecto', problem: 'El problema', solution: 'La solución', offer: 'Productos y servicios', market: 'Mercado y clientes', customers: 'Clientes objetivo', marketSize: 'Tamaño del mercado', competition: 'Competencia y ventaja', competitors: 'Competidores', advantage: 'Nuestra diferencia', model: 'Modelo de negocio y ventas', channels: 'Canales de venta', team: 'Equipo', employees: 'Empleados', financials: 'Previsiones financieras', year: 'Año', revenue: 'Facturación', grossProfit: 'Margen bruto', fixed: 'Costes fijos', result: 'Resultado antes de impuestos', breakEven: 'Facturación de equilibrio', lastRevenue: 'Facturación de los últimos 12 meses', funding: 'Necesidad de financiación', amount: 'Importe buscado', type: 'Tipo', use: 'Uso de los fondos', own: 'Aportación del promotor', contact: 'Contacto', stage: 'Etapa', country: 'País', activity: 'Actividad', legalForm: 'Forma jurídica', keyFacts: 'En resumen', keyFigures: 'Cifras clave', opportunity: 'La oportunidad', why: 'Por qué invertir', confidential: 'Proyecto confidencial', sector: 'Sector', thanks: 'Gracias', hypotheses: 'Hipótesis del promotor, no auditadas.', disclaimer: 'Documento preparado por el promotor con SANKOFA ONE a partir de su propia información. Las previsiones son hipótesis no auditadas. Este documento no constituye una oferta de valores ni una promesa o garantía de financiación.', preparedOn: 'Preparado el', margin: 'Margen bruto' },
};
export const OPTION_TEXT: Record<FundingLang, Record<string, string>> = {
  fr: { IDEA: 'Idée', LAUNCH: 'Démarrage', ACTIVE: 'En activité', GROWTH: 'En croissance', LOAN: 'Prêt bancaire', EQUITY: 'Entrée d’investisseurs au capital', GRANT: 'Subvention', MIXED: 'Plusieurs sources' },
  en: { IDEA: 'Idea', LAUNCH: 'Launch', ACTIVE: 'Operating', GROWTH: 'Growing', LOAN: 'Bank loan', EQUITY: 'Equity investment', GRANT: 'Grant', MIXED: 'Several sources' },
  pt: { IDEA: 'Ideia', LAUNCH: 'Arranque', ACTIVE: 'Em atividade', GROWTH: 'Em crescimento', LOAN: 'Empréstimo bancário', EQUITY: 'Entrada de investidores no capital', GRANT: 'Subvenção', MIXED: 'Várias fontes' },
  es: { IDEA: 'Idea', LAUNCH: 'Arranque', ACTIVE: 'En actividad', GROWTH: 'En crecimiento', LOAN: 'Préstamo bancario', EQUITY: 'Entrada de inversores en el capital', GRANT: 'Subvención', MIXED: 'Varias fuentes' },
};
/** Document language that follows the country's official language when it is supported. */
export const defaultFundingLang = (officialLang?: string): FundingLang => (['en', 'pt', 'es'].includes(officialLang ?? '') ? officialLang as FundingLang : 'fr');
