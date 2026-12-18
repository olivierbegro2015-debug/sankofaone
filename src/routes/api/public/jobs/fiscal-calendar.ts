import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { jobResponse, jobStep, budgeted } from '@/one/jobResponse';

export const Route = createFileRoute('/api/public/jobs/fiscal-calendar')({
  server: {
    handlers: {
      POST: budgeted(async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { runFiscalAutomation } = await import('@/one/fiscal.server');
        const fiscalStep = await jobStep('fiscal automation', () => runFiscalAutomation(supabaseAdmin), null);
        const result = fiscalStep.value ?? { fiscalErrors: -1 };
        const { runFollowups } = await import('@/one/followup.server');
        const follow = await runFollowups(supabaseAdmin).catch(e => { console.error('followups', e); return { followups: 0, followupErrors: -1 }; });
        const { runDeskReminders } = await import('@/one/desk/reminders.server');
        const desk = await runDeskReminders(supabaseAdmin).catch(e => { console.error('desk reminders', e); return { deskReminders: -1, deskScanned: 0 }; });
        const { runWebhooks } = await import('@/one/apiClients.server');
        const hooks = await runWebhooks(supabaseAdmin).catch(e => { console.error('api webhooks', e); return { delivered: 0, failed: -1 }; });
        const { expireSubmissions } = await import('@/one/apiSubmissions.server');
        const submissions = await expireSubmissions(supabaseAdmin).catch(e => { console.error('api submissions expiry', e); return { expired: -1 }; });
        const { dispatchAlerts } = await import('@/one/notify.server');
        const whatsappAlerts = await dispatchAlerts(supabaseAdmin).catch(e => { console.error('wa alerts', e); return { sent: 0, failed: -1 }; });
        const { resumeAccountDeletions } = await import('@/one/accountDeletion.server');
        const deletions = await resumeAccountDeletions(supabaseAdmin).catch(e => { console.error('account deletions', e); return { resumed: 0, stillFailing: -1 }; });
        const { reconcilePendingPayments } = await import('@/one/joonapay.server');
        const payments = await reconcilePendingPayments(supabaseAdmin as never).catch(e => { console.error('payment reconciliation', e); return { errors: -1 }; });
        const { reconcileCinetpayPending } = await import('@/one/cinetpay.server');
        const cinetpay = await reconcileCinetpayPending(supabaseAdmin as never).catch(e => { console.error('cinetpay reconciliation', e); return { errors: -1 }; });
        const { reconcileWavePending } = await import('@/one/wave.server');
        const wave = await reconcileWavePending(supabaseAdmin as never).catch(e => { console.error('wave reconciliation', e); return { errors: -1 }; });
        const { purgeSecurityData } = await import('@/one/authOtp.server');
        const purge = (await jobStep('security purge', () => purgeSecurityData(supabaseAdmin), { purged: false, failed: ['purge'] })).value;
        // Each step with its own verdict, so the back-office can show which one failed (the scheduler only sees « continuing »).
        const steps: Record<string, boolean> = {
          'purge': purge.failed.length === 0, 'reprises expirées': submissions.expired >= 0, 'calendrier fiscal': result.fiscalErrors === 0, 'suivis': follow.followupErrors === 0,
          'suppressions de compte': deletions.stillFailing === 0, 'événements partenaires': !('failed' in hooks && hooks.failed === -1), 'alertes WhatsApp': whatsappAlerts.failed !== -1,
          'paiements': payments?.errors !== -1, 'CinetPay': cinetpay?.errors !== -1, 'Wave': wave?.errors !== -1, 'rappels du guichet': desk.deskReminders !== -1,
        };
        const failedSteps = Object.entries(steps).filter(([, ok]) => !ok).map(([name]) => name);
        const success = failedSteps.length === 0;
        try { const { release } = await import('@/one/automation.server'); await release(supabaseAdmin as never, 'daily', { outcome: success ? 'réussi' : 'échec', failedSteps: failedSteps.join(', ') || 'aucune' }); }
        catch (e) { console.error('daily job state', e instanceof Error ? e.message : ''); }
        return jobResponse(success, { ...result, ...desk, ...follow, webhooks: hooks, submissions, whatsappAlerts, deletions, payments, cinetpay, wave, purgeFailed: purge.failed });
      }),
    },
  },
});
