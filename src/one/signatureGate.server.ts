// Lot C0 : contrôle serveur avant toute signature (unitaire ou en série) d'un projet Sankofa rattaché à un dossier.
import type { SupabaseClient } from '@supabase/supabase-js';
import { approvalStatus } from './dossierDocuments';
import { producersOf } from './dossierDocuments.server';
import { signatureGateError } from './signatureGate';
import { switchOn } from './switches.server';

type Db = SupabaseClient<any>;
type Row = any;

export async function signatureBlocked(db: Db, doc: { id: string; business_id: string; version: number; checksum: string }): Promise<string | null> {
  const on = await switchOn(db, 'signature_requires_review');
  if (!on) return null;
  const { data: links, error: linkErr } = await db.from('record_documents').select('id').eq('business_id', doc.business_id).eq('document_id', doc.id).eq('role', 'GENERATED').limit(1);
  // Unreadable links must not be read as « not a Sankofa draft » (that would skip the review).
  if (linkErr) return 'Vérification impossible pour le moment. Réessaie.';
  const sankofaDraft = Boolean(links?.length);
  if (!sankofaDraft) return null;
  const [{ data: reviews, error: revErr }, { data: exceptions, error: excErr }, producers] = await Promise.all([
    db.from('document_reviews').select('decision, document_version, document_checksum, reviewer_id, created_at').eq('document_id', doc.id).limit(200),
    db.from('signature_review_exceptions').select('id').eq('document_id', doc.id).eq('document_version', doc.version).eq('document_checksum', doc.checksum).limit(1),
    producersOf(db, [doc.id]),
  ]);
  if (revErr || excErr) return 'Vérification impossible pour le moment. Réessaie.';
  const marks = ((reviews ?? []) as Row[]).map(r => ({ decision: r.decision, version: r.document_version, checksum: r.document_checksum, reviewer: String(r.reviewer_id), createdAt: r.created_at }));
  const approved = approvalStatus(marks, doc.version, doc.checksum, producers.has(doc.id)).approved;
  return signatureGateError({ switchOn: on, sankofaDraft, approved, exception: Boolean(exceptions?.length) });
}
