import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobResponse, jobStep, budgeted } from '@/one/jobResponse';

// Scheduled automatic reading of official proofs waiting on dossiers (bounded, single-flight).
export const Route = createFileRoute('/api/public/jobs/proof-scan')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runProofScans } = await import('@/one/proofScan.server');
        const step = await jobStep('proof scan', () => runProofScans(supabaseAdmin as never), null);
        if (!step.value) return jobResponse(false, {});
        const result = step.value;
        return jobResponse(result.ok || (result as { skipped?: string }).skipped === 'RUNNING', { ...result });
      }),
    },
  },
});
