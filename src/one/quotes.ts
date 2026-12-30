// Browser-safe quote rules (cahier « Offres et Wave », 30 déc. 2026). The server and the database apply the same
// rules: a form without a validated price is never charged a generic fee; it is paid only from an accepted quote.
import { OSC_CATEGORIES, type OscCategory } from './osc';

/** Forms whose price is a published fee (FORMALIZATION_FEES + EI). ENTREPRENANT is never charged. */
export const PRICED_FORMS = ['EI', 'SARL', 'SARLU', 'SAS', 'SASU', 'GIE', 'SCOOPS', 'COOP-CA', 'SA', 'SUCCURSALE', 'BUREAU_REP', 'FILIALE_ETR'] as const;
export const quoteRequiredForm = (legalForm: string | null | undefined): boolean => {
  const f = String(legalForm ?? '').toUpperCase();
  return f !== 'ENTREPRENANT' && !(PRICED_FORMS as readonly string[]).includes(f);
};

/** Honoraires minimum par type d'association ou d'OSC, validés par Olivier le 30 déc. 2026 (FCFA). */
export const OSC_MINIMUM_FEES: Record<OscCategory, number> = {
  association: 200_000, ong_nationale: 300_000, representation_etrangere: 500_000, culte_exclusif: 250_000,
  culte_mixte: 300_000, congregation: 350_000, reseau: 300_000, federation: 350_000, plateforme: 300_000,
  confederation: 450_000, fondation_rup: 600_000, fondation_entreprise: 500_000,
};
export const OSC_FLOOR = Math.min(...Object.values(OSC_MINIMUM_FEES));
const OSC_FORMS = ['ASSOCIATION', 'ONG', 'FONDATION'];
export const isOscForm = (legalForm: string | null | undefined) => OSC_FORMS.includes(String(legalForm ?? '').toUpperCase());

/** Categories that can be chosen for a legal form: a foundation stays a foundation, the others are OSC. */
export function oscCategoriesFor(legalForm: string): OscCategory[] {
  const f = legalForm.toUpperCase();
  const all = Object.keys(OSC_CATEGORIES) as OscCategory[];
  if (f === 'FONDATION') return ['fondation_entreprise', 'fondation_rup'];
  if (f === 'ONG') return ['ong_nationale', 'representation_etrangere'];
  if (f === 'ASSOCIATION') return all.filter(c => !c.startsWith('fondation_') && c !== 'ong_nationale');
  return [];
}

/** Protected minimum of a quote; 0 when no price was validated (SCI and other forms). */
export function quoteFloor(legalForm: string, category?: string | null): number {
  if (!isOscForm(legalForm)) return 0;
  const allowed = oscCategoriesFor(legalForm);
  const c = category && (allowed as string[]).includes(category) ? (category as OscCategory) : allowed[0]!;
  return OSC_MINIMUM_FEES[c];
}

export const QUOTE_VALID_DAYS = 15;
export const QUOTE_MAX_AMOUNT = 100_000_000;
/** Short reference the client keeps (derived from the request id, so a retry keeps it). */
export const quoteReference = (requestId: string) => `DEV-${requestId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;

/** A quote can be paid only if it is the current version, unexpired and not below its minimum. */
export function quoteExpired(validUntil: string | null | undefined, today = new Date().toISOString().slice(0, 10)): boolean {
  return !validUntil || validUntil < today;
}

/** Staff amount check: whole francs, never below the protected minimum. Returns an error message or null. */
export function quoteAmountError(amount: number, floor: number): string | null {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > QUOTE_MAX_AMOUNT) return 'Montant : un nombre entier de FCFA.';
  if (amount < floor) return `Le montant ne peut pas être inférieur au minimum de ${floor.toLocaleString('fr-FR')} FCFA.`;
  return null;
}
