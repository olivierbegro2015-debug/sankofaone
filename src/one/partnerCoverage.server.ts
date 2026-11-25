// Server lookup for partner coverage (C-01). The rule itself lives in partnerCoverage.ts.
import { coveringItem, type CoverageItem } from './partnerCoverage';

type Db = { from: (t: string) => any };

/** Partners whose agreement has a countersigned version (append-only partner_contracts). */
export async function countersignedPartners(db: Db, partnerIds: string[]): Promise<Set<string>> {
  if (!partnerIds.length) return new Set();
  const { data, error } = await db.from('partner_contracts').select('user_id').eq('kind', 'COUNTERSIGNED').in('user_id', partnerIds);
  if (error) throw new Error(`partner_contracts: ${error.message}`);
  return new Set(((data ?? []) as { user_id: string }[]).map(r => String(r.user_id)));
}

/** True when this business's formalisation fee is paid by the partner who invited this user. */
export async function partnerCoversFormalization(db: Db, userId: string, businessId: string): Promise<boolean> {
  const { data, error } = await db.from('partner_batch_items').select('user_id, business_id, status, partner_batches!inner(billing, partner_user_id)').eq('user_id', userId).eq('business_id', businessId).eq('status', 'LINKED').eq('partner_batches.billing', 'PARTNER').limit(5);
  if (error) throw new Error(`partner_batch_items: ${error.message}`);
  const items: CoverageItem[] = ((data ?? []) as { user_id: string; business_id: string; status: string; partner_batches?: { billing?: string; partner_user_id?: string } | null }[]).map(r => ({ userId: r.user_id, businessId: r.business_id, status: r.status, billing: r.partner_batches?.billing as string, partnerUserId: String(r.partner_batches?.partner_user_id ?? '') }));
  if (!items.length) return false;
  return coveringItem(items, userId, businessId, await countersignedPartners(db, [...new Set(items.map(i => i.partnerUserId))])) !== null;
}
