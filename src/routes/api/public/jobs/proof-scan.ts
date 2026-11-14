import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Scheduled automatic reading of official proofs waiting on dossiers (bounded, single-flight).
export const Route = createFileRoute('/api/public/jobs/proof-scan')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runProofScans } = await import('@/one/proofScan.server');
        const result = await runProofScans(supabaseAdmin as never);
        return Response.json({ success: result.ok || (result as { skipped?: string }).skipped === 'RUNNING', ...result });
      },
    },
  },
});
