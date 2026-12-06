// Daily J7 / J30 / J90 follow-up (V5.1 § 4.12). Safe to run twice at the same time: the notification is sent
// first with a dedupe key per business, milestone and owner (a second run adds nothing), then the immutable
// client_followups rows are written; a failed send leaves the milestone open for the next run. Proofs are paginated.
import type { SupabaseClient } from '@supabase/supabase-js';
import { activityWindow, dueMilestones, followupMessage, USEFUL_KINDS, type Milestone } from './followup';
import { activePlan } from './payments';
import { notifyUsers } from './notify.server';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
const PAGE = 300;

async function wasActive(db: SupabaseClient, businessId: string, proofAt: string, m: Milestone): Promise<boolean> {
  const [from, to] = activityWindow(proofAt, m).map(t => new Date(t).toISOString()) as [string, string];
  const r = await db.from('records').select('id', { count: 'exact', head: true }).eq('business_id', businessId).in('kind', [...USEFUL_KINDS]).or(`and(created_at.gte.${from},created_at.lte.${to}),and(updated_at.gte.${from},updated_at.lte.${to})`);
  if (r.error) throw new Error(r.error.message);
  if ((r.count ?? 0) > 0) return true;
  const j = await db.from('journal').select('id', { count: 'exact', head: true }).eq('business_id', businessId).gte('created_at', from).lte('created_at', to);
  if (j.error) throw new Error(j.error.message);
  return (j.count ?? 0) > 0;
}

export async function runFollowups(db: SupabaseClient, now = Date.now()) {
  const since = new Date(now - 120 * 864e5).toISOString();
  const proofAt = new Map<string, string>();
  for (let after = '00000000-0000-0000-0000-000000000000'; ;) {
    const { data, error } = await db.from('records').select('id, business_id, data, updated_at').eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').gte('updated_at', since).gt('id', after).order('id', { ascending: true }).limit(PAGE);
    if (error) throw new Error(error.message);
    for (const p of (data ?? []) as Row[]) { const at = String(p.data?.officialRecordedAt ?? p.updated_at); if (!proofAt.has(p.business_id) || at < proofAt.get(p.business_id)!) proofAt.set(p.business_id, at); }
    if (!data || data.length < PAGE) break;
    after = (data[data.length - 1] as Row).id;
  }
  let sent = 0, errors = 0;
  for (const id of proofAt.keys()) {
    try {
      const { data: done, error: dErr } = await db.from('client_followups').select('milestone').eq('business_id', id);
      if (dErr) throw new Error(dErr.message);
      const due = dueMilestones(proofAt.get(id)!, new Set(((done ?? []) as Row[]).map(d => String(d.milestone))), now);
      if (!due.length) continue;
      const rows = [];
      for (const m of due) rows.push({ business_id: id, milestone: m, active: await wasActive(db, id, proofAt.get(id)!, m) });
      // Only the latest reached milestone is announced (no backlog of messages after a pause).
      const last = rows[rows.length - 1]!;
      const { data: owners, error: oErr } = await db.from('memberships').select('user_id').eq('business_id', id).eq('role', 'OWNER');
      if (oErr) throw new Error(oErr.message);
      const own = ((owners ?? []) as Row[]).map(o => String(o.user_id));
      // A failed payment lookup must not send a « subscribe » message to a paying client.
      const { data: pays, error: pErr } = own.length ? await db.from('payments').select('user_id, product, status, created_at, paid_at').in('user_id', own).in('product', ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE']).eq('status', 'PAID') : { data: [], error: null };
      if (pErr) throw new Error(pErr.message);
      const hasPlan = Boolean(activePlan(((pays ?? []) as Row[]) as { product: string; status: string; created_at: string }[], now));
      const msg = followupMessage(last.milestone as Milestone, last.active, hasPlan);
      await notifyUsers(db, own, { businessId: id, title: msg.title, body: msg.body, dedupeKey: `followup:${id}:${last.milestone}`, alert: { type: 'followup', params: [msg.title], key: `${id}:${last.milestone}` } });
      const { data: inserted, error: insErr } = await db.from('client_followups').upsert(rows, { onConflict: 'business_id,milestone', ignoreDuplicates: true }).select('milestone, active');
      if (insErr) throw new Error(insErr.message);
      const mine = (inserted ?? []) as Row[];
      if (!mine.length) continue; // another run recorded these milestones
      const { data: b, error: bErr } = await db.from('businesses').select('id, intake_correlation_id, onboarding_channel, country, initial_intent, is_test').eq('id', id).maybeSingle();
      // Unreadable company: count no retention event with guessed channel/country/test flag.
      if (bErr) { sent++; errors++; console.error('followup business', bErr.code); continue; }
      const events = mine.filter(r => r.active && (r.milestone === 'D30' || r.milestone === 'D90')).map(r => ({ correlation_id: (b as Row)?.intake_correlation_id ?? id, event: r.milestone === 'D30' ? 'retention_30d' : 'retention_90d', channel: (b as Row)?.onboarding_channel ?? 'web', country: (b as Row)?.country ?? null, intent: (b as Row)?.initial_intent ?? null, is_test: Boolean((b as Row)?.is_test) }));
      sent++;
      if (events.length) {
        const { error: fErr } = await db.from('funnel_events').upsert(events, { onConflict: 'correlation_id,event', ignoreDuplicates: true });
        if (fErr) throw new Error(`retention events: ${fErr.message}`);
      }
    } catch (e) { errors++; console.error('followup', (e as Error).message); }
  }
  return { followups: sent, followupErrors: errors };
}
