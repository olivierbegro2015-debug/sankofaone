// F09 OPERATIONS — « À faire » of the Legalis Africa team. Pure and deterministic: it gathers, without merging their
// master data, the dossiers, documents, payments, appointments and sign-in anomalies that need a person, applies
// the latest recorded assignment (owner, backup, deadline) and sorts by lateness. It never changes a status.
export const OPS_VERSION = 'OPS-2026-11-15.1';
export type OpsKind = 'dossier' | 'document' | 'payment' | 'appointment' | 'security';
export const OPS_KINDS: OpsKind[] = ['dossier', 'document', 'payment', 'appointment', 'security'];
export const OPS_KIND_LABEL: Record<OpsKind, string> = { dossier: 'Dossiers', document: 'Documents', payment: 'Paiements', appointment: 'Rendez-vous', security: 'Connexions' };
/** Default time to handle an item (hours) when nobody set a deadline. */
export const OPS_SLA_HOURS: Record<OpsKind, number> = { dossier: 24, document: 4, payment: 24, appointment: 48, security: 2 };
/** Back-office tab where the item is actually handled. */
export const OPS_TAB: Record<OpsKind, string> = { dossier: 'queue', document: 'docs', payment: 'stats', appointment: 'partners', security: 'security' };
export const OPS_PAGE_SIZE = 30;
export const OPS_MAX_DUE_DAYS = 90;
/** Sign-in failures (failed/refused) of one account within 24 h that make an anomaly. */
export const SECURITY_FAILURES_MIN = 3;

export interface OpsSource { key: string; kind: OpsKind; country: string | null; title: string; reason: string; since: string }
export interface OpsAssignment { itemKey: string; assignee: string; backup: string | null; dueAt: string; note: string; createdBy: string; createdAt: string }
export interface OpsItem extends OpsSource { assignee: string | null; backup: string | null; dueAt: string; late: boolean; tab: string; history: number; acked: boolean }
export interface OpsFilter { kind?: OpsKind | null; view?: 'all' | 'mine' | 'unassigned' | 'late'; country?: string | null; page?: number }

/** C11.03 : sans accusé du responsable 10 minutes après qu'une tâche lui a été confiée, le suppléant est prévenu. */
export const OPS_ESCALATE_MS = 10 * 60_000;
export const OPS_ACK_NOTE = 'Pris en charge';
/** Accusé : la dernière ligne de l'historique a été écrite par le responsable lui-même (il s'est désigné ou a répondu « J'ai vu »). */
export const assignmentAcked = (a: Pick<OpsAssignment, 'assignee' | 'createdBy'>) => a.assignee === a.createdBy;
/** Tâches à signaler au suppléant : confiées par quelqu'un d'autre, avec un suppléant, sans accusé depuis 10 minutes (et moins de 24 h). */
export function opsEscalations(rows: OpsAssignment[], now: number): OpsAssignment[] {
  return [...latestAssignments(rows).values()].map(v => v.last).filter(a => {
    const age = now - Date.parse(a.createdAt);
    return Boolean(a.backup) && a.backup !== a.assignee && !assignmentAcked(a) && age >= OPS_ESCALATE_MS && age < 24 * 3600_000;
  });
}

/** Latest assignment per item (assignments are an append-only history). */
export function latestAssignments(rows: OpsAssignment[]): Map<string, { last: OpsAssignment; count: number }> {
  const m = new Map<string, { last: OpsAssignment; count: number }>();
  for (const r of rows) {
    const cur = m.get(r.itemKey);
    if (!cur) m.set(r.itemKey, { last: r, count: 1 });
    else m.set(r.itemKey, { last: r.createdAt > cur.last.createdAt ? r : cur.last, count: cur.count + 1 });
  }
  return m;
}

/** Start of a dossier's deadline: when it entered its current step, so later edits do not restart the clock. */
export const dossierSince = (r: { status_changed_at?: string | null; updated_at: string }) => r.status_changed_at ?? r.updated_at;

/** canHold: whether a person may still handle an item of that country (role and country scope today). A recorded owner
 *  who lost that right no longer counts: the backup takes over if still allowed, otherwise the item is unassigned. */
export function opsItems(sources: OpsSource[], assignments: OpsAssignment[], now = Date.now(), canHold: (userId: string, country: string | null) => boolean = () => true): OpsItem[] {
  const latest = latestAssignments(assignments);
  return sources.map(s => {
    const a = latest.get(s.key);
    const dueAt = a?.last.dueAt ?? new Date(Date.parse(s.since) + OPS_SLA_HOURS[s.kind] * 3600_000).toISOString();
    const keep = (u: string | null | undefined) => u && canHold(u, s.country) ? u : null;
    const owner = keep(a?.last.assignee), backup = keep(a?.last.backup);
    return { ...s, assignee: owner ?? backup, backup: owner ? backup : null, dueAt, late: Date.parse(dueAt) < now, tab: OPS_TAB[s.kind], history: a?.count ?? 0, acked: Boolean(a && owner && assignmentAcked(a.last)) };
  }).sort((x, y) => Number(y.late) - Number(x.late) || x.dueAt.localeCompare(y.dueAt) || x.key.localeCompare(y.key));
}

/** Filtered page, counters per kind, and load per collaborator (open / late), over the whole country scope. */
export function opsView(items: OpsItem[], viewer: string, f: OpsFilter = {}) {
  const inCountry = f.country ? items.filter(i => i.country === f.country) : items;
  const byKind = Object.fromEntries(OPS_KINDS.map(k => [k, inCountry.filter(i => i.kind === k).length])) as Record<OpsKind, number>;
  const people = new Map<string, { open: number; late: number; backup: number }>();
  for (const i of inCountry) {
    if (i.assignee) { const p = people.get(i.assignee) ?? { open: 0, late: 0, backup: 0 }; p.open++; if (i.late) p.late++; people.set(i.assignee, p); }
    if (i.backup) { const p = people.get(i.backup) ?? { open: 0, late: 0, backup: 0 }; p.backup++; people.set(i.backup, p); }
  }
  const view = f.view ?? 'all';
  const rows = inCountry.filter(i => (!f.kind || i.kind === f.kind)
    && (view === 'all' || (view === 'mine' && (i.assignee === viewer || i.backup === viewer)) || (view === 'unassigned' && !i.assignee) || (view === 'late' && i.late)));
  const pages = Math.max(1, Math.ceil(rows.length / OPS_PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(f.page ?? 1)));
  return {
    version: OPS_VERSION, total: rows.length, page, pages, byKind,
    late: inCountry.filter(i => i.late).length, unassigned: inCountry.filter(i => !i.assignee).length,
    people: [...people.entries()].map(([userId, p]) => ({ userId, ...p })).sort((a, b) => b.late - a.late || b.open - a.open),
    items: rows.slice((page - 1) * OPS_PAGE_SIZE, page * OPS_PAGE_SIZE),
  };
}

export function parseOpsFilter(input: unknown): OpsFilter {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const kind = OPS_KINDS.includes(o['kind'] as OpsKind) ? o['kind'] as OpsKind : null;
  const view = (['all', 'mine', 'unassigned', 'late'] as const).find(v => v === o['view']) ?? 'all';
  const c = o['country'];
  return { kind, view, country: typeof c === 'string' && /^[A-Z]{2}$/.test(c) ? c : null, page: Math.min(10_000, Math.max(1, Math.floor(Number(o['page'])) || 1)) };
}

/** An admin may hold an item only if their country scope covers it; country-less items (sign-in anomalies) need a global admin. */
export const coversItem = (scope: { global: boolean; countries: string[] }, country: string | null) => scope.global || (country !== null && scope.countries.includes(country));

/** Error message of an assignment request, or null. Owner and backup must both cover the item; a reason is required. */
export function assignmentError(input: { assignee: string; backup: string | null; dueAt: string; note: string }, eligible: Set<string>, now = Date.now()): string | null {
  if (!eligible.has(input.assignee)) return 'Cette personne ne peut pas traiter cet élément (rôle ou pays).';
  if (input.backup && input.backup === input.assignee) return 'Le suppléant doit être une autre personne.';
  if (input.backup && !eligible.has(input.backup)) return 'Le suppléant ne peut pas traiter cet élément (rôle ou pays).';
  const due = Date.parse(input.dueAt);
  if (!Number.isFinite(due) || due <= now) return 'L’échéance doit être dans le futur.';
  if (due > now + OPS_MAX_DUE_DAYS * 86_400_000) return `L’échéance ne peut pas dépasser ${OPS_MAX_DUE_DAYS} jours.`;
  const note = input.note.trim();
  if (note.length < 3 || note.length > 300) return 'Indique la raison (3 à 300 caractères).';
  return null;
}

/** Sign-in anomalies: accounts with at least SECURITY_FAILURES_MIN failed/refused attempts in the window. */
export function securityAnomalies(events: { userId: string | null; result: string; createdAt: string; event?: string | null }[]): { userId: string; failures: number; last: string; first: string; burst: boolean }[] {
  const m = new Map<string, { failures: number; last: string; first: string; burst: boolean }>();
  for (const e of events) {
    if (!e.userId || (e.result !== 'failed' && e.result !== 'refused')) continue;
    const cur = m.get(e.userId) ?? { failures: 0, last: e.createdAt, first: e.createdAt, burst: false };
    // Un refus pour téléchargements en rafale (C11.02) est une anomalie à lui seul ; il ne compte pas comme échec de connexion.
    if (e.event === 'download_burst') cur.burst = true; else cur.failures++;
    if (e.createdAt > cur.last) cur.last = e.createdAt; if (e.createdAt < cur.first) cur.first = e.createdAt;
    m.set(e.userId, cur);
  }
  return [...m.entries()].filter(([, v]) => v.burst || v.failures >= SECURITY_FAILURES_MIN).map(([userId, v]) => ({ userId, ...v }));
}
