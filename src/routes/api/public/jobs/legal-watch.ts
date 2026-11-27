import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobResponse, jobStep, budgeted } from '@/one/jobResponse';

// Scheduled automatic legal & tax watch: one bounded run (send accepted items, AI sorting, collection of two countries).
export const Route = createFileRoute('/api/public/jobs/legal-watch')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runLegalWatch } = await import('@/one/legalWatch.server');
        const step = await jobStep('legal watch', () => runLegalWatch(supabaseAdmin as never), null);
        if (!step.value) return jobResponse(false, {});
        const result = step.value;
        return jobResponse(result.ok || result.skipped === 'RUNNING', { ...result });
      }),
    },
  },
});
