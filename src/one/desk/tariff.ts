// Guichet numérique V6.1 : frais selon la convention. The agency proposes a grid, a global Legalis Africa admin
// validates it; each dossier keeps a snapshot of its charges (one per fee type and payer), so nothing is billed twice.
import { PAYABLE } from '../payments';

export const FEE_TYPES = ['SERVICE', 'DOCUMENTS', 'OFFICIAL'] as const;
export type FeeType = (typeof FEE_TYPES)[number];
export const FEE_LABELS: Record<FeeType, string> = {
  SERVICE: 'Honoraires SANKOFA ONE', DOCUMENTS: 'Coûts des documents', OFFICIAL: 'Frais officiels de l’administration',
};
export const PAY_MODES = ['ENTREPRENEUR', 'AGENCY', 'MIXED', 'FREE'] as const;
export type PayMode = (typeof PAY_MODES)[number];
export const payModeLabel = (m: PayMode, agency: string) => ({
  ENTREPRENEUR: 'L’entrepreneur paie', AGENCY: `${agency} paie`, MIXED: `Financement mixte (${agency} + entrepreneur)`, FREE: 'Gratuité prévue par la convention',
})[m];
export const MAX_FEE = 5_000_000;

export type TariffLine = { type: FeeType; amount: number; agency: number; waived: number };
export type Tariff = { mode: PayMode; lines: TariffLine[] };
const int = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_FEE;

/** First error of a proposed grid, or ''. */
export function tariffError(t: { mode: unknown; lines: unknown }): string {
  if (!(PAY_MODES as readonly string[]).includes(String(t.mode))) return 'Choisis qui paie.';
  if (!Array.isArray(t.lines) || !t.lines.length || t.lines.length > FEE_TYPES.length) return 'Ajoute les frais de la grille.';
  const seen = new Set<string>();
  let agency = 0, entrepreneur = 0, waived = 0;
  for (const l of t.lines as TariffLine[]) {
    if (!l || !(FEE_TYPES as readonly string[]).includes(l.type) || seen.has(l.type)) return 'Chaque type de frais apparaît une seule fois.';
    seen.add(l.type);
    if (!int(l.amount) || !int(l.agency) || !int(l.waived)) return `Les montants sont des nombres entiers entre 0 et ${MAX_FEE.toLocaleString('fr-FR')}.`;
    if (l.agency + l.waived > l.amount) return 'La part prise en charge ne peut pas dépasser le montant.';
    agency += l.agency; waived += l.waived; entrepreneur += l.amount - l.agency - l.waived;
    if (t.mode !== 'FREE' && l.waived) return 'Seule la gratuité prévue par la convention exonère des frais.';
    if (t.mode === 'FREE' && l.waived && l.waived !== l.amount) return 'En gratuité, un frais est exonéré en entier ou pas du tout.';
    if (t.mode === 'ENTREPRENEUR' && l.agency) return 'Quand l’entrepreneur paie, la part de l’agence est 0.';
    if (t.mode === 'AGENCY' && l.agency !== l.amount) return 'Quand l’agence paie, elle prend tout le montant de chaque frais.';
    if (t.mode === 'FREE' && l.agency) return 'En gratuité, l’agence ne paie rien : choisis le financement mixte si elle paie une part.';
  }
  if (!seen.has('SERVICE')) return 'La grille doit contenir les honoraires SANKOFA ONE.';
  if (t.mode === 'MIXED' && !(agency > 0 && entrepreneur > 0)) return 'En financement mixte, l’agence et l’entrepreneur paient chacun une part.';
  if (t.mode === 'FREE' && !waived) return 'En gratuité, indique au moins un frais exonéré.';
  return '';
}

/** Without a validated convention: the entrepreneur pays the public price list (never an old promotional price). */
export const defaultTariff = (): Tariff => ({ mode: 'ENTREPRENEUR', lines: [{ type: 'SERVICE', amount: PAYABLE.FORMALISATION.amount, agency: 0, waived: 0 }] });

export type ChargeDraft = { type: FeeType; payer: 'ENTREPRENEUR' | 'AGENCY'; amount: number; status: 'DUE' | 'WAIVED' };
/** Charges of one dossier from a grid (at most one per fee type and payer). */
export function chargesFor(t: Tariff): ChargeDraft[] {
  const out: ChargeDraft[] = [];
  for (const l of t.lines) {
    const own = l.amount - l.agency - l.waived;
    if (own > 0) out.push({ type: l.type, payer: 'ENTREPRENEUR', amount: own, status: 'DUE' });
    if (l.agency > 0) out.push({ type: l.type, payer: 'AGENCY', amount: l.agency, status: 'DUE' });
    if (l.waived > 0) out.push({ type: l.type, payer: 'ENTREPRENEUR', amount: l.waived, status: 'WAIVED' });
  }
  return out;
}
export function tariffTotals(t: Tariff) {
  return t.lines.reduce((a, l) => ({ entrepreneur: a.entrepreneur + l.amount - l.agency - l.waived, agency: a.agency + l.agency, waived: a.waived + l.waived }), { entrepreneur: 0, agency: 0, waived: 0 });
}
export type ChargeRow = { payer: 'ENTREPRENEUR' | 'AGENCY'; amount: number; status: 'DUE' | 'PAID' | 'WAIVED' };
export const entrepreneurDue = (rows: readonly ChargeRow[]) => rows.filter(c => c.payer === 'ENTREPRENEUR' && c.status === 'DUE').reduce((s, c) => s + c.amount, 0);
export const settlementRefError = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9 /._-]{1,79}$/.test(v.trim()) ? '' : 'Écris la référence du règlement (facture ou virement, 2 à 80 caractères).';

/** A settlement is recorded only for exactly the charges shown on screen: same number, same total. */
export function settlementMatches(dueAmounts: readonly number[], expectedCount: unknown, expectedAmount: unknown): boolean {
  return dueAmounts.length > 0 && expectedCount === dueAmounts.length && expectedAmount === dueAmounts.reduce((s, a) => s + a, 0);
}
