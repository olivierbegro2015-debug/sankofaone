// Public business passport link (F03 PASSPORT PLUS). Only the SHA-256 of the random token is stored; a revoked or
// expired link returns its state only — no view, no download. Every view and download is journaled (time and kind
// only, append-only). The answer carries proof levels, sources and the official number when chosen, never document
// files or names, personal identity data, e-mails or account ids.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { PassportReason, PassportState, PassportView } from './businessPassport';
import type { DocumentItem, RecordItem } from './types';
import { sha256Hex as sha } from './hash';

type Active = { ok: true; state: 'ACTIVE'; recipient: string; reason: PassportReason | null; expiresAt: string; passport: PassportView; fingerprint: string };
type Answer = { ok: false } | { ok: true; state: Exclude<PassportState, 'ACTIVE'> } | Active;
const tokenSchema = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/) });

/** Loads the link, refuses anything not ACTIVE, rebuilds the view exactly as approved, and journals the access. */
async function load(token: string, event: 'VIEW' | 'DOWNLOAD'): Promise<{ answer: Answer; id?: string }> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin;
  const { data: p, error: pErr } = await db.from('business_passports').select('*').eq('token_hash', await sha(token)).maybeSingle();
  if (pErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
  if (!p) return { answer: { ok: false } };
  const { passportState, buildPassport, manifestOf, PASSPORT_VERSION } = await import('./businessPassport');
  const state = passportState({ expiresAt: p.expires_at, revokedAt: p.revoked_at });
  if (state !== 'ACTIVE') return { answer: { ok: true, state } };
  const [{ data: biz }, { data: recs }, { data: docs }] = await Promise.all([
    db.from('businesses').select('name, country, legal_form, activity, city').eq('id', p.business_id).maybeSingle(),
    db.from('records').select('id, kind, title, status, data, created_at, updated_at').eq('business_id', p.business_id).in('kind', ['formalizations', 'obligations']).limit(500),
    db.from('documents').select('id, name, category, created_at').eq('business_id', p.business_id).limit(1000),
  ]);
  if (!biz) return { answer: { ok: false } };
  const records = (recs ?? []).map((r: any) => ({ id: r.id, businessId: p.business_id, kind: r.kind, title: r.title, status: r.status, data: r.data ?? {}, createdAt: r.created_at, updatedAt: r.updated_at })) as RecordItem[];
  const documents = (docs ?? []).map((d: any) => ({ id: d.id, businessId: p.business_id, name: d.name, category: d.category, mimeType: '', size: 0, checksum: '', version: 1, createdAt: d.created_at })) as DocumentItem[];
  const passport = buildPassport({ name: biz.name ?? '', country: biz.country ?? '', legalForm: biz.legal_form ?? '', activity: String(biz.activity ?? '').slice(0, 300), city: biz.city ?? '' }, records, documents, p.sections ?? [], { legacy: p.reason == null });
  const reason = (p.reason ?? null) as PassportReason | null;
  const fingerprint = await sha(manifestOf({ version: PASSPORT_VERSION, recipient: p.recipient, reason, expiresAt: p.expires_at, passport }));
  // Journal first: an access that cannot be journaled is refused.
  const { error } = await db.from('business_passport_events').insert({ passport_id: p.id, business_id: p.business_id, event });
  if (error) { console.error('passport journal', error.message); return { answer: { ok: false } }; }
  if (event === 'VIEW') await db.from('business_passports').update({ view_count: (p.view_count ?? 0) + 1, last_view_at: new Date().toISOString() }).eq('id', p.id).eq('view_count', p.view_count ?? 0);
  return { answer: { ok: true, state, recipient: p.recipient, reason, expiresAt: p.expires_at, passport, fingerprint }, id: p.id };
}

export const getBusinessPassport = createServerFn({ method: 'GET' })
  .validator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }): Promise<Answer> => (await load(data.token, 'VIEW')).answer);

/** PDF export (F03-06): built from the very same view and fingerprint as the page. */
export const downloadBusinessPassport = createServerFn({ method: 'POST' })
  .validator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: false; state?: string } | { ok: true; fileName: string; base64: string; fingerprint: string }> => {
    const { answer } = await load(data.token, 'DOWNLOAD');
    if (!answer.ok) return { ok: false };
    if (answer.state !== 'ACTIVE') return { ok: false, state: answer.state };
    const { passportPdf } = await import('./passportPdf.server');
    const bytes = await passportPdf(answer);
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const safe = answer.passport.business.name.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'entreprise';
    return { ok: true, fileName: `passeport-${safe}.pdf`, base64: btoa(bin), fingerprint: answer.fingerprint };
  });
