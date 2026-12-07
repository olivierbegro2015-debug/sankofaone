import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { FileMatch } from './verification';

// Public QR verification of signed documents. Only a token issued by this server opens a record; the
// answer carries what the signed certificate already shows (title, issuer, date, number of signatures),
// never e-mails, account ids or the file itself.

type Verified = {
  ok: true; kind: 'd' | 'p'; title: string; issuer: string; signedAt: string; signed: boolean;
  signatures: number; fingerprint: string;
};

async function lookup(token: string) {
  const { verifyVerificationToken } = await import('./verification.server');
  const ref = await verifyVerificationToken(token);
  if (!ref) return null;
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  return { ref, db };
}

/** A failed read must never look like a forged or unknown document. */
const READ_FAILED = 'Vérification impossible pour le moment. Réessaie.';

export const getDocumentVerification = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: z.string().max(80) }).parse(d))
  .handler(async ({ data }): Promise<Verified | { ok: false }> => {
    const l = await lookup(data.token);
    if (!l) return { ok: false };
    const { ref, db } = l;
    if (ref.kind === 'd') {
      const { data: doc, error: docErr } = await db.from('documents').select('name,category,created_at,checksum,business_id').eq('id', ref.id).maybeSingle();
      if (docErr) throw new Error(READ_FAILED);
      if (!doc) return { ok: false };
      const { data: biz, error: bizErr } = await db.from('businesses').select('name').eq('id', doc.business_id).maybeSingle();
      if (bizErr) throw new Error(READ_FAILED);
      const signatures = (doc.name.match(/signé par/gi) ?? []).length || (doc.category === 'Signés' ? 1 : 0);
      return { ok: true, kind: 'd', title: doc.name.replace(/\.pdf$/i, ''), issuer: biz?.name ?? '', signedAt: doc.created_at, signed: doc.category === 'Signés', signatures, fingerprint: doc.checksum.slice(0, 16) };
    }
    const { data: c, error: cErr } = await db.from('partner_contracts').select('kind,signed_at,created_at,checksum,application_id,user_id').eq('id', ref.id).maybeSingle();
    if (cErr) throw new Error(READ_FAILED);
    if (!c) return { ok: false };
    const { data: app, error: appErr } = await db.from('partner_applications').select('organization').eq('id', c.application_id).maybeSingle();
    if (appErr) throw new Error(READ_FAILED);
    return {
      ok: true, kind: 'p', title: 'Convention de partenariat SANKOFA ONE', issuer: `${app?.organization ?? ''} · Legalis Africa`.replace(/^ · /, ''),
      signedAt: c.signed_at ?? c.created_at, signed: c.kind !== 'DRAFT', signatures: c.kind === 'COUNTERSIGNED' ? 2 : c.kind === 'PARTNER_SIGNED' ? 1 : 0, fingerprint: c.checksum.slice(0, 16),
    };
  });

/** Compares the SHA-256 computed in the visitor's browser with the stored signed version(s). */
export const checkDocumentFile = createServerFn({ method: 'POST' })
  .validator((d: unknown) => z.object({ token: z.string().max(80), sha256: z.string().regex(/^[0-9a-f]{64}$/) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; match: FileMatch } | { ok: false }> => {
    const l = await lookup(data.token);
    if (!l) return { ok: false };
    const { ref, db } = l;
    if (ref.kind === 'd') {
      const { data: doc, error: docErr } = await db.from('documents').select('checksum,business_id,created_at').eq('id', ref.id).maybeSingle();
      if (docErr) throw new Error(READ_FAILED);
      if (!doc) return { ok: false };
      if (doc.checksum === data.sha256) return { ok: true, match: 'exact' };
      const { data: later, error: laterErr } = await db.from('documents').select('id').eq('business_id', doc.business_id).eq('category', 'Signés').eq('checksum', data.sha256).gte('created_at', doc.created_at).limit(1);
      if (laterErr) throw new Error(READ_FAILED);
      return { ok: true, match: later?.length ? 'later' : 'none' };
    }
    const { data: c, error: cErr } = await db.from('partner_contracts').select('checksum,user_id,created_at').eq('id', ref.id).maybeSingle();
    if (cErr) throw new Error(READ_FAILED);
    if (!c) return { ok: false };
    if (c.checksum === data.sha256) return { ok: true, match: 'exact' };
    const { data: later, error: laterErr } = await db.from('partner_contracts').select('id').eq('user_id', c.user_id).neq('kind', 'DRAFT').eq('checksum', data.sha256).gte('created_at', c.created_at).limit(1);
    if (laterErr) throw new Error(READ_FAILED);
    return { ok: true, match: later?.length ? 'later' : 'none' };
  });

/** Verification address of a signed document the member can already read (RLS). */
export const getVerificationLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ documentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: doc, error: docErr } = await context.supabase.from('documents').select('id').eq('id', data.documentId).maybeSingle();
    if (docErr) throw new Error(READ_FAILED);
    if (!doc) throw new Error('Document introuvable');
    const { verificationUrl } = await import('./verification.server');
    return { url: await verificationUrl('d', doc.id) };
  });
