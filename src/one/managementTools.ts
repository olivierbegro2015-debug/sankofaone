// Saved management tools (F20, F21/F22, F24, F25, F26, F29) and PNRI CI follow-up (008, 055/056, 060/061, 083/084, 088, 091/092, 094–096).
// Browser-safe, deterministic and indicative: nothing here is an official filing, a certificate or a diploma.
import { z } from 'zod';
import { cnpsCi, itsCi } from './gestionTools';

export const MANAGEMENT_TOOLS = ['bank_rec', 'payslips', 'stock_moves', 'purchase_orders', 'leaves', 'crm_followups', 'pnri_followup'] as const;
export type ManagementTool = typeof MANAGEMENT_TOOLS[number];
const cell = z.union([z.string().max(2000), z.number().finite().min(-1e12).max(1e12), z.boolean(), z.null()]);
export const managementDataSchema = z.object({
  items: z.array(z.record(z.string().max(40), cell)).max(500),
  meta: z.record(z.string().max(40), cell).optional(),
}).strict();
export type ManagementData = z.infer<typeof managementDataSchema>;
export type Item = ManagementData['items'][number];
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
const DAY = 864e5;
const dayOf = (s: unknown) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + 'T00:00:00Z') : NaN);

/** F20 — applies stock movements in date order; an exit above the available quantity is refused, never stored as negative stock. */
// STO-02 (cahier du 17 décembre) : un retour défectueux est bien en magasin mais pas disponible à la vente ;
// `stock` = disponible, `defective` = à part. La correction commerciale (avoir) reste dans les factures.
export type StockMove = { item: string; kind: 'IN' | 'OUT' | 'COUNT' | 'RETURN' | 'RETURN_DEFECT' | 'DISCARD'; qty: number; date: string };
export function applyStockMoves(moves: StockMove[]) {
  const stock: Record<string, number> = {}; const defective: Record<string, number> = {}; const refused: StockMove[] = []; const gaps: { item: string; expected: number; counted: number }[] = [];
  for (const m of [...moves].sort((a, b) => a.date.localeCompare(b.date))) {
    const q = Math.max(0, Math.round(num(m.qty))); const have = stock[m.item] ?? 0;
    if (m.kind === 'IN' || m.kind === 'RETURN') stock[m.item] = have + q;
    else if (m.kind === 'OUT') { if (q > have) refused.push(m); else stock[m.item] = have - q; }
    else if (m.kind === 'RETURN_DEFECT') { stock[m.item] = have; defective[m.item] = (defective[m.item] ?? 0) + q; }
    else if (m.kind === 'DISCARD') { const bad = defective[m.item] ?? 0; if (q > bad) refused.push(m); else defective[m.item] = bad - q; }
    else { if (q !== have) gaps.push({ item: m.item, expected: have, counted: q }); stock[m.item] = q; }
  }
  return { stock, defective, refused, gaps };
}

/** F24 — purchase orders: ordered → received → paid; overdue when the payment date has passed and it is not paid. */
export function purchaseStatus(items: Item[], now = Date.now()) {
  return items.map(i => {
    const due = dayOf(i['dueDate']); const stage = String(i['stage'] ?? 'ORDERED');
    return { supplier: String(i['supplier'] ?? ''), amount: num(i['amount']), stage, overdue: stage !== 'PAID' && Number.isFinite(due) && due < now };
  });
}

/** F25 — paid leave: 2.2 working days per month of service (Code du travail CI, art. 25.1), minus days taken. Indicative. */
export const LEAVE_DAYS_PER_MONTH = 2.2;
export function leaveBalance(monthsWorked: number, daysTaken: number) {
  const earned = Math.round(Math.max(0, num(monthsWorked)) * LEAVE_DAYS_PER_MONTH * 10) / 10;
  return { earned, taken: Math.max(0, num(daysTaken)), left: Math.round((earned - Math.max(0, num(daysTaken))) * 10) / 10 };
}

/** F29 — client follow-ups due today or late, oldest first. */
export function followupsDue(items: Item[], now = Date.now()) {
  return items.filter(i => i['done'] !== true && Number.isFinite(dayOf(i['next'])) && dayOf(i['next']) <= now)
    .sort((a, b) => dayOf(a['next']) - dayOf(b['next'])).map(i => ({ name: String(i['name'] ?? ''), next: String(i['next']), late: Math.floor((now - dayOf(i['next'])) / DAY) }));
}

/** F26 — full payslip (Côte d'Ivoire): taxable base = salary + taxable bonuses; non-taxable allowances are added to net only. */
export type PayslipInput = { employee: string; month: string; base: number; bonuses: number; allowances: number; parts: number; atRate?: number; expat?: boolean };
/** CGI CI art. 143 and 146: employer tax on salaries 1.2 % (local) or 10.4 % (expatriate); FDFP apprenticeship 0.4 % and continuing training 1.2 %, on taxable gross. */
export const CI_EMPLOYER_TAX = { local: 0.012, expat: 0.104, apprenticeship: 0.004, training: 0.012 } as const;
export function payslip(p: PayslipInput) {
  const gross = Math.max(0, Math.round(num(p.base))) + Math.max(0, Math.round(num(p.bonuses)));
  const cnps = cnpsCi(gross, p.atRate ?? 0.02); const its = itsCi(gross, p.parts);
  const allowances = Math.max(0, Math.round(num(p.allowances)));
  const cmu = gross > 0 ? 500 : 0; // CMU: 1 000 FCFA per person, 500 withheld from the employee and 500 paid by the employer
  const net = gross - cnps.employee - its.net - cmu + allowances;
  const employerTax = Math.round(gross * (p.expat ? CI_EMPLOYER_TAX.expat : CI_EMPLOYER_TAX.local));
  const apprenticeship = Math.round(gross * CI_EMPLOYER_TAX.apprenticeship), training = Math.round(gross * CI_EMPLOYER_TAX.training);
  return { employerTax, apprenticeship, training, gross, cnpsEmployee: cnps.employee, its: its.net, ricf: its.ricf, cmuEmployee: cmu, allowances, net, cnpsEmployer: cnps.employer, employerCost: gross + allowances + cnps.employer + cmu + employerTax + apprenticeship + training };
}

/** PNRI-008 — optional location: kept only with an explicit reason, rounded to about 100 m. */
export function roundLocation(lat: number, lng: number, reason: string) {
  if (!reason.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000, reason: reason.trim().slice(0, 200) };
}

/** PNRI-056/061 — months (YYYY-MM) from start to the previous month with no recorded contribution. */
export function missingContributionMonths(start: string, paid: string[], now = new Date()) {
  if (!/^\d{4}-\d{2}$/.test(start)) return [];
  const have = new Set(paid); const out: string[] = [];
  let [y, m] = start.split('-').map(Number) as [number, number];
  const endY = now.getUTCFullYear(), endM = now.getUTCMonth() + 1;
  while (y < endY || (y === endY && m < endM)) { const k = `${y}-${String(m).padStart(2, '0')}`; if (!have.has(k)) out.push(k); m++; if (m > 12) { m = 1; y++; } if (out.length > 120) break; }
  return out;
}

/** PNRI-088 — loan follow-up after financing: instalments due so far vs paid. */
/** Longest loan followed here (50 years): a pasted huge number must never freeze the page. */
export const MAX_LOAN_MONTHS = 600;
export function loanFollowup(firstDue: string, monthly: number, monthsAsked: number, paidCount: number, now = Date.now()) {
  const months = Math.min(MAX_LOAN_MONTHS, Math.max(0, Math.round(Number.isFinite(monthsAsked) ? monthsAsked : 0)));
  const f = dayOf(firstDue); if (!Number.isFinite(f) || months <= 0) return { due: 0, paid: Math.max(0, paidCount), late: 0, left: Math.max(0, months) };
  const d = new Date(f); let due = 0;
  for (let i = 0; i < months; i++) { const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, d.getUTCDate()); if (t <= now) due++; }
  const paid = Math.min(months, Math.max(0, Math.round(paidCount)));
  return { due, paid, late: Math.max(0, due - paid), left: months - paid, lateAmount: Math.max(0, due - paid) * Math.max(0, monthly) };
}

/** PNRI-091/092 — skills check: 70 % or more gives an internal follow-up attestation (not a diploma). */
export const QUIZ_PASS = 0.7;
export type Question = { q: string; options: string[]; answer: number };
export const PNRI_QUIZ: Question[] = [
  { q: 'Pourquoi séparer l’argent de la maison et l’argent du commerce ?', options: ['Pour savoir si le commerce gagne vraiment de l’argent', 'Pour payer moins d’impôts', 'Ce n’est pas utile'], answer: 0 },
  { q: 'La marge sur une pièce, c’est :', options: ['Le prix de vente', 'Le prix de vente moins ce que la pièce t’a coûté', 'Ce que tu as en caisse'], answer: 1 },
  { q: 'Quand faut-il recommander du stock ?', options: ['Quand il ne reste plus rien', 'Avant que le stock tombe sous ce que tu vends pendant le délai de livraison', 'Une fois par an'], answer: 1 },
  { q: 'Un crédit est raisonnable quand :', options: ['La mensualité tient dans ce qu’il te reste chaque mois', 'La banque l’accepte', 'Le montant est élevé'], answer: 0 },
  { q: 'Le RCCM, c’est :', options: ['Une aide de l’État', 'L’immatriculation officielle de l’entreprise', 'Une assurance'], answer: 1 },
];
export function quizScore(answers: (number | null)[], quiz = PNRI_QUIZ) {
  const good = quiz.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
  return { good, total: quiz.length, passed: good / quiz.length >= QUIZ_PASS };
}

/** PNRI-094/095/096 — targeted tracks: the same 9 steps, with the steps to open first and the points to check. */
export const PNRI_TRACKS = {
  FEMMES: { label: 'Femmes entrepreneures', first: [1, 6, 8], points: ['Séparer ton argent personnel de celui du commerce', 'Demander les programmes réservés aux femmes auprès de ton guichet ou de ta microfinance (conditions propres à chaque programme)', 'Protéger ta famille avec la CMU'] },
  JEUNES: { label: 'Jeunes entrepreneurs', first: [2, 4, 8], points: ['Vérifier si ta Carte Jeunes donne droit à une remise sur SANKOFA ONE', 'Commencer par une forme simple (entreprenant ou EI)', 'Préparer un petit plan de remboursement avant tout crédit'] },
  ARTISANS: { label: 'Artisans et coopératives', first: [4, 6, 9], points: ['Regarder la coopérative simplifiée (SCOOPS) si vous travaillez à plusieurs', 'Calculer le coût de revient de chaque pièce', 'Tenir un stock des matières premières'] },
} as const;
export type PnriTrack = keyof typeof PNRI_TRACKS;
