// Server-only: daily automatic security check. Reads the database posture (security_self_check), stores one
// report and alerts the global admins in the app when something is in ALERT. Never changes any setting itself.
import type { SupabaseClient } from '@supabase/supabase-js';
import { acquire, release } from './automation.server';
import { notifyUsers } from './notify.server';
import { SECURITY_CHECK_VERSION, parseFindings, reportLevel } from './securityCheck';

type Db = SupabaseClient<any>;

export async function runSecurityCheck(db: Db) {
  const lease = await acquire(db, 'security_check', 120_000);
  if (!lease.ok) return { ok: false, ...lease };
  let out: Record<string, unknown> = { ok: true };
  try {
    const { data, error } = await db.rpc('security_self_check');
    if (error) throw new Error(`security check failed: ${error.code}`);
    const findings = parseFindings(data);
    const level = reportLevel(findings);
    const { data: rep, error: insErr } = await db.from('security_reports').insert({ level, findings, rules_version: SECURITY_CHECK_VERSION }).select('id').single();
    if (insErr) throw new Error(`security report insert failed: ${insErr.code}`);
    out = { ok: true, level, findings: findings.length, reportId: rep.id };
    if (level === 'ALERT') {
      const { data: admins } = await db.from('user_roles').select('user_id').eq('role', 'admin');
      const ids = ((admins ?? []) as { user_id: string }[]).map(a => a.user_id);
      const day = new Date().toISOString().slice(0, 10);
      await notifyUsers(db, ids, { title: 'Alerte de sécurité', body: `Le contrôle automatique du ${day} signale ${findings.filter(f => f.level === 'ALERT').length} point(s) à corriger. Ouvre le back-office, onglet « Automatique ».`, dedupeKey: `security:${day}` });
    }
    // Old reports are kept 180 days.
    await db.from('security_reports').delete().lt('created_at', new Date(Date.now() - 180 * 864e5).toISOString());
  } catch (e) {
    out = { ok: false, error: (e as Error).message.slice(0, 200) };
  } finally {
    await release(db, 'security_check', out);
  }
  return out;
}
