import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Scheduled delivery of signed webhooks to partner applications (also run by the daily job).
export const Route = createFileRoute('/api/public/jobs/api-webhooks')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runWebhooks } = await import('@/one/apiClients.server');
        return Response.json({ success: true, ...(await runWebhooks(supabaseAdmin)) });
      },
    },
  },
});
