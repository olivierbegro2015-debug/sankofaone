import { createFileRoute } from '@tanstack/react-router';

// Meta WhatsApp Business Cloud API webhook.
// GET: subscription check (hub.verify_token). POST: X-Hub-Signature-256 verified on the raw body before any processing.
export const Route = createFileRoute('/api/public/whatsapp/webhook')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { safeEqual } = await import('@/one/whatsapp.server');
        const expected = process.env['WHATSAPP_VERIFY_TOKEN'];
        if (!expected) return new Response('Not configured', { status: 503 });
        const url = new URL(request.url);
        const mode = url.searchParams.get('hub.mode');
        const token = url.searchParams.get('hub.verify_token') ?? '';
        const challenge = url.searchParams.get('hub.challenge') ?? '';
        if (mode !== 'subscribe' || !safeEqual(token, expected) || !/^[A-Za-z0-9_-]{1,200}$/.test(challenge)) return new Response('Forbidden', { status: 403 });
        return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
      },
      POST: async ({ request }) => {
        const { verifyMetaSignature, processWebhook, MAX_WEBHOOK_BYTES } = await import('@/one/whatsapp.server');
        const secret = process.env['WHATSAPP_APP_SECRET'];
        if (!secret) return new Response('Not configured', { status: 503 });
        const declared = Number(request.headers.get('content-length') ?? '0');
        if (declared > MAX_WEBHOOK_BYTES) return new Response('Payload too large', { status: 413 });
        const raw = new Uint8Array(await request.arrayBuffer());
        if (raw.byteLength > MAX_WEBHOOK_BYTES) return new Response('Payload too large', { status: 413 });
        if (!(await verifyMetaSignature(raw, request.headers.get('x-hub-signature-256'), secret))) return new Response('Invalid signature', { status: 401 });
        let payload: unknown;
        try { payload = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response('Bad request', { status: 400 }); }
        if (!payload || typeof payload !== 'object') return new Response('Bad request', { status: 400 });
        try {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          await processWebhook(supabaseAdmin, payload as Parameters<typeof processWebhook>[1]);
          return new Response('EVENT_RECEIVED', { status: 200 });
        } catch (error) {
          console.error('whatsapp webhook processing failed', error instanceof Error ? error.message : 'unknown');
          return new Response('Retry later', { status: 500 });
        }
      },
    },
  },
});
