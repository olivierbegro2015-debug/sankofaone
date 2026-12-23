// Cahier IA lot 1 : observation des droits IA (server-only). Ne bloque jamais, n'échoue jamais l'appel IA :
// une erreur de lecture est journalisée et l'appel continue avec les garde-fous existants.
import type { SupabaseClient } from '@supabase/supabase-js';
import { AI_POLICY_VERSION, FEATURE_CATEGORY, pickWallet, quotaUnits, unitOf, type RightsContext } from './aiEntitlements';

export async function rightsContext(db: SupabaseClient<any>, userId: string, businessId?: string | null): Promise<RightsContext> {
  let bid: string | null | 'MANY' = null;
  if (businessId) {
    const { data, error } = await db.from('memberships').select('business_id').eq('user_id', userId).eq('business_id', businessId).neq('role', 'CASHIER').maybeSingle();
    if (error) throw new Error('membership read failed');
    bid = data ? businessId : null;
  } else {
    const { data, error } = await db.from('memberships').select('business_id').eq('user_id', userId).neq('role', 'CASHIER').limit(2);
    if (error) throw new Error('membership read failed');
    bid = !data?.length ? null : data.length > 1 ? 'MANY' : (data[0] as { business_id: string }).business_id;
  }
  if (!bid || bid === 'MANY') return { userId, businessId: bid, formed: false, dossier: null, plan: null };
  const [forms, pay] = await Promise.all([
    db.from('records').select('status, updated_at').eq('business_id', bid).eq('kind', 'formalizations').limit(20),
    db.from('payments').select('paid_at, created_at').eq('business_id', bid).eq('product', 'FORMALISATION').eq('status', 'PAID').order('created_at', { ascending: true }).limit(1),
  ]);
  if (forms.error || pay.error) throw new Error('rights read failed');
  const proof = ((forms.data ?? []) as { status: string; updated_at: string }[]).find(f => f.status === 'OFFICIAL_PROOF_RECORDED') ?? null;
  const paidAt = ((pay.data ?? [])[0] as { paid_at: string | null; created_at: string } | undefined);
  let paid = paidAt ? (paidAt.paid_at ?? paidAt.created_at) : null;
  if (!paid) {
    const { partnerCoversFormalization } = await import('./partnerCoverage.server');
    if (await partnerCoversFormalization(db as never, userId, bid).catch(() => false)) paid = 'covered';
  }
  const { loadSubscription } = await import('./subscription.server');
  const sub = (await loadSubscription(db as never, bid)).status;
  const plan = sub.plan && (sub.state === 'ACTIVE' || sub.state === 'GRACE') && sub.startedAt && sub.expiresAt ? { plan: sub.plan, state: sub.state, startedAt: sub.startedAt, expiresAt: sub.expiresAt } : null;
  return { userId, businessId: bid, formed: Boolean(proof), dossier: paid ? { paidAt: paid, proofAt: proof?.updated_at ?? null } : null, plan };
}

/** Note l'usage dans le journal des droits (mode observation). Retourne le relevé, ou null si non concerné / erreur. */
export async function observeAiRights(db: SupabaseClient<any>, userId: string, feature: string, opts: { businessId?: string | null; requestId?: string; units?: number; measure?: 'COUNT' | 'MEASURED' | 'ESTIMATED' } = {}) {
  const category = FEATURE_CATEGORY[feature];
  if (!category) return null;
  const units = Math.max(1, Math.ceil(opts.units ?? 1));
  try {
    const wallet = pickWallet(feature, await rightsContext(db, userId, opts.businessId ?? null));
    if (!wallet) return null;
    const ctxBid = wallet.key.startsWith('dossier:') || wallet.key.startsWith('plan:') ? wallet.key.split(':')[1] : null;
    const { data, error } = await db.rpc('record_ai_entitlement_v2', {
      _request_id: (opts.requestId ?? crypto.randomUUID()).slice(0, 120), _user_id: userId, _business_id: ctxBid, _wallet_kind: wallet.kind, _wallet_key: wallet.key,
      _category: category, _feature: feature, _units: units, _quota: quotaUnits(category, wallet.quota), _policy_version: AI_POLICY_VERSION,
      _unit: unitOf(category), _measure: opts.measure ?? (category === 'voice' ? 'ESTIMATED' : 'COUNT'),
    });
    if (error) { console.error('ai rights observe', error.code); return null; }
    return data as { duplicate: boolean; used: number; quota: number; would_block: boolean };
  } catch (e) { console.error('ai rights observe', (e as Error).message); return null; }
}
