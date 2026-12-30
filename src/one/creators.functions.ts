// Back-office (global admins): prepare, approve, suspend and close creator campaigns. Nothing can be activated.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const int = z.number().int().min(0).max(100_000_000);
const benefit = z.enum(['NONE', 'PERCENT', 'FIXED']);

async function globalAdmin(context: { supabase: { rpc: (f: 'has_role', a: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string }) {
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (error || data !== true) throw new Error('Accès réservé à l’administration.');
  const { assertGlobalAdmin } = await import('./adminScope');
  await assertGlobalAdmin(context.supabase as never, context.userId);
}
const db = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin as unknown as { from: (t: string) => any };

export const listCreators = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await globalAdmin(context as never);
    const admin = await db();
    const [c, k] = await Promise.all([
      admin.from('creators').select('id, display_name, country, contact, channels, status').order('created_at', { ascending: false }).limit(100),
      admin.from('creator_campaigns').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    if (c.error || k.error) throw new Error('Lecture impossible.');
    return {
      creators: ((c.data ?? []) as Record<string, unknown>[]).map(r => ({ id: String(r['id']), name: String(r['display_name']), country: String(r['country']), contact: String(r['contact'] ?? ''), channels: String(r['channels'] ?? ''), status: String(r['status']) })),
      campaigns: ((k.data ?? []) as Record<string, unknown>[]).map(r => ({
        id: String(r['id']), creatorId: String(r['creator_id']), code: String(r['code']), name: String(r['name']), product: String(r['product']),
        startsOn: String(r['starts_on']), endsOn: String(r['ends_on']), status: String(r['status']), version: Number(r['version']),
        discountType: String(r['discount_type']) as 'NONE' | 'PERCENT' | 'FIXED', discountValue: Number(r['discount_value']), maxDiscount: Number(r['max_discount']),
        commissionType: String(r['commission_type']) as 'NONE' | 'PERCENT' | 'FIXED', commissionValue: Number(r['commission_value']),
        maxUses: Number(r['max_uses']), discountBudget: Number(r['discount_budget']), commissionBudget: Number(r['commission_budget']),
      })),
    };
  });

export const addCreator = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ name: z.string().trim().min(2).max(120), contact: z.string().trim().max(200), channels: z.string().trim().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    await globalAdmin(context as never);
    const { error } = await (await db()).from('creators').insert({ display_name: data.name, contact: data.contact, channels: data.channels, created_by: context.userId });
    if (error) { console.error('creator insert', error.message); return { ok: false as const, message: 'Enregistrement impossible.' }; }
    return { ok: true as const };
  });

export const addCampaign = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({
    creatorId: z.string().uuid(), code: z.string().trim().toUpperCase().max(20), name: z.string().trim().min(2).max(120),
    product: z.enum(['TPE', 'PME', 'TPE_AN', 'PME_AN', 'FORMALISATION']), startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    discountType: benefit, discountValue: int, maxDiscount: int, commissionType: benefit, commissionValue: int, maxUses: int, discountBudget: int, commissionBudget: int,
  }).parse(d))
  .handler(async ({ data, context }) => {
    await globalAdmin(context as never);
    const { campaignError } = await import('./creators');
    const wrong = campaignError(data);
    if (wrong) return { ok: false as const, message: wrong };
    const { error } = await (await db()).from('creator_campaigns').insert({
      creator_id: data.creatorId, code: data.code, name: data.name, product: data.product, starts_on: data.startsOn, ends_on: data.endsOn,
      discount_type: data.discountType, discount_value: data.discountValue, max_discount: data.maxDiscount, commission_type: data.commissionType, commission_value: data.commissionValue,
      max_uses: data.maxUses, discount_budget: data.discountBudget, commission_budget: data.commissionBudget, created_by: context.userId,
    });
    if (error) return { ok: false as const, message: error.code === '23505' ? 'Ce code existe déjà.' : 'Enregistrement impossible.' };
    return { ok: true as const };
  });

export const setCampaignStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ id: z.string().uuid(), version: z.number().int().positive(), status: z.enum(['APPROVED', 'SUSPENDED', 'CLOSED']) }).parse(d))
  .handler(async ({ data, context }) => {
    await globalAdmin(context as never);
    const patch: Record<string, unknown> = { status: data.status, version: data.version + 1, updated_at: new Date().toISOString() };
    if (data.status === 'APPROVED') Object.assign(patch, { approved_by: context.userId, approved_at: new Date().toISOString() });
    const { data: row, error } = await (await db()).from('creator_campaigns').update(patch).eq('id', data.id).eq('version', data.version).neq('status', 'CLOSED').select('id').maybeSingle();
    if (error || !row) return { ok: false as const, message: 'La campagne a changé ou est clôturée. Recharge la page.' };
    return { ok: true as const };
  });
