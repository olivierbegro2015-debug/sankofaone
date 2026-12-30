// Devis (cahier « Offres et Wave ») : demandes, chiffrage par l'équipe, acceptation et paiement.
// Le montant vient toujours de la base ; le navigateur ne propose jamais de prix au paiement.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const id = z.string().uuid();
const short = z.string().trim().max(200);

/** Public : demande de devis Groupe ou Institution (aucun paiement). */
export const requestOrgQuote = createServerFn({ method: 'POST' })
  .validator((d: unknown) => z.object({
    kind: z.enum(['GROUP', 'INSTITUTION']), requestId: id,
    contactName: short.min(2), contact: short.min(5),
    companies: short.optional(), users: short.optional(), sites: short.optional(),
    beneficiaries: short.optional(), perimeter: z.string().trim().max(1000).optional(), payer: short.optional(),
    country: z.string().regex(/^[A-Z]{2}$/),
    hp: z.string().max(500).optional(), elapsedMs: z.number().int().nonnegative().max(604_800_000),
  }).parse(d))
  .handler(async ({ data }) => (await import('./quotes.server')).createOrgQuote(data));

/** Devis d'une entreprise (dirigeant seulement). */
export const getBusinessQuotes = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ businessId: id }).parse(d))
  .handler(async ({ data, context }) => (await import('./quotes.server')).ownerQuotes(context.userId, data.businessId));

export const requestBusinessQuote = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ businessId: id, requestId: id, category: z.string().max(40).optional(), note: z.string().trim().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }) => (await import('./quotes.server')).createBusinessQuote(context.userId, data));

export const payQuote = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ quoteId: id, version: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => (await import('./quotes.server')).acceptAndPay(context.supabase as never, context.userId, data));

async function adminScopeOf(supabase: { rpc: (f: 'has_role', a: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null; error: unknown }>; from: (t: 'admin_scopes') => any }, userId: string) {
  const { data, error } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (error || data !== true) throw new Error('Accès réservé à l’administration.');
  const rows = await supabase.from('admin_scopes').select('scope').eq('user_id', userId);
  if (rows.error) throw new Error('Accès réservé à l’administration.');
  const { adminScope } = await import('./adminScope');
  return adminScope(((rows.data ?? []) as { scope: string }[]).map(r => String(r.scope)));
}

export const listAdminQuotes = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await adminScopeOf(context.supabase as never, context.userId);
    return (await import('./quotes.server')).adminQuotes(scope);
  });

export const decideQuote = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.discriminatedUnion('action', [
    z.object({ action: z.literal('quote'), quoteId: id, version: z.number().int().nonnegative(), amount: z.number().int().positive(), scope: z.string().trim().min(5).max(2000) }),
    z.object({ action: z.literal('reject'), quoteId: id, version: z.number().int().nonnegative(), scope: z.string().trim().min(5).max(2000) }),
  ]).parse(d))
  .handler(async ({ data, context }) => {
    const scope = await adminScopeOf(context.supabase as never, context.userId);
    return (await import('./quotes.server')).decide(context.userId, scope, data);
  });
