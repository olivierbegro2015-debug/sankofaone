// Server-only: scheduled automatic reading of official proofs waiting on dossiers (bounded, single-flight).
// Candidates: certificate added after deposit, already-registered company claims, entrepreneur receipts.
// A document already read (same id) is never read twice; credits/policy refusals pause the job.
import type { SupabaseClient } from '@supabase/supabase-js';
import { acquire, release } from './automation.server';
import { formalizationNextAction } from './compliance';
import { atStateDesk } from './stateDesk';

type Db = SupabaseClient<any>;
type Row = any;
export const PROOF_LIMITS = { perRun: 3, page: 200, leaseMs: 180_000, budgetMs: 45_000 };
export const SYSTEM_ACTOR = { id: '00000000-0000-0000-0000-000000000000', name: 'Contrôle automatique SANKOFA ONE', email: '' };

/** Proof document waiting to be read for this dossier, or null (already read, or not at the proof step). */
export function pendingProofDocument(r: { status: string; data: Record<string, unknown> }): string | null {
  if (formalizationNextAction(r.status, r.data['origin']) !== 'OFFICIAL_PROOF_RECORDED') return null;
  // Au guichet de l'administration, seule elle décide : aucune lecture automatique.
  if (atStateDesk(r.status, r.data)) return null;
  const doc = r.data['certificateDocumentId'] ?? r.data['claimDocumentId'] ?? r.data['receiptDocumentId'];
  if (typeof doc !== 'string' || !/^[0-9a-f-]{36}$/i.test(doc)) return null;
  const scanned = (r.data['proofScan'] as { documentId?: string } | undefined)?.documentId;
  return scanned === doc ? null : doc;
}

export async function runProofScans(db: Db, opts: { resume?: boolean } = {}) {
  const started = Date.now();
  const out = { ok: true, scanned: 0, recorded: 0, toTeam: 0, errors: 0 } as Record<string, unknown> & { scanned: number; recorded: number; toTeam: number; errors: number; ok: boolean };
  const lease = await acquire(db, 'proof_scan', PROOF_LIMITS.leaseMs, opts.resume);
  if (!lease.ok) return { ...out, ...lease };
  let paused: string | null | undefined;
  try {
    const { data, error } = await db.from('records').select('id, business_id, status, revision, data').eq('kind', 'formalizations').in('status', ['IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED'])
      .or('data->>certificateDocumentId.not.is.null,data->>claimDocumentId.not.is.null,data->>receiptDocumentId.not.is.null').order('updated_at', { ascending: true }).limit(PROOF_LIMITS.page);
    if (error) throw new Error(`proof candidates read failed: ${error.code}`);
    const todo = ((data ?? []) as Row[]).map(r => ({ r, doc: pendingProofDocument({ status: r.status, data: r.data ?? {} }) })).filter(x => x.doc).slice(0, PROOF_LIMITS.perRun);
    const { createEngine } = await import('./engine.server');
    const engine = createEngine(db, SYSTEM_ACTOR);
    for (const { r, doc } of todo) {
      if (Date.now() - started > PROOF_LIMITS.budgetMs) break;
      try {
        const res = await engine.scanProof(r.business_id, r.id, doc!, 'AUTO');
        out.scanned++; if (res.recorded) out.recorded++; else out.toTeam++;
      } catch (e) {
        const code = (e as { code?: string }).code;
        // Reading switched off or out of credits: pause, and leave the pending proofs untouched so they are read once it is back.
        if (code === 'AI_CREDITS' || code === 'AI_DENIED' || code === 'AI_DISABLED') { paused = code; out.ok = false; break; }
        if (code === 'AI_RATE_LIMIT') break;
        // The dossier changed during the reading (new certificate, staff note): nothing is written, the next run reads the current one.
        if (code === 'CONCURRENT_UPDATE' || code === 'NOT_READY') continue;
        out.errors++; console.error('proof scan', r.id, code ?? (e as Error).message);
        // Unreadable here: kept for the team instead of being retried forever (the oldest dossiers would block the others).
        await db.from('records').update({ data: { ...(r.data ?? {}), proofScan: { documentId: doc, ok: false, error: String(code ?? 'ERROR').slice(0, 40), trigger: 'AUTO', scannedAt: new Date().toISOString() } } }).eq('id', r.id).eq('status', r.status).eq('revision', r.revision);
      }
    }
  } finally {
    await release(db, 'proof_scan', out, paused);
  }
  return paused ? { ...out, paused } : out;
}
