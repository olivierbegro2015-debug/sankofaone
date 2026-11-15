// F10 Trajectoire : préparer un dossier de financement à partir des données de l'espace.
// Browser-safe and deterministic. The level only says which papers and records are present:
// it is never a credit decision, a solvency rating or an official bank score.
import { deadlines, monthlyRevenue, receivables } from './insights';
import type { DocumentItem, LedgerEntry, RecordItem } from './types';

export const TRAJECTOIRE_VERSION = 'TRAJECTOIRE-2026-11-15.1';

export type FinanceArea = 'legal' | 'accounting' | 'flows' | 'evidence' | 'tax' | 'guarantees';
export const AREA_LABEL: Record<FinanceArea, string> = {
  legal: 'Existence légale', accounting: 'Comptabilité', flows: 'Ventes et encaissements',
  evidence: 'Justificatifs', tax: 'Situation fiscale', guarantees: 'Garanties',
};
export type Horizon = 30 | 60 | 90;
export type FixTarget = 'create' | 'documents' | 'ledger' | 'invoices' | 'obligations' | 'guarantee';
export interface Criterion { id: string; area: FinanceArea; label: string; met: boolean; rule: string; fix: string; horizon: Horizon; target: FixTarget; declared?: boolean }
export type ReadinessLevel = 'START' | 'BUILDING' | 'PRESENTABLE';
export const LEVEL_LABEL: Record<ReadinessLevel, string> = { START: 'À démarrer', BUILDING: 'En construction', PRESENTABLE: 'Dossier présentable' };
export const NOT_A_CREDIT_DECISION = 'Ce niveau dit seulement si tes papiers sont prêts. Ce n’est ni une décision de crédit ni une note de banque.';

export interface TrajectoireInput { records: RecordItem[]; documents: DocumentItem[]; journal: LedgerEntry[]; guaranteeDeclared?: boolean }

const hasCategory = (docs: DocumentItem[], cats: string[]) => docs.some(d => cats.includes(d.category));
const monthKey = (d: Date, back: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 7);

/** Six areas of the F10 checklist; each criterion names its rule and how to fix it. */
export function financeChecklist(input: TrajectoireInput, now = new Date()): Criterion[] {
  const { records, documents, journal } = input;
  const months3 = [1, 2, 3].map(b => monthKey(now, b));
  const keptMonths = new Set(journal.map(e => String(e.date || e.createdAt).slice(0, 7)));
  const sales = monthlyRevenue(records, now).slice(-6).filter(m => m.total > 0).length;
  const rec = receivables(records, now);
  const overdueTax = deadlines(records, now).filter(d => d.overdue).length;
  return [
    { id: 'legal-proof', area: 'legal', label: 'Entreprise immatriculée', met: records.some(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED'),
      rule: 'Une preuve officielle d’immatriculation est enregistrée.', fix: 'Termine la création de ton entreprise.', horizon: 90, target: 'create' },
    { id: 'legal-acts', area: 'legal', label: 'Statuts ou acte de création rangés', met: hasCategory(documents, ['Juridique']),
      rule: 'Au moins un document juridique est dans « Mes dossiers ».', fix: 'Range tes statuts ou ton acte de création.', horizon: 30, target: 'documents' },
    { id: 'acc-3months', area: 'accounting', label: 'Comptes tenus les 3 derniers mois', met: months3.every(m => keptMonths.has(m)),
      rule: 'Au moins une écriture dans chacun des 3 derniers mois complets.', fix: 'Note tes entrées et sorties chaque mois.', horizon: 90, target: 'ledger' },
    { id: 'acc-docs', area: 'accounting', label: 'Pièces comptables rangées', met: hasCategory(documents, ['Financier', 'Comptabilité']) || journal.some(e => Boolean(e.documentId)),
      rule: 'Un relevé, un bilan ou une pièce jointe à une écriture existe.', fix: 'Ajoute tes relevés bancaires ou ton dernier bilan.', horizon: 30, target: 'documents' },
    { id: 'flows-sales', area: 'flows', label: 'Ventes régulières', met: sales >= 3,
      rule: 'Des factures dans au moins 3 des 6 derniers mois.', fix: 'Fais tes factures dans Sankofa One.', horizon: 90, target: 'invoices' },
    { id: 'flows-unpaid', area: 'flows', label: 'Peu d’impayés en retard', met: rec.total > 0 ? rec.overdueTotal <= rec.total * 0.3 : sales > 0,
      rule: 'Les factures impayées en retard font au plus 30 % de ce qui reste à encaisser.', fix: 'Relance tes clients en retard.', horizon: 30, target: 'invoices' },
    { id: 'evidence-id', area: 'evidence', label: 'Pièce d’identité du dirigeant', met: hasCategory(documents, ['Identité']),
      rule: 'Une pièce d’identité est dans « Mes dossiers ».', fix: 'Ajoute ta CNI ou ton passeport.', horizon: 30, target: 'documents' },
    { id: 'tax-ontime', area: 'tax', label: 'Aucune déclaration en retard', met: overdueTax === 0,
      rule: 'Aucune échéance fiscale ou sociale dépassée.', fix: 'Règle les échéances en retard.', horizon: 30, target: 'obligations' },
    { id: 'tax-docs', area: 'tax', label: 'Papiers fiscaux rangés', met: hasCategory(documents, ['Fiscal']),
      rule: 'Une déclaration, une attestation ou un avis fiscal est rangé.', fix: 'Range ta dernière déclaration ou attestation fiscale.', horizon: 60, target: 'documents' },
    { id: 'guarantee', area: 'guarantees', label: 'Apport ou garantie identifiés', met: Boolean(input.guaranteeDeclared), declared: true,
      rule: 'Tu indiques toi-même avoir un apport, une caution ou un bien à proposer.', fix: 'Indique ton apport ou ta garantie.', horizon: 60, target: 'guarantee' },
  ];
}

/** Explicit level: share of criteria met, and "présentable" only with the official registration. */
export function readinessLevel(items: Criterion[]): { level: ReadinessLevel; met: number; total: number } {
  const met = items.filter(i => i.met).length, total = items.length;
  const ratio = total ? met / total : 0;
  const registered = items.find(i => i.id === 'legal-proof')?.met ?? false;
  const level: ReadinessLevel = ratio >= 0.75 && registered ? 'PRESENTABLE' : ratio >= 0.4 ? 'BUILDING' : 'START';
  return { level, met, total };
}

/** 30/60/90-day plan: every missing criterion lands in its horizon, in checklist order. */
export function actionPlan(items: Criterion[]): { days: Horizon; actions: Criterion[] }[] {
  return ([30, 60, 90] as Horizon[]).map(days => ({ days, actions: items.filter(i => !i.met && i.horizon === days) })).filter(p => p.actions.length);
}
