import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

export const Route = createFileRoute('/api/public/jobs/fiscal-calendar')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runFiscalAutomation } = await import('@/one/fiscal.server');
        const result = await runFiscalAutomation(supabaseAdmin);
        const { runFollowups } = await import('@/one/followup.server');
        const follow = await runFollowups(supabaseAdmin).catch(e => { console.error('followups', e); return { followups: 0 }; });
        const { runWebhooks } = await import('@/one/apiClients.server');
        const hooks = await runWebhooks(supabaseAdmin).catch(e => { console.error('api webhooks', e); return { delivered: 0 }; });
        const { purgeSecurityData } = await import('@/one/authOtp.server');
        await purgeSecurityData(supabaseAdmin);
        return Response.json({ success: true, ...result, ...follow, webhooks: hooks });
      },
    },
  },
});
