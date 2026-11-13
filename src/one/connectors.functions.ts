import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PARTNERS } from './connectors';

// Reports which partner APIs have credentials. Never calls them: no agreement is signed yet.
export const partnerStatus = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (error || allowed !== true) throw new Error('Accès réservé à l’administration.');
    const { assertGlobalAdmin } = await import('./adminScope');
    await assertGlobalAdmin(context.supabase as never, context.userId);
    return PARTNERS.map(p => ({ id: p.id, active: Boolean(process.env[p.envBase] && process.env[p.envKey]) }));
  });
