// F04 AUTOPILOT — « Mes tâches » : one deterministic, deduplicated to-do list built from what the workspace already
// holds (creation dossier, tax deadlines, legal calendar, unpaid invoices, permits). It only proposes: every
// action opens a screen where the client decides; nothing is paid, filed or signed from here. Estimated dates
// are always labelled as such and never presented as an official notice. Browser-safe, shared with the tests.
import type { DocumentItem, RecordItem } from './types';
import { deadlines, legalCalendar, receivables } from './insights';
import { nextBestAction } from './guidance';
import { deadlineToConfirm } from './fiscal';

export const AUTOPILOT_VERSION = 'AUTOPILOT-2026-11-15';
export const SNOOZE_DAYS = 7;
/** Horizon of what is shown (days ahead), per kind of task. */
export const HORIZON = { FISCAL: 45, LEGAL: 60, PERMIT: 90 } as const;

export type TaskKind = 'DOSSIER' | 'FISCAL' | 'LEGAL' | 'INVOICE' | 'PERMIT';
export type Owner = 'YOU' | 'TEAM';
export type Target = 'create' | 'documents' | 'manage' | 'secure';
export type Task = {
  key: string; kind: TaskKind; title: string; why: string; source: string;
  dueDate: string | null; daysLeft: number | null; overdue: boolean; estimate: boolean;
  owner: Owner; severity: 1 | 2 | 3; action: { target: Target; tool?: 'obligations' | 'invoices' | 'permits'; label: string };
};
export const OWNER_LABEL: Record<Owner, string> = { YOU: 'À faire par toi', TEAM: 'Legalis Africa s’en occupe' };
export const ESTIMATE_NOTE = 'Date estimée, à confirmer : ce n’est pas un avis officiel.';

export type AckAction = 'DONE' | 'SNOOZED' | 'REOPENED';
export type Ack = { key: string; action: AckAction; at: string };

const ISO = /^\d{4}-\d{2}-\d{2}/;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const left = (iso: string, now: Date) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(dayKey(now))) / 86_400_000);
const when = (n: number) => n < 0 ? `En retard de ${-n} jour(s).` : n === 0 ? 'C’est aujourd’hui.' : `Dans ${n} jour(s).`;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

/** Latest choice per task; DONE hides it, SNOOZED hides it for SNOOZE_DAYS, REOPENED shows it again. */
export function hiddenKeys(acks: readonly Ack[], now = new Date()): Set<string> {
  const last = new Map<string, Ack>();
  for (const a of [...acks].sort((x, y) => x.at.localeCompare(y.at))) last.set(a.key, a);
  const out = new Set<string>();
  for (const [k, a] of last) if (a.action === 'DONE' || (a.action === 'SNOOZED' && Date.parse(a.at) + SNOOZE_DAYS * 86_400_000 > now.getTime())) out.add(k);
  return out;
}

/** Order: late first, then due within 7 days, then the creation dossier (everything depends on it), severity, date. */
export function compareTasks(a: Task, b: Task): number {
  const bucket = (t: Task) => t.overdue ? 0 : t.daysLeft !== null && t.daysLeft <= 7 ? 1 : t.kind === 'DOSSIER' ? 2 : 3;
  return bucket(a) - bucket(b) || b.severity - a.severity || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.key.localeCompare(b.key);
}

export function autopilotTasks(ws: { records: RecordItem[]; documents: DocumentItem[]; country?: string }, acks: readonly Ack[] = [], now = new Date()): Task[] {
  const out: Task[] = [];
  const { records, documents } = ws;
  const form = records.filter(r => r.kind === 'formalizations').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  // 1. Creation dossier (the single next step already chosen by the guidance rules).
  const next = nextBestAction(records, documents, now);
  if (['identity', 'start', 'submit', 'track'].includes(next.id)) {
    out.push({ key: `DOSSIER:${next.id}:${form?.id ?? 'none'}`, kind: 'DOSSIER', title: next.title, why: next.reason, source: 'Ton dossier de création', dueDate: null, daysLeft: null, overdue: false, estimate: false,
      owner: next.id === 'track' ? 'TEAM' : 'YOU', severity: 3, action: { target: next.target, label: next.id === 'track' ? 'Voir où il en est' : 'Compléter' } });
  }

  // 2. Tax and social deadlines recorded for the business (automatic ones stay « à confirmer »).
  const byId = new Map(records.map(r => [r.id, r]));
  for (const d of deadlines(records, now)) {
    if (d.daysLeft > HORIZON.FISCAL) continue;
    const r = byId.get(d.id)!;
    const estimate = deadlineToConfirm(r.data);
    const src = [r.data['responsible'], r.data['legalSource']].filter(x => typeof x === 'string' && x).join(' · ') || 'Échéance que tu as ajoutée';
    out.push({ key: `FISCAL:${d.id}:${d.dueDate}`, kind: 'FISCAL', title: r.title, why: when(d.daysLeft), source: src, dueDate: d.dueDate, daysLeft: d.daysLeft, overdue: d.overdue, estimate,
      owner: 'YOU', severity: d.overdue || d.daysLeft <= 7 ? 3 : 2, action: { target: 'manage', tool: 'obligations', label: 'Préparer' } });
  }

  // 3. Legal calendar: contract ends and the annual accounts (closing date assumed, so estimated).
  for (const e of legalCalendar(records, now, HORIZON.LEGAL, ws.country)) {
    const estimate = e.source === 'AUSCGIE';
    out.push({ key: `LEGAL:${e.id}`, kind: 'LEGAL', title: e.title, why: when(e.daysLeft), source: e.source === 'AUSCGIE' ? 'Acte uniforme OHADA sur les sociétés (AUSCGIE)' : 'Ton contrat', dueDate: e.date, daysLeft: e.daysLeft, overdue: e.daysLeft < 0, estimate,
      owner: 'YOU', severity: e.daysLeft <= 7 ? 3 : 2, action: { target: 'secure', label: 'Ouvrir' } });
  }

  // 4. Unpaid invoices past their payment term: the client sends the reminder himself.
  for (const i of receivables(records, now).items.filter(x => x.overdue)) {
    out.push({ key: `INVOICE:${i.id}`, kind: 'INVOICE', title: `Relancer ${i.client || 'ton client'} : ${i.title}`, why: `Facture impayée depuis ${i.ageDays} jour(s).`, source: 'Ta facture', dueDate: null, daysLeft: null, overdue: false, estimate: false,
      owner: 'YOU', severity: 2, action: { target: 'manage', tool: 'invoices', label: 'Relancer' } });
  }

  // 5. Permits to renew (expiry date entered by the client).
  for (const r of records.filter(x => x.kind === 'permits' && !['CLOSED', 'REVOKED'].includes(x.status) && ISO.test(String(x.data['expiryDate'] ?? '')))) {
    const due = String(r.data['expiryDate']).slice(0, 10), n = left(due, now);
    if (n > HORIZON.PERMIT) continue;
    out.push({ key: `PERMIT:${r.id}:${due}`, kind: 'PERMIT', title: `Renouveler : ${r.title}`, why: when(n), source: [r.data['authority'], r.data['source']].filter(x => typeof x === 'string' && x).join(' · ') || 'Ton agrément', dueDate: due, daysLeft: n, overdue: n < 0, estimate: false,
      owner: 'YOU', severity: n <= 30 ? 3 : 2, action: { target: 'secure', tool: 'permits', label: 'Préparer' } });
  }

  // Deduplicate: same key, or the same task entered twice (same kind, title and date).
  const hidden = hiddenKeys(acks, now), seen = new Set<string>(), result: Task[] = [];
  for (const t of out) {
    const twin = `${t.kind}|${norm(t.title.replace(/ — à confirmer$/, ''))}|${t.dueDate ?? ''}`;
    if (seen.has(t.key) || seen.has(twin) || hidden.has(t.key)) continue;
    seen.add(t.key); seen.add(twin); result.push(t);
  }
  return result.sort(compareTasks);
}

/** Only these confirmations exist; none of them pays, files or signs anything. */
export const ACK_ACTIONS: readonly AckAction[] = ['DONE', 'SNOOZED', 'REOPENED'];
export function ackError(o: { key: unknown; action: unknown }): string {
  if (typeof o.key !== 'string' || !/^(DOSSIER|FISCAL|LEGAL|INVOICE|PERMIT):[A-Za-z0-9:_\-.]{1,200}$/.test(o.key)) return 'Tâche inconnue.';
  if (!ACK_ACTIONS.includes(o.action as AckAction)) return 'Choix inconnu.';
  if (o.key.startsWith('DOSSIER:') && o.action === 'DONE') return 'Ton dossier de création avance avec son suivi : il ne se coche pas à la main.';
  return '';
}
