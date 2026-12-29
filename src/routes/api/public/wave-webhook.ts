import { createFileRoute } from '@tanstack/react-router';
import { applyWavePayment, verifyWaveWebhook, waveConfig } from '@/one/wave.server';

// Wave Business webhook: verify Wave-Signature (or the shared-secret bearer) first, then re-fetch the session from Wave before any update.
export const Route = createFileRoute('/api/public/wave-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const cfg = waveConfig();
        if (!cfg) return new Response('not configured', { status: 503 });
        if (Number(request.headers.get('content-length') ?? '0') > 100_000) return new Response('too large', { status: 413 });
        const raw = await request.text();
        if (raw.length > 100_000 || !(await verifyWaveWebhook(raw, request.headers, cfg.secret))) {
          // Trace sans secret : de quoi comprendre un refus, rien qui puisse servir à imiter Wave.
          const sig = request.headers.get('wave-signature');
          console.warn('wave webhook refused', {
            bytes: raw.length,
            signature: sig ? `t=${/\bt=(\d+)/.exec(sig)?.[1] ?? '?'},v1=${(sig.match(/v1=/g) ?? []).length}` : 'absent',
            bearer: request.headers.get('authorization') ? 'present' : 'absent',
            type: /^[\s{]*"type"\s*:\s*"([^"]{0,60})/.exec(raw)?.[1] ?? '?',
          });
          return new Response('invalid signature', { status: 401 });
        }
        let body: { type?: string; data?: { id?: string } };
        try { body = JSON.parse(raw); } catch { return new Response('bad request', { status: 400 }); }
        if (!String(body.type ?? '').startsWith('checkout.session.') || !body.data?.id) return new Response('ok');
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const result = await applyWavePayment(supabaseAdmin as never, cfg, String(body.data.id));
        if (result === 'CHECK_FAILED') return new Response('check failed', { status: 502 });
        if (result === 'PERSISTENCE_FAILED') return new Response('persistence failed', { status: 500 });
        return new Response('ok');
      },
    },
  },
});
