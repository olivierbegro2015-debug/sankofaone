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
          const sweep = await runStaffAlertSweep(supabaseAdmin);
          // C11.03 : tâche confiée sans accusé depuis 10 minutes → le suppléant est prévenu (une panne ici ne bloque pas les alertes).
          const { runOpsEscalations } = await import('@/one/opsQueue.server');
          const esc = await runOpsEscalations(supabaseAdmin).catch(e => { console.error('ops escalations', (e as Error).message); return { escalated: -1 }; });
          // WhatsApp: the translation of a traditional language asked for by someone is prepared here, one per run.
          const { produceWaTranslations } = await import('@/one/whatsappTrad.server');
          const wa = await produceWaTranslations(supabaseAdmin).catch(e => { console.error('whatsapp translations', (e as Error).message); return { waTranslated: null }; });
          // Réponses et messages WhatsApp en échec : repris même quand personne d'autre n'écrit.
          const { processPendingDeliveries } = await import('@/one/whatsappInbox.server');
          const catchUp = await processPendingDeliveries(supabaseAdmin, { limit: 10, budgetMs: 4000 }).catch(e => { console.error('whatsapp catch-up', (e as Error).message); return { processed: -1, failed: 0 }; });
          return Response.json({ success: true, ...sweep, ...esc, ...wa, waRecovered: catchUp.processed });
        } catch (e) {
          console.error('staff alerts', (e as Error).message);
          return Response.json({ success: false }, { status: 500 });
        }
      }),
    },
  },
});
