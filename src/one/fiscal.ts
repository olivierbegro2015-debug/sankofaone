// Browser-safe, versioned automatic tax calendar. Deadlines are preparatory reminders, not official notices;
// every rule cites its source and whether a tax professional has confirmed it.
import { countryPack } from './countries';

export const FISCAL_RULESET_VERSION = 'AFR-FISCAL-2026-1';

type Freq = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
export type FiscalRule = {
  id: string; title: string; authority: string; source: string; freq: Freq;
  day: number; month?: number; // ANNUAL uses month (1-12)
  appliesTo: 'ALL' | 'COMPANY' | 'EI'; confirmed: boolean;
};

const COMPANY_FORMS = ['SARL', 'SARLU', 'SAS', 'SASU', 'SA'];

/** Shared OHADA rule: annual SYSCOHADA financial statements approved within 6 months of closing (AUSCGIE). */
const OHADA_RULES: FiscalRule[] = [
  { id: 'OHADA-EF', title: 'États financiers annuels SYSCOHADA (approbation et dépôt)', authority: 'Assemblée des associés / greffe', source: 'AUSCGIE art. 140 ; AUDCIF (SYSCOHADA révisé)', freq: 'ANNUAL', month: 6, day: 30, appliesTo: 'COMPANY', confirmed: false },
];

const NATIONAL_RULES: Record<string, FiscalRule[]> = {
  CI: [
    { id: 'CI-MENS', title: 'Déclaration et paiement mensuels : TVA, ITS, retenues à la source', authority: 'DGI Côte d’Ivoire (e-impots.gouv.ci)', source: 'Code général des impôts CI', freq: 'MONTHLY', day: 15, appliesTo: 'COMPANY', confirmed: false },
    { id: 'CI-CNPS', title: 'Cotisations sociales CNPS (si salariés)', authority: 'CNPS Côte d’Ivoire', source: 'Code de prévoyance sociale CI', freq: 'MONTHLY', day: 15, appliesTo: 'ALL', confirmed: false },
    { id: 'CI-TEE', title: 'Taxe d’État de l’entreprenant : versement trimestriel', authority: 'DGI Côte d’Ivoire', source: 'Annexe fiscale 2021 (régime de l’entreprenant)', freq: 'QUARTERLY', day: 15, appliesTo: 'EI', confirmed: false },
    { id: 'CI-DSF', title: 'Déclaration statistique et fiscale (DSF) annuelle', authority: 'DGI Côte d’Ivoire', source: 'Code général des impôts CI', freq: 'ANNUAL', month: 6, day: 30, appliesTo: 'COMPANY', confirmed: false },
  ],
  SN: [
    { id: 'SN-MENS', title: 'Déclaration et paiement mensuels : TVA, IR sur salaires, retenues', authority: 'DGID Sénégal (etax)', source: 'Code général des impôts SN', freq: 'MONTHLY', day: 15, appliesTo: 'COMPANY', confirmed: false },
  ],
};

export type FiscalDeadline = { key: string; ruleId: string; title: string; dueDate: string; authority: string; source: string; confirmed: boolean };

/** True when the country has at least one automatic rule. */
export const hasFiscalCalendar = (country: string) => fiscalRules(country, 'SARL').length > 0;

export function fiscalRules(country: string, legalForm: string): FiscalRule[] {
  const pack = countryPack(country); if (!pack) return [];
  const isCompany = COMPANY_FORMS.includes(legalForm);
  const rules = [...(pack.ohada && !NATIONAL_RULES[country]?.some(r => r.freq === 'ANNUAL') ? OHADA_RULES : []), ...(NATIONAL_RULES[country] ?? [])];
  return rules.filter(r => r.appliesTo === 'ALL' || (r.appliesTo === 'COMPANY') === isCompany);
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Deadlines falling between `from` (inclusive) and `months` months later. Keys are stable for deduplication. */
export function fiscalDeadlines(country: string, legalForm: string, from: Date, months = 3): FiscalDeadline[] {
  const start = iso(from.getUTCFullYear(), from.getUTCMonth() + 1, from.getUTCDate());
  const endD = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, from.getUTCDate()));
  const end = iso(endD.getUTCFullYear(), endD.getUTCMonth() + 1, endD.getUTCDate());
  const out: FiscalDeadline[] = [];
  for (const r of fiscalRules(country, legalForm)) {
    for (let i = 0; i <= months; i++) {
      const y = from.getUTCFullYear() + Math.floor((from.getUTCMonth() + i) / 12); const m = ((from.getUTCMonth() + i) % 12) + 1;
      if (r.freq === 'QUARTERLY' && ![1, 4, 7, 10].includes(m)) continue;
      if (r.freq === 'ANNUAL' && m !== r.month) continue;
      const due = iso(y, m, r.day);
      if (due < start || due > end) continue;
      const period = r.freq === 'MONTHLY' ? `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}` : r.freq === 'QUARTERLY' ? `${m === 1 ? y - 1 : y}-T${m === 1 ? 4 : (m - 1) / 3}` : `${y - 1}`;
      out.push({ key: `AUTO:${r.id}:${period}`, ruleId: r.id, title: `${r.title} — période ${period}`, dueDate: due, authority: r.authority, source: r.source, confirmed: r.confirmed });
    }
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Days before the due date when owners are reminded. */
export const REMINDER_DAYS = [15, 7, 1] as const;

/** Échéance automatique non confirmée par une source officielle : toujours présentée comme « à confirmer ». */
export function deadlineToConfirm(data: Record<string, unknown> | null | undefined) {
  const d = data ?? {};
  return d['confirmed'] === false || (d['automatic'] === true && d['confirmed'] !== true);
}
/** Texte du rappel d'échéance : jamais présenté comme une obligation certaine tant que la règle n'est pas confirmée. */
export function fiscalReminderBody(title: string, date: string, toConfirm: boolean) {
  return toConfirm ? `Échéance indicative, à confirmer avec l’administration fiscale : ${title} avant le ${date}.` : `${title} — à déclarer avant le ${date}.`;
}
