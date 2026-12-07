import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobStep, budgeted } from '@/one/jobResponse';

// Daily automatic client reminders (pieces, signatures, certificate, subscription), each milestone sent once.
export const Route = createFileRoute('/api/public/jobs/reminders')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runReminders } = await import('@/one/reminders.server');
        const result = (await jobStep('dossier reminders', () => runReminders(supabaseAdmin as never), { ok: false, errors: 1 } as Awaited<ReturnType<typeof runReminders>>)).value;
        // Lot E : rappels d'abonnement, indépendants des rappels de dossier (une erreur ici ne les annule pas).
        const { runSubscriptionReminders } = await import('@/one/subscription.server');
        const subscriptions = await runSubscriptionReminders(supabaseAdmin as never).catch(e => ({ error: (e as Error).message }));
        const { runSelfCensusReminders } = await import('@/one/selfCensus.server');
        const selfCensus = await runSelfCensusReminders(supabaseAdmin as never).catch(e => ({ error: (e as Error).message }));
        const success = result.ok !== false && !(result.errors > 0) && !('error' in subscriptions) && !('error' in selfCensus);
        return Response.json({ success, ...result, subscriptions, selfCensus }, { status: success ? 200 : 500 });
      }),
    },
  },
});
