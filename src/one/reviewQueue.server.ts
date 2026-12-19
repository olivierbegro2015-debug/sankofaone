// Server-only (V6.0 lot P2) : file des dossiers paginée côté serveur, périmètre pays appliqué dans la requête SQL.
// Seule une projection légère est lue pour classer et compter ; les dossiers complets ne sont chargés que pour la page.
import type { SupabaseClient } from '@supabase/supabase-js';
import { BUCKET_ORDER, type QueueBucket, type QueueQuery } from './operatorQueue';
import type { AdminScope } from './dossierDocuments.server';

import { COUNTRIES } from './countries';
type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows
 type Row = any;
/** Texte de recherche nettoyé pour un filtre PostgREST (aucun caractère de syntaxe). */
export const safeTerm = (s: string) => s.replace(/[^\p{L}\p{N} '+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

export class QueueScopeError extends Error {}

export async function reviewQueue(db: Db, scope: AdminScope, q: QueueQuery, now = Date.now()) {
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new QueueScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const { data, error: queueError } = await db.rpc('sankofa_review_queue', {
    p_global: scope.global, p_scope: scope.countries, p_country: q.country,
    p_search: q.search, p_term: safeTerm(q.search), p_digits: q.search.replace(/\D/g, ''),
    p_from: q.from || null, p_to: q.to || null, p_filter: q.filter, p_page: q.page,
    p_now: new Date(now).toISOString(), p_supported: COUNTRIES.map(c => c.code),
  });
  if (queueError || !data) throw new Error(queueError?.message ?? 'File indisponible.');
  const result = data as { page: number; pageSize: number; total: number; active: number; drafts: number; buckets: Partial<Record<QueueBucket, number>>; ids: string[]; scanned: number; truncated: boolean };
  const buckets = Object.fromEntries(BUCKET_ORDER.map(b => [b, result.buckets[b] ?? 0])) as Record<QueueBucket, number>;
  const page = { ...result, buckets, counters: {
    nouveaux: buckets.TO_QUALIFY, aControler: buckets.STANDARD_CHECK + buckets.INCOMPLETE,
    exceptions: buckets.LEGAL_EXCEPTION,
    preuves: buckets.PROOF_TO_VERIFY + buckets.AWAITING_AUTHORITY + buckets.DEPOSIT_DECLARED,
  } };
  let full: Row[] = [];
  if (page.ids.length) {
    const { data, error } = await db.from('records').select('*, businesses(*)').in('id', page.ids);
    if (error) throw new Error(error.message);
    full = (data ?? []) as Row[];
  }
  const byId = new Map(full.map(r => [r.id as string, r]));
  return { ...page, rows: page.ids.map(id => byId.get(id)).filter(Boolean) as Row[] };
}
