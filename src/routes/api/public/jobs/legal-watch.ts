import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Scheduled automatic legal & tax watch: one bounded run (send accepted items, AI sorting, collection of two countries).
export const Route = createFileRoute('/api/public/jobs/legal-watch')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runLegalWatch } = await import('@/one/legalWatch.server');
        const result = await runLegalWatch(supabaseAdmin as never);
        return Response.json({ success: result.ok || result.skipped === 'RUNNING', ...result });
      },
    },
  },
});
