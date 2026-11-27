import { createFileRoute } from '@tanstack/react-router';
import { budgeted } from '@/one/jobResponse';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Managed schedule (every 5 min): back-office alerts for new client events — in-app + e-mail to the admins of the country.
export const Route = createFileRoute('/api/public/jobs/staff-alerts')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runStaffAlertSweep } = await import('@/one/staffAlerts.server');
        try {
          return Response.json({ success: true, ...(await runStaffAlertSweep(supabaseAdmin)) });
        } catch (e) {
          console.error('staff alerts', (e as Error).message);
          return Response.json({ success: false }, { status: 500 });
        }
      }),
    },
  },
});
