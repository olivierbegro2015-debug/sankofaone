// Back-office: global admins list and handle public data-deletion requests. Every action is journaled.
import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { sessionOf } from './sessionClaims';

async function requireAdmin(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string; claims: unknown }) {
  const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
  const { assertGlobalAdmin } = await import('./adminScope');
  await assertGlobalAdmin(context.supabase as never, context.userId);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { secondStepMissing } = await import('./authOtp.server');
  if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) throw new Error('Confirme d’abord ton code de connexion.');
  return supabaseAdmin;
}

const COLS = 'id,reference,full_name,email,whatsapp,channels,details,lang,status,created_at,due_at,identity_verified_at,identity_method,closed_at,resolution_note,revision';

export const listDeletionRequests = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ open: z.boolean(), page: z.number().int().min(1).max(1000) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdmin(context as never);
    const size = 25, from = (data.page - 1) * size;
    let q = db.from('data_deletion_requests').select(COLS, { count: 'exact' });
    q = data.open ? q.in('status', ['RECEIVED_IDENTITY_TO_VERIFY', 'IDENTITY_VERIFIED']).order('due_at') : q.order('created_at', { ascending: false });
    const { data: rows, count, error } = await q.range(from, from + size - 1);
    if (error) throw new Error('Lecture impossible. Réessaie.');
    const ids = (rows ?? []).map(r => r.id);
    const { data: events, error: evErr } = ids.length ? await db.from('data_deletion_events').select('request_id,action,note,created_at').in('request_id', ids).order('created_at') : { data: [], error: null };
    if (evErr) throw new Error('Lecture impossible. Réessaie.');
    return { rows: rows ?? [], events: events ?? [], total: count ?? 0, size };
  });

export const actOnDeletionRequest = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    id: z.string().uuid(), revision: z.number().int().min(0),
    action: z.enum(['verify_identity', 'complete', 'complete_with_retention', 'reject_identity', 'note']),
    method: z.string().max(40).optional(), note: z.string().trim().max(1000).optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdmin(context as never);
    const { nextStatus } = await import('./dataDeletionRules');
    const { data: row, error } = await db.from('data_deletion_requests').select('status,revision').eq('id', data.id).maybeSingle();
    if (error || !row) throw new Error('Demande introuvable.');
    if (row.revision !== data.revision) throw new Error('La demande a changé entre-temps. Actualise.');
    const next = nextStatus(row.status as never, data.action, data.method);
    if ('error' in next) throw new Error(next.error);
    if (data.action === 'note' && !data.note) throw new Error('Écris une note.');
    const now = new Date().toISOString();
    const patch: { status: string; revision: number; identity_verified_at?: string; identity_method?: string; identity_verified_by?: string; closed_at?: string; closed_by?: string; resolution_note?: string | null } = { status: next.status, revision: row.revision + 1 };
    if (data.action === 'verify_identity') Object.assign(patch, { identity_verified_at: now, identity_method: data.method ?? '', identity_verified_by: context.userId });
    if (['complete', 'complete_with_retention', 'reject_identity'].includes(data.action)) Object.assign(patch, { closed_at: now, closed_by: context.userId, resolution_note: data.note || null });
    const { data: upd, error: uErr } = await db.from('data_deletion_requests').update(patch).eq('id', data.id).eq('revision', row.revision).select('id');
    if (uErr || !upd?.length) throw new Error('La demande a changé entre-temps. Actualise.');
    const { error: eErr } = await db.from('data_deletion_events').insert({ request_id: data.id, actor_id: context.userId, action: data.action + (data.method ? ':' + data.method : ''), note: data.note || null });
    if (eErr) throw new Error('Action enregistrée mais journal impossible. Préviens l’équipe technique.');
    return { ok: true as const };
  });
