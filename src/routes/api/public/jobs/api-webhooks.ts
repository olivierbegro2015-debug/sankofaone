import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobResponse, jobStep, budgeted } from '@/one/jobResponse';

// Scheduled delivery of signed webhooks to partner applications and of queued WhatsApp alerts (also run by the daily job).
export const Route = createFileRoute('/api/public/jobs/api-webhooks')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runWebhooks } = await import('@/one/apiClients.server');
        const hooksStep = await jobStep('api webhooks', () => runWebhooks(supabaseAdmin), { queued: 0, delivered: 0, failed: -1 });
        const hooks = hooksStep.value;
        const { dispatchAlerts } = await import('@/one/notify.server');
        const whatsappAlerts = await dispatchAlerts(supabaseAdmin, { budgetMs: 10_000 }).catch(e => { console.error('wa alerts', e); return { sent: 0, failed: -1 }; });
        return jobResponse(hooksStep.ok && whatsappAlerts.failed !== -1, { ...hooks, whatsappAlerts });
      }),
    },
  },
});
