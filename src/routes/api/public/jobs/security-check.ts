import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Daily automatic security check: one stored report, admins alerted in the app on ALERT. Read-only.
export const Route = createFileRoute('/api/public/jobs/security-check')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runSecurityCheck } = await import('@/one/securityCheck.server');
        const result = await runSecurityCheck(supabaseAdmin as never);
        return Response.json({ success: true, ...result });
      },
    },
  },
});
