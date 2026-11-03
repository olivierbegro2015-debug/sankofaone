import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PARTNERS } from './connectors';

// Reports which partner APIs have credentials. Never calls them: no agreement is signed yet.
export const partnerStatus = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async () => PARTNERS.map(p => ({ id: p.id, active: Boolean(process.env[p.envBase] && process.env[p.envKey]) })));
