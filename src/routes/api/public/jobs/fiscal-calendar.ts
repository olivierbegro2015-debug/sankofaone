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
        const { purgeSecurityData } = await import('@/one/authOtp.server');
        await purgeSecurityData(supabaseAdmin);
        return Response.json({ success: true, ...result });
      },
    },
  },
});
