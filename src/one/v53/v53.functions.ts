import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// V5.3 — the signed-in user's own « personalization » consent (SANKOFA ADAPT). Read-only; the choice itself is
// changed in « Mes données » through setConsent, which journals it.
export const getUxPreferences = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data, error } = await supabaseAdmin.from('user_consents').select('granted').eq('user_id', context.userId).eq('purpose', 'personalization').maybeSingle();
    if (error) return { personalization: false };
    return { personalization: Boolean(data?.granted) };
  });
