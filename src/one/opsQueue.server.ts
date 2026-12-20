// Server-only (F09 OPERATIONS): reads, within the admin's country scope, the items that need a person and the
// assignment history. Master data (records, jobs, payments, appointments, sign-in events) is only read, never changed.
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminScope } from './adminScope';
import { BUCKET_LABEL, classify } from './operatorQueue';
import { jobHealth, type JobState, type MonitoredJob } from './dossierDocuments';
import { dossierReference } from './v5/track';
import { coversItem, dossierSince, opsEscalations, securityAnomalies, type OpsAssignment, type OpsSource } from './opsQueue';
import { notifyUsers } from './notify.server';
import type { AdminScope } from './dossierDocuments.server';

type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows with embedded resources
type Row = any;
const LIMIT = 2000;
const H = 3600_000;
const ok = <T>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return (r.data ?? []) as T; };
const scoped = (query: any, scope: AdminScope, col: string) => scope.global ? query : query.in(col, scope.countries.length ? scope.countries : ['--']);

export async function opsSources(db: Db, scope: AdminScope, now = Date.now()): Promise<{ sources: OpsSource[]; truncated: boolean }> {
  const since30 = new Date(now - 30 * 24 * H).toISOString();
  const [recs, jobs, pays, appts, events] = await Promise.all([
    scoped(db.from('records').select('id, kind, status, title, updated_at, status_changed_at, data, businesses!inner(country, name)').in('status', ['IN_REVIEW', 'APPROVED', 'PREPARED', 'DEPOSIT_REPORTED']).or('status.eq.IN_REVIEW,kind.eq.formalizations,data->>spotCheck.eq.true'), scope, 'businesses.country').order('updated_at').limit(LIMIT),
    scoped(db.from('document_generation_jobs').select('id, record_id, state, started_at, finished_at, updated_at, created_at, businesses!inner(country, name)').gte('created_at', since30), scope, 'businesses.country').order('created_at', { ascending: false }).limit(LIMIT),
    db.from('payments').select('id, product, amount, currency, status, created_at, updated_at, businesses(country, name)').in('status', ['PENDING', 'FAILED']).gte('created_at', since30).order('created_at', { ascending: false }).limit(LIMIT),
    scoped(db.from('expert_appointments').select('id, country, profession, topic, status, created_at').eq('status', 'REQUESTED'), scope, 'country').order('created_at').limit(LIMIT),
    db.from('auth_security_events').select('user_id, result, event, created_at').in('result', ['failed', 'refused']).gte('created_at', new Date(now - 24 * H).toISOString()).limit(LIMIT),
  ] as PromiseLike<any>[]);
  const recRows = ok<Row[]>(recs), jobRows = ok<Row[]>(jobs), payRows = ok<Row[]>(pays), apptRows = ok<Row[]>(appts), evRows = ok<Row[]>(events);
  const truncated = [recRows, jobRows, payRows, apptRows, evRows].some(r => r.length >= LIMIT);
  const out: OpsSource[] = [];
  for (const r of recRows) {
    const bucket = classify({ id: r.id, kind: r.kind, status: r.status, updatedAt: r.updated_at, data: r.data ?? {}, business: { country: r.businesses?.country ?? null } }, now);
    if (bucket === 'DONE' || bucket === 'INCOMPLETE') continue;
    out.push({ key: `dossier:${r.id}`, kind: 'dossier', country: r.businesses?.country ?? null, title: [dossierReference(r.id), r.businesses?.name ?? r.title].filter(Boolean).join(' · '), reason: BUCKET_LABEL[bucket], since: dossierSince(r) });
  }
  const monitored: MonitoredJob[] = jobRows.map(j => ({ id: j.id, recordId: j.record_id, state: j.state as JobState, startedAt: j.started_at, finishedAt: j.finished_at, updatedAt: j.updated_at, createdAt: j.created_at }));
  jobRows.forEach((j, i) => {
    const h = jobHealth(monitored[i]!, monitored, now);
    if (h !== 'FAILED' && h !== 'STUCK') return;
    out.push({ key: `document:${j.id}`, kind: 'document', country: j.businesses?.country ?? null, title: [dossierReference(j.record_id), j.businesses?.name].filter(Boolean).join(' · '), reason: h === 'FAILED' ? 'Production de documents en échec' : 'Production de documents bloquée', since: j.updated_at });
  });
  for (const p of payRows) {
    const country = p.businesses?.country ?? null;
    if (!coversItem(scope, country)) continue;
    if (p.status === 'PENDING' && Date.parse(p.created_at) > now - 2 * H) continue;
    if (p.status === 'FAILED' && Date.parse(p.updated_at ?? p.created_at) < now - 7 * 24 * H) continue;
    out.push({ key: `payment:${p.id}`, kind: 'payment', country, title: [p.product, `${Number(p.amount).toLocaleString('fr-FR')} ${!p.currency || p.currency === 'XOF' || p.currency === 'XAF' ? 'FCFA' : p.currency}`, p.businesses?.name].filter(Boolean).join(' · '), reason: p.status === 'PENDING' ? 'Paiement en attente depuis plus de 2 h' : 'Paiement échoué : aider le client', since: p.status === 'PENDING' ? p.created_at : (p.updated_at ?? p.created_at) });
  }
  for (const a of apptRows) out.push({ key: `appointment:${a.id}`, kind: 'appointment', country: a.country ?? null, title: `${a.profession} · ${String(a.topic ?? '').slice(0, 60)}`, reason: 'Aucun expert n’a encore accepté', since: a.created_at });
  const anomalies = securityAnomalies(evRows.map(e => ({ userId: e.user_id, result: e.result, createdAt: e.created_at, event: e.event })));
  if (anomalies.length) {
    const ids = anomalies.map(a => a.userId);
    const [members, profiles] = await Promise.all([
      db.from('memberships').select('user_id, businesses(country)').in('user_id', ids),
      db.from('profiles').select('id, name').in('id', ids),
    ]);
    const countryOf = new Map<string, string>();
    for (const m of ok<Row[]>(members)) if (m.businesses?.country && !countryOf.has(m.user_id)) countryOf.set(m.user_id, m.businesses.country);
    const nameOf = new Map(ok<Row[]>(profiles).map(p => [p.id as string, String(p.name ?? '')]));
    for (const a of anomalies) {
      const country = countryOf.get(a.userId) ?? null;
      if (!coversItem(scope, country)) continue;
      out.push({ key: `security:${a.userId}:${a.first.slice(0, 10)}`, kind: 'security', country, title: nameOf.get(a.userId) || 'Compte sans nom', reason: a.burst ? 'Téléchargements en rafale (20 en 5 minutes) : téléchargements suspendus' : `${a.failures} échecs de connexion en 24 h`, since: a.last });
    }
  }
  return { sources: out, truncated };
}

export async function opsAssignments(db: Db, keys: string[]): Promise<OpsAssignment[]> {
  const rows: Row[] = [];
  for (let i = 0; i < keys.length; i += 300) rows.push(...ok<Row[]>(await db.from('ops_assignments').select('item_key, assignee, backup, due_at, note, created_by, created_at').in('item_key', keys.slice(i, i + 300)).order('created_at')));
  return rows.map(r => ({ itemKey: r.item_key, assignee: r.assignee, backup: r.backup, dueAt: r.due_at, note: r.note, createdBy: r.created_by, createdAt: r.created_at }));
}

/** Every administrator with their country scope and display name (for owner/backup pickers and per-person load). */
export async function opsTeam(db: Db): Promise<{ userId: string; name: string; scope: AdminScope }[]> {
  const admins = ok<Row[]>(await db.from('user_roles').select('user_id').eq('role', 'admin')).map(r => r.user_id as string);
  if (!admins.length) return [];
  const [scopes, profiles] = await Promise.all([db.from('admin_scopes').select('user_id, scope').in('user_id', admins), db.from('profiles').select('id, name, email').in('id', admins)]);
  const sc = ok<Row[]>(scopes), pr = ok<Row[]>(profiles);
  return admins.map(id => { const p = pr.find(x => x.id === id); return { userId: id, name: String(p?.name || p?.email || 'Administrateur'), scope: adminScope(sc.filter(s => s.user_id === id).map(s => String(s.scope))) }; });
}

/** C11.03 (toutes les 5 min) : prévient le suppléant d'une tâche confiée depuis 10 minutes sans accusé du responsable.
 *  Une seule fois par attribution (clé de déduplication) ; seuls les administrateurs encore en fonction sont prévenus. */
export async function runOpsEscalations(db: Db, now = Date.now()): Promise<{ escalated: number }> {
  const recent = ok<Row[]>(await db.from('ops_assignments').select('item_key').gte('created_at', new Date(now - 24 * H).toISOString()).limit(LIMIT));
  const keys = [...new Set(recent.map(r => r.item_key as string))];
  if (!keys.length) return { escalated: 0 };
  const due = opsEscalations(await opsAssignments(db, keys), now);
  if (!due.length) return { escalated: 0 };
  const admins = new Set(ok<Row[]>(await db.from('user_roles').select('user_id').eq('role', 'admin')).map(r => r.user_id as string));
  let escalated = 0;
  for (const a of due) {
    if (!a.backup || !admins.has(a.backup)) continue;
    const sent = await notifyUsers(db as never, [a.backup], { title: 'Tâche sans réponse : à toi de la prendre', body: `Le responsable n’a pas répondu depuis 10 minutes. ${a.note}`.slice(0, 400), dedupeKey: `ops-escalate:${a.itemKey}:${a.createdAt}` });
    escalated += sent.length;
  }
  return { escalated };
}
