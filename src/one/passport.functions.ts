import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { PassportState, PassportView } from './businessPassport';
import type { DocumentItem, RecordItem } from './types';

// Public business passport link. Only the SHA-256 of the random token is stored; a revoked or expired link
// returns its state only. The answer carries trust levels and the official number, never documents,
// personal identity data, e-mails or account ids.
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const sha = async (input: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));

type Answer = { ok: false } | { ok: true; state: Exclude<PassportState, 'ACTIVE'> } | { ok: true; state: 'ACTIVE'; recipient: string; expiresAt: string; passport: PassportView };

export const getBusinessPassport = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ token: z.string().regex(/^[0-9a-f]{64}$/) }).parse(d))
  .handler(async ({ data }): Promise<Answer> => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const db = supabaseAdmin as any;
    const { data: p } = await db.from('business_passports').select('*').eq('token_hash', await sha(data.token)).maybeSingle();
    if (!p) return { ok: false };
    const { passportState, buildPassport } = await import('./businessPassport');
    const state = passportState({ expiresAt: p.expires_at, revokedAt: p.revoked_at });
    if (state !== 'ACTIVE') return { ok: true, state };
    const [{ data: biz }, { data: recs }, { data: docs }] = await Promise.all([
      db.from('businesses').select('name, country, legal_form, activity, city').eq('id', p.business_id).maybeSingle(),
      db.from('records').select('id, kind, title, status, data, created_at, updated_at').eq('business_id', p.business_id).in('kind', ['formalizations', 'obligations']).limit(500),
      db.from('documents').select('id, name, category, created_at').eq('business_id', p.business_id).limit(1000),
    ]);
    if (!biz) return { ok: false };
    const records = (recs ?? []).map((r: any) => ({ id: r.id, businessId: p.business_id, kind: r.kind, title: r.title, status: r.status, data: r.data ?? {}, createdAt: r.created_at, updatedAt: r.updated_at })) as RecordItem[];
    const documents = (docs ?? []).map((d: any) => ({ id: d.id, businessId: p.business_id, name: d.name, category: d.category, mimeType: '', size: 0, checksum: '', version: 1, createdAt: d.created_at })) as DocumentItem[];
    const passport = buildPassport({ name: biz.name ?? '', country: biz.country ?? '', legalForm: biz.legal_form ?? '', activity: String(biz.activity ?? '').slice(0, 300), city: biz.city ?? '' }, records, documents, p.sections ?? []);
    // Conditional increment: concurrent views never lose a count silently beyond one.
    await db.from('business_passports').update({ view_count: (p.view_count ?? 0) + 1, last_view_at: new Date().toISOString() }).eq('id', p.id).eq('view_count', p.view_count ?? 0);
    return { ok: true, state, recipient: p.recipient, expiresAt: p.expires_at, passport };
  });
