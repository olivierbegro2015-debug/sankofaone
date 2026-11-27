import { createFileRoute } from '@tanstack/react-router';
import { budgeted } from '@/one/jobResponse';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Hourly managed schedule: appointment reminder e-mails (each sent once per appointment time).
export const Route = createFileRoute('/api/public/jobs/activity-emails')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runAppointmentReminders, purgeEmailLog } = await import('@/one/email/activityEmails.server');
        try {
          const reminders = await runAppointmentReminders(supabaseAdmin);
          await purgeEmailLog(supabaseAdmin);
          const success = ((reminders as Record<string, number>)['FAILED'] ?? 0) === 0;
          return Response.json({ success, reminders }, { status: success ? 200 : 500 });
        } catch (e) {
          console.error('appointment reminders', (e as Error).message);
          return Response.json({ success: false }, { status: 500 });
        }
      }),
    },
  },
});
