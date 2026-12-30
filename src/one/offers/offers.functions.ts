// Public: whether the Carte Jeunes discount is open (the same server switch the payment applies). No other data.
import { createServerFn } from '@tanstack/react-start';

export const getYouthOfferOpen = createServerFn({ method: 'GET' }).handler(async () => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('feature_switches').select('enabled').eq('key', 'youth_card_discounts').maybeSingle();
  return { open: !error && (data as { enabled?: boolean } | null)?.enabled === true };
});
