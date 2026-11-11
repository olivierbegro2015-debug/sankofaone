// Daily J7 / J30 / J90 follow-up (V5.1 § 4.12). Idempotent: one immutable client_followups row per business and milestone.
import type { SupabaseClient } from '@supabase/supabase-js';
import { activeAt, dueMilestones, followupMessage, USEFUL_KINDS, type Milestone } from './followup';
import { activePlan } from './payments';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

export async function runFollowups(db: SupabaseClient, now = Date.now()) {
  const since = new Date(now - 120 * 864e5).toISOString();
  const { data: proofs, error } = await db.from('records').select('business_id, data, updated_at').eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').gte('updated_at', since).limit(2000);
  if (error) throw new Error(error.message);
  const proofAt = new Map<string, string>();
  for (const p of (proofs ?? []) as Row[]) { const at = String(p.data?.officialRecordedAt ?? p.updated_at); if (!proofAt.has(p.business_id) || at < proofAt.get(p.business_id)!) proofAt.set(p.business_id, at); }
  const ids = [...proofAt.keys()];
  if (!ids.length) return { followups: 0 };
  const [{ data: done }, { data: records }, { data: journal }, { data: owners }, { data: biz }] = await Promise.all([
    db.from('client_followups').select('business_id, milestone').in('business_id', ids),
    db.from('records').select('business_id, created_at, updated_at').in('business_id', ids).in('kind', [...USEFUL_KINDS]),
    db.from('journal').select('business_id, created_at').in('business_id', ids),
    db.from('memberships').select('user_id, business_id').in('business_id', ids).eq('role', 'OWNER'),
    db.from('businesses').select('id, intake_correlation_id, onboarding_channel, country, initial_intent, is_test').in('id', ids),
  ]);
  const ownerIds = [...new Set(((owners ?? []) as Row[]).map(o => o.user_id))];
  const { data: pays } = ownerIds.length ? await db.from('payments').select('user_id, product, status, created_at').in('user_id', ownerIds).in('product', ['TPE', 'PME']).eq('status', 'PAID') : { data: [] };
  let sent = 0;
  for (const id of ids) {
    const doneSet = new Set(((done ?? []) as Row[]).filter(d => d.business_id === id).map(d => String(d.milestone)));
    const due = dueMilestones(proofAt.get(id)!, doneSet, now);
    if (!due.length) continue;
    const activity = [...((records ?? []) as Row[]).filter(r => r.business_id === id).flatMap(r => [r.created_at, r.updated_at]), ...((journal ?? []) as Row[]).filter(j => j.business_id === id).map(j => j.created_at)];
    const rows = due.map(m => ({ business_id: id, milestone: m, active: activeAt(proofAt.get(id)!, m, activity) }));
    const { error: insErr } = await db.from('client_followups').upsert(rows, { onConflict: 'business_id,milestone', ignoreDuplicates: true });
    if (insErr) { console.error('followups', insErr.message); continue; }
    // Only the latest reached milestone is announced (no backlog of messages after a pause).
    const last = rows[rows.length - 1]!;
    const own = ((owners ?? []) as Row[]).filter(o => o.business_id === id).map(o => o.user_id as string);
    const hasPlan = Boolean(activePlan(((pays ?? []) as Row[]).filter(p => own.includes(p.user_id)) as { product: string; status: string; created_at: string }[], now));
    const msg = followupMessage(last.milestone as Milestone, last.active, hasPlan);
    if (own.length) await db.from('notifications').insert(own.map(user_id => ({ user_id, business_id: id, title: msg.title, body: msg.body })));
    const b = ((biz ?? []) as Row[]).find(x => x.id === id);
    const events = rows.filter(r => r.active && (r.milestone === 'D30' || r.milestone === 'D90')).map(r => ({ correlation_id: b?.intake_correlation_id ?? id, event: r.milestone === 'D30' ? 'retention_30d' : 'retention_90d', channel: b?.onboarding_channel ?? 'web', country: b?.country ?? null, intent: b?.initial_intent ?? null, is_test: Boolean(b?.is_test) }));
    if (events.length) await db.from('funnel_events').upsert(events, { onConflict: 'correlation_id,event', ignoreDuplicates: true });
    sent++;
  }
  return { followups: sent };
}
