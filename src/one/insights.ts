// Browser-safe, deterministic dashboard insights (maquettes tableau de bord, Fiscalis 360, My Business).
// The readiness score is an internal indicator, never an official compliance certification.
import type { DocumentItem, LedgerEntry, RecordItem } from './types';
import { deadlineToConfirm } from './fiscal';
import { accountingFramework } from './accountingFramework';

export const INSIGHTS_VERSION = 'SANKOFA-INSIGHTS-2026-1';
const OPEN = (s: string) => !['CLOSED', 'WON', 'LOST', 'REVOKED'].includes(s);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
/** Real figures only: an invoice counts once issued (validated), a journal entry once approved — never a draft. */
export const issuedInvoice = (r: RecordItem) => r.kind === 'invoices' && (r.status === 'APPROVED' || r.status === 'PAID');
export const postedEntry = (e: LedgerEntry) => e.status === 'APPROVED';

export interface Deadline { id: string; title: string; dueDate: string; status: string; overdue: boolean; daysLeft: number }

export function deadlines(records: RecordItem[], now = new Date()): Deadline[] {
  const today = dayKey(now);
  return records
    .filter(r => r.kind === 'obligations' && OPEN(r.status) && typeof r.data['dueDate'] === 'string' && /^\d{4}-\d{2}-\d{2}/.test(String(r.data['dueDate'])))
    .map(r => {
      const due = String(r.data['dueDate']).slice(0, 10);
      const daysLeft = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
      return { id: r.id, title: deadlineToConfirm(r.data) ? `${r.title} — à confirmer` : r.title, dueDate: due, status: r.status, overdue: daysLeft < 0, daysLeft };
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export interface ScorePart { label: string; points: number; max: number; done: boolean }

/** Readiness score out of 100: identity, formalization progress, legal documents, deadlines kept. */
export function readinessScore(records: RecordItem[], documents: DocumentItem[], now = new Date()): { score: number; parts: ScorePart[] } {
  const identity = documents.some(d => d.category === 'Identité');
  const legal = documents.some(d => d.category === 'Juridique');
  const forms = records.filter(r => r.kind === 'formalizations');
  const formPoints = forms.some(r => r.status === 'OFFICIAL_PROOF_RECORDED') ? 25
    : forms.some(r => ['APPROVED', 'DEPOSIT_REPORTED', 'PREPARED'].includes(r.status)) ? 15
    : forms.length ? 5 : 0;
  const dl = deadlines(records, now);
  const overdue = dl.filter(d => d.overdue).length;
  const deadlinePoints = overdue === 0 ? 25 : Math.max(0, 25 - overdue * 10);
  const parts: ScorePart[] = [
    { label: 'Pièce d’identité au coffre', points: identity ? 25 : 0, max: 25, done: identity },
    { label: 'Formalisation avancée', points: formPoints, max: 25, done: formPoints === 25 },
    { label: 'Documents juridiques générés', points: legal ? 25 : 0, max: 25, done: legal },
    { label: 'Aucune échéance dépassée', points: deadlinePoints, max: 25, done: overdue === 0 },
  ];
  return { score: parts.reduce((s, p) => s + p.points, 0), parts };
}

export type JourneyStep = 'activity' | 'identity' | 'structure' | 'signature' | 'company';
const SUBMITTED = ['IN_REVIEW', 'APPROVED', 'PREPARED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'];

/** Five visible formalization steps (V5 model). Step 5 is reached only with a recorded official proof. */
export function formalizationProgress(records: RecordItem[], documents: DocumentItem[]): { steps: { id: JourneyStep; done: boolean }[]; current: number; complete: boolean } {
  const forms = records.filter(r => r.kind === 'formalizations');
  const done: Record<JourneyStep, boolean> = {
    activity: true,
    identity: documents.some(d => d.category === 'Identité'),
    structure: forms.length > 0,
    signature: forms.some(r => SUBMITTED.includes(r.status)),
    company: forms.some(r => r.status === 'OFFICIAL_PROOF_RECORDED'),
  };
  const steps = (['activity', 'identity', 'structure', 'signature', 'company'] as const).map(id => ({ id, done: done[id] }));
  const firstOpen = steps.findIndex(s => !s.done);
  return { steps, current: firstOpen === -1 ? 5 : firstOpen + 1, complete: done.company };
}

export const invoiceAmount = (r: RecordItem) => Number(r.data['quantity'] || 0) * Number(r.data['unitPrice'] || 0) || Number(r.data['amount'] || 0);

export const signedInvoiceAmount = (r: RecordItem) => r.data['creditFor'] ? -invoiceAmount(r) : invoiceAmount(r);
/** Same issued-document rule for the dashboard and its chart: drafts never become revenue. */
export function invoicePilot(records: readonly RecordItem[]) {
  const invoices=records.filter(r=>r.kind==='invoices' && r.data['docType'] !== 'QUOTE');
  const issued=invoices.filter(issuedInvoice);
  return { issued, pending:invoices.filter(r=>!issuedInvoice(r)), total:issued.reduce((s,r)=>s+signedInvoiceAmount(r),0) };
}

/** Last 12 months of invoiced amounts (by creation month), oldest first. */
export function monthlyRevenue(records: RecordItem[], now = new Date()): { month: string; total: number }[] {
  const out: { month: string; total: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ month: d.toISOString().slice(0, 7), total: 0 });
  }
  for (const r of records) {
    if (!issuedInvoice(r)) continue;
    const slot = out.find(m => m.month === r.createdAt.slice(0, 7));
    if (slot) slot.total += signedInvoiceAmount(r);
  }
  return out;
}

/** Month grid (Monday first) with obligation days marked. */
export function monthGrid(year: number, month: number, dl: Deadline[]): { date: string; inMonth: boolean; due: Deadline[] }[] {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const cells: { date: string; inMonth: boolean; due: Deadline[] }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(year, month, 1 - offset + i));
    const key = dayKey(d);
    cells.push({ date: key, inMonth: d.getUTCMonth() === month, due: dl.filter(x => x.dueDate === key) });
  }
  return cells;
}

// ---- Calendrier juridique (contrats et vie sociale) — rappels indicatifs, jamais des délais officiels certifiés ----
export interface LegalEvent { id: string; title: string; date: string; daysLeft: number; source: string }
// Month arithmetic capped at the last day of the target month: 31 January + 1 month is 28/29 February, never March.
const addMonths = (iso: string, m: number) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z'), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + m);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return dayKey(d);
};
const ISO = /^\d{4}-\d{2}-\d{2}/;

export function legalCalendar(records: RecordItem[], now = new Date(), horizonDays = 365, country = ''): LegalEvent[] {
  const today = dayKey(now);
  const left = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000);
  const out: LegalEvent[] = [];
  for (const r of records) {
    if (r.kind !== 'contracts' || !OPEN(r.status)) continue;
    const end = ISO.test(String(r.data['endDate'] ?? '')) ? String(r.data['endDate']).slice(0, 10)
      : ISO.test(String(r.data['startDate'] ?? '')) && Number(r.data['durationMonths']) > 0 ? addMonths(String(r.data['startDate']), Number(r.data['durationMonths'])) : null;
    if (end) out.push({ id: `end-${r.id}`, title: `Fin ou renouvellement : ${r.title}`, date: end, daysLeft: left(end), source: 'Contrat' });
  }
  if (accountingFramework(country).framework === 'SYSCOHADA' && records.some(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED')) {
    // AUSCGIE : comptes approuvés dans les 6 mois suivant la clôture (exercice supposé clos au 31 décembre).
    const y = now.getUTCFullYear();
    const ag = `${today > `${y}-06-30` ? y + 1 : y}-06-30`;
    out.push({ id: `ag-${ag}`, title: 'Approbation des comptes annuels (si exercice clos au 31 décembre)', date: ag, daysLeft: left(ag), source: 'AUSCGIE' });
  }
  return out.filter(e => e.daysLeft >= -30 && e.daysLeft <= horizonDays).sort((a, b) => a.date.localeCompare(b.date));
}

// ---- Créances : factures non soldées et ancienneté ----
export interface Receivable { id: string; title: string; client: string; amount: number; ageDays: number; daysLate: number; overdue: boolean; phone: string; email: string }
export function receivables(records: RecordItem[], now = new Date(), termDays = 30): { items: Receivable[]; total: number; overdueTotal: number } {
  const credits = new Map<string, number>();
  for (const r of records) {
    const original = r.data['creditFor'];
    if (issuedInvoice(r) && typeof original === 'string' && original) credits.set(original, (credits.get(original) ?? 0) + invoiceAmount(r));
  }
  const items = records
    .filter(r => issuedInvoice(r) && !r.data['creditFor'] && r.status !== 'PAID' && r.data['paid'] !== true)
    .map(r => {
      const ageDays = Math.max(0, Math.floor((now.getTime() - Date.parse(r.createdAt)) / 86_400_000));
      const term = Number(r.data['paymentDays']) > 0 ? Number(r.data['paymentDays']) : termDays;
      const net = Math.max(0, invoiceAmount(r) - (credits.get(r.id) ?? 0));
      // Written in the carnet: payments recorded there count (full or partial).
      return { id: r.id, title: r.title, client: String(r.data['client'] ?? ''), amount: r.carnetDue === undefined ? net : Math.min(net, r.carnetDue), ageDays, daysLate: ageDays - term, overdue: ageDays > term, phone: String(r.data['fneClientPhone'] ?? ''), email: String(r.data['fneClientEmail'] ?? '') };
    })
    .filter(r => r.amount > 0)
    .sort((a, b) => b.ageDays - a.ageDays);
  return { items, total: items.reduce((s, i) => s + i.amount, 0), overdueTotal: items.filter(i => i.overdue).reduce((s, i) => s + i.amount, 0) };
}

// ---- Relance d'une facture impayée : message prêt à envoyer par le client lui-même (rien n'est envoyé automatiquement) ----
/** Fills {client} {title} {amount} {business} in a reminder template. */
export function reminderText(template: string, vars: { client: string; title: string; amount: string; business: string }): string {
  return template.replace(/\{(client|title|amount|business)\}/g, (_, k: keyof typeof vars) => vars[k].trim()).replace(/ {2,}/g, ' ').replace(/ ,/g, ',');
}
/** International number only (+ or 00 prefix, 8–15 digits); a local number is not guessed. */
export function waNumber(phone: string): string {
  const p = phone.trim();
  if (!/^(\+|00)/.test(p)) return '';
  const digits = p.replace(/\D/g, '').replace(/^00/, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}
/** WhatsApp link (to the customer when the number is international, otherwise WhatsApp asks for the contact) and e-mail link. */
export function reminderLinks(item: Pick<Receivable, 'phone' | 'email'>, text: string, subject: string): { whatsapp: string; email: string | null } {
  const n = waNumber(item.phone);
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(item.email.trim()) ? item.email.trim() : '';
  return {
    whatsapp: `https://wa.me/${n}?text=${encodeURIComponent(text)}`,
    email: mail ? `mailto:${mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : null,
  };
}

// ---- Trésorerie : comptes de classe 5 SYSCOHADA (banques, Mobile Money, caisse) ----
export function treasury(journal: LedgerEntry[], records: RecordItem[], now = new Date()) {
  const cashMove = (e: LedgerEntry) => e.lines.filter(l => l.account.startsWith('5')).reduce((s, l) => s + l.debit - l.credit, 0);
  const posted = journal.filter(postedEntry);
  const balance = posted.reduce((s, e) => s + cashMove(e), 0);
  const months: { month: string; net: number }[] = [];
  for (let i = 5; i >= 0; i--) months.push({ month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7), net: 0 });
  for (const e of posted) { const m = months.find(x => x.month === e.date.slice(0, 7)); if (m) m.net += cashMove(e); }
  const incoming = receivables(records, now).total;
  const forecast = balance + incoming;
  // COP-02 : le solde vaut à la date de la dernière écriture validée, jamais « à l'instant ».
  const asOf = posted.reduce<string | null>((d, e) => (d === null || e.date > d ? e.date : d), null);
  return { balance, incoming, forecast, months, low: balance < 0 || forecast < 0, asOf };
}

// ---- Registre légal : table de répartition du capital ----
export function capTable(records: RecordItem[]) {
  const rows = records.filter(r => r.kind === 'registry' && r.status === 'OPEN' && r.data['entryType'] === 'ASSOCIATE')
    .map(r => ({ id: r.id, name: String(r.data['name'] || r.title), shares: Number(r.data['shares']) || 0, contribution: Number(r.data['contribution']) || 0, role: String(r.data['role'] ?? '') }));
  const total = rows.reduce((s, r) => s + r.shares, 0);
  return { total, rows: rows.map(r => ({ ...r, pct: total ? Math.round(r.shares / total * 1000) / 10 : 0 })).sort((a, b) => b.shares - a.shares) };
}
