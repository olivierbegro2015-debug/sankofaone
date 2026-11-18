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
/** Lot 1 (18 nov. 2026) : les formalisations encore remplies par le client sont aussi lues (recherche, « Brouillons »). */
export const DRAFT_STATUSES = ['DRAFT', 'INCOMPLETE'];
const CHUNK = 1000;

/** File historique (en revue, formalisations, contrôles aléatoires) + brouillons de formalisation. */
function queueBase(db: Db, scope: AdminScope, select: string, q0: { country: string | null; from?: string | null; to?: string | null }) {
  let q = db.from('records').select(select)
    .or(`and(status.in.(${QUEUE_STATUSES.join(',')}),or(status.eq.IN_REVIEW,kind.eq.formalizations,data->>spotCheck.eq.true)),and(kind.eq.formalizations,status.in.(${DRAFT_STATUSES.join(',')}))`);
  if (!scope.global) q = q.in('businesses.country', scope.countries.length ? scope.countries : ['--']);
  if (q0.country) q = q.eq('businesses.country', q0.country);
  if (q0.from) q = q.gte('updated_at', `${q0.from}T00:00:00Z`);
  if (q0.to) q = q.lt('updated_at', new Date(Date.parse(`${q0.to}T00:00:00Z`) + 86_400_000).toISOString());
  return q;
}

/** Texte de recherche nettoyé pour un filtre PostgREST (aucun caractère de syntaxe). */
export const safeTerm = (s: string) => s.replace(/[^\p{L}\p{N} '+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/** Entreprises dont un membre a ce nom ou ce numéro de téléphone (au moins 3 caractères, 4 chiffres pour un téléphone). */
async function clientBusinesses(db: Db, search: string): Promise<Set<string>> {
  const term = safeTerm(search);
  const digits = search.replace(/\D/g, '');
  if (term.length < 3 && digits.length < 4) return new Set();
  const ors = [term.length >= 3 ? `name.ilike."*${term}*"` : '', digits.length >= 4 ? `phone.ilike."*${digits}*"` : ''].filter(Boolean).join(',');
  const { data: people, error } = await db.from('profiles').select('id').or(ors).limit(200);
  if (error) throw new Error(error.message);
  const ids = (people ?? []).map((p: Row) => p.id as string);
  if (!ids.length) return new Set();
  const { data: links, error: e2 } = await db.from('memberships').select('business_id').in('user_id', ids).limit(1000);
  if (e2) throw new Error(e2.message);
  return new Set((links ?? []).map((l: Row) => l.business_id as string));
}

export class QueueScopeError extends Error {}

export async function reviewQueue(db: Db, scope: AdminScope, q: QueueQuery, now = Date.now()) {
  if (q.country && !scope.global && !scope.countries.includes(q.country)) throw new QueueScopeError('Ce pays ne fait pas partie de ton périmètre.');
  const light: QueueLight[] = [];
  let truncated = false;
  for (let from = 0; from < QUEUE_SCAN_LIMIT; from += CHUNK) {
    const { data, error } = await queueBase(db, scope, 'id, kind, status, title, updated_at, business_id, origin:data->>origin, officialReference:data->>officialReference, businesses!inner(country, name)', q)
      .order('updated_at', { ascending: false }).order('id').range(from, Math.min(from + CHUNK, QUEUE_SCAN_LIMIT) - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    for (const r of rows) light.push({ id: r.id, kind: r.kind, status: r.status, title: r.title ?? '', updatedAt: r.updated_at, businessName: r.businesses?.name ?? '', businessId: r.business_id, business: { country: r.businesses?.country ?? null }, data: { origin: r.origin ?? undefined, officialReference: r.officialReference ?? undefined } });
    if (rows.length < CHUNK) break;
    if (from + CHUNK >= QUEUE_SCAN_LIMIT) truncated = true;
  }
  const clients = q.search ? await clientBusinesses(db, q.search) : undefined;
  const page = queuePage(light, q, dossierReference, now, clients);
  let full: Row[] = [];
  if (page.ids.length) {
    const { data, error } = await db.from('records').select('*, businesses(*)').in('id', page.ids);
    if (error) throw new Error(error.message);
    full = (data ?? []) as Row[];
  }
  const byId = new Map(full.map(r => [r.id as string, r]));
  return { ...page, scanned: light.length, truncated, rows: page.ids.map(id => byId.get(id)).filter(Boolean) as Row[] };
}
