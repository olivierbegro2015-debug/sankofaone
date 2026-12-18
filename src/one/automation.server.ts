// Server-only: single-flight lease, pause and last result of the automatic jobs (automation_state, admin client).
import type { SupabaseClient } from '@supabase/supabase-js';

export type JobId = 'proof_scan' | 'reminders' | 'security_check' | 'daily';
type Db = SupabaseClient<any>;
const iso = (ms = Date.now()) => new Date(ms).toISOString();

/** Takes the lease if free or expired. A paused job (credits/policy) only runs when `resume` is true. */
export async function acquire(db: Db, id: JobId, leaseMs: number, resume = false): Promise<{ ok: true } | { ok: false; skipped: 'RUNNING' | 'PAUSED'; paused?: string }> {
  const { data: state, error } = await db.from('automation_state').select('paused_reason').eq('id', id).maybeSingle();
  if (error) throw new Error(`automation state read failed: ${error.code}`);
  if (state?.paused_reason && !resume) return { ok: false, skipped: 'PAUSED', paused: state.paused_reason };
  const { data, error: leaseErr } = await db.from('automation_state').update({ lease_until: iso(Date.now() + leaseMs), updated_at: iso() }).eq('id', id).or(`lease_until.is.null,lease_until.lt.${iso()}`).select('id');
  if (leaseErr) throw new Error(`automation lease failed: ${leaseErr.code}`);
  return data?.length ? { ok: true } : { ok: false, skipped: 'RUNNING' };
}

export async function release(db: Db, id: JobId, result: Record<string, unknown>, paused?: string | null) {
  await db.from('automation_state').update({ lease_until: null, last_run_at: iso(), last_result: result, updated_at: iso(), ...(paused !== undefined ? { paused_reason: paused, paused_at: paused ? iso() : null } : {}) }).eq('id', id);
}
