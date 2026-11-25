// Server-only: daily automatic security check. Reads the database posture (security_self_check), stores one
// report and alerts the global admins in the app when something is in ALERT. Never changes any setting itself.
import type { SupabaseClient } from '@supabase/supabase-js';
import { acquire, release } from './automation.server';
import { notifyUsers } from './notify.server';
import { SECURITY_CHECK_VERSION, parseFindings, reportLevel } from './securityCheck';
import { INTEGRITY_SAMPLE, integrityFindings, sampleOffset, type IntegrityResult } from './documentIntegrity';
import { sha256Hex } from './hash';

type Db = SupabaseClient<any>;

/** Relit un lot tournant de documents et recalcule leur empreinte (aucune écriture sur les fichiers). */
async function sampleFingerprints(db: Db): Promise<IntegrityResult[]> {
  const { count } = await db.from('documents').select('id', { count: 'exact', head: true });
  const offset = sampleOffset(count ?? 0, Math.floor(Date.now() / 864e5));
  const { data: docs, error } = await db.from('documents').select('id, storage_path, checksum').order('id').range(offset, offset + INTEGRITY_SAMPLE - 1);
  if (error) throw new Error(`documents read failed: ${error.code}`);
  const out: IntegrityResult[] = [];
  for (const d of (docs ?? []) as { id: string; storage_path: string; checksum: string }[]) {
    const dl = await db.storage.from('documents').download(d.storage_path);
    if (dl.error || !dl.data) { out.push({ id: d.id, ok: false, reason: 'MISSING' }); continue; }
    const same = (await sha256Hex(new Uint8Array(await dl.data.arrayBuffer()))) === d.checksum;
    out.push(same ? { id: d.id, ok: true } : { id: d.id, ok: false, reason: 'CHANGED' });
  }
  return out;
}

export async function runSecurityCheck(db: Db) {
  const lease = await acquire(db, 'security_check', 120_000);
  if (!lease.ok) return { ...lease };
  let out: Record<string, unknown> = { ok: true };
  try {
    const { data, error } = await db.rpc('security_self_check');
    if (error) throw new Error(`security check failed: ${error.code}`);
    // Lot C0 : fichiers stockés (fiches sans fichier, fichiers sans fiche, règles d'effacement) + lot d'empreintes du jour.
    const { data: storage, error: stErr } = await db.rpc('document_storage_self_check');
    if (stErr) console.error('document storage check failed', stErr.code);
    const sample = await sampleFingerprints(db).catch(e => { console.error('fingerprint sample failed', (e as Error).message); return []; });
    const findings = parseFindings([...(Array.isArray(data) ? data : []), ...(Array.isArray(storage) ? storage : []), ...integrityFindings(sample)]);
    const level = reportLevel(findings);
    const { data: rep, error: insErr } = await db.from('security_reports').insert({ level, findings, rules_version: SECURITY_CHECK_VERSION }).select('id').single();
    if (insErr) throw new Error(`security report insert failed: ${insErr.code}`);
    out = { ok: true, level, findings: findings.length, reportId: rep.id };
    if (level === 'ALERT') {
      const { data: admins, error: admErr } = await db.from('user_roles').select('user_id').eq('role', 'admin');
      if (admErr) throw new Error(`security alert admins ${admErr.code}`);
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
