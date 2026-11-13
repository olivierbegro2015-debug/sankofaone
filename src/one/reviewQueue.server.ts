// Server-only (V6.0 lot P2) : file des dossiers paginée côté serveur, périmètre pays appliqué dans la requête SQL.
// Seule une projection légère est lue pour classer et compter ; les dossiers complets ne sont chargés que pour la page.
import type { SupabaseClient } from '@supabase/supabase-js';
import { QUEUE_SCAN_LIMIT, queuePage, type QueueLight, type QueueQuery } from './operatorQueue';
import { dossierReference } from './v5/track';
import type { AdminScope } from './dossierDocuments.server';

type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows with embedded resources
type Row = any;
export const QUEUE_STATUSES = ['IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'];
const CHUNK = 1000;

/** Mêmes dossiers que la file historique : en revue, ou formalisations, ou contrôles aléatoires (spotCheck). */
function queueBase(db: Db, scope: AdminScope, select: string, country: string | null) {
  let q = db.from('records').select(select).in('status', QUEUE_STATUSES).or('status.eq.IN_REVIEW,kind.eq.formalizations,data->>spotCheck.eq.true');
  if (!scope.global) q = q.in('businesses.country', scope.countries.length ? scope.countries : ['--']);
  if (country) q = q.eq('businesses.country', country);
  return q;
}

export class QueueScopeError extends Error {}

export async function reviewQueue(db: Db, scope: AdminScope, q: QueueQuery, now = Date.now()) {
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new QueueScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const light: QueueLight[] = [];
  let truncated = false;
  for (let from = 0; from < QUEUE_SCAN_LIMIT; from += CHUNK) {
    const { data, error } = await queueBase(db, scope, 'id, kind, status, title, updated_at, origin:data->>origin, officialReference:data->>officialReference, businesses!inner(country, name)', q.country)
      .order('updated_at', { ascending: false }).order('id').range(from, Math.min(from + CHUNK, QUEUE_SCAN_LIMIT) - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    for (const r of rows) light.push({ id: r.id, kind: r.kind, status: r.status, title: r.title ?? '', updatedAt: r.updated_at, businessName: r.businesses?.name ?? '', business: { country: r.businesses?.country ?? null }, data: { origin: r.origin ?? undefined, officialReference: r.officialReference ?? undefined } });
    if (rows.length < CHUNK) break;
    if (from + CHUNK >= QUEUE_SCAN_LIMIT) truncated = true;
  }
  const page = queuePage(light, q, dossierReference, now);
  let full: Row[] = [];
  if (page.ids.length) {
    const { data, error } = await db.from('records').select('*, businesses(*)').in('id', page.ids);
    if (error) throw new Error(error.message);
    full = (data ?? []) as Row[];
  }
  const byId = new Map(full.map(r => [r.id as string, r]));
  return { ...page, scanned: light.length, truncated, rows: page.ids.map(id => byId.get(id)).filter(Boolean) as Row[] };
}
