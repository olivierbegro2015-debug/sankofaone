import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobResponse, jobStep, budgeted } from '@/one/jobResponse';

// Daily automatic security check: one stored report, admins alerted in the app on ALERT. Read-only.
export const Route = createFileRoute('/api/public/jobs/security-check')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runSecurityCheck } = await import('@/one/securityCheck.server');
        const step = await jobStep('security check', () => runSecurityCheck(supabaseAdmin as never), null);
        if (!step.value) return jobResponse(false, {});
        const result = step.value;
        return jobResponse(result['ok'] !== false || result['skipped'] === 'RUNNING', { ...result });
      }),
    },
  },
});
