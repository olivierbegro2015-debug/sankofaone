import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Daily automatic client reminders (pieces, signatures, certificate, subscription), each milestone sent once.
export const Route = createFileRoute('/api/public/jobs/reminders')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runReminders } = await import('@/one/reminders.server');
        const result = await runReminders(supabaseAdmin as never);
        return Response.json({ success: true, ...result });
      },
    },
  },
});
