import { createFileRoute } from '@tanstack/react-router';

// WhatsApp Business deliveries. Two signed sources share this path:
// - the Lovable WhatsApp Business connection (X-Lovable-Delivery / X-Lovable-Event, verified with WHATSAPP_API_KEY);
// - direct Meta Cloud API (GET subscription check with hub.verify_token; POST X-Hub-Signature-256 on the raw body).
// Every verified delivery is stored in the inbox before processing; 200 only after durable storage and processing.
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
        const { receiveDelivery, processPendingDeliveries, validInboxHeaders, INBOX_MAX_BYTES } = await import('@/one/whatsappInbox.server');
        const deliveryHeader = request.headers.get('x-lovable-delivery');
        let deliveryId: string; let event: string; let payload: unknown; let source: 'gateway' | 'meta';

        if (deliveryHeader !== null) {
          // Lovable WhatsApp Business connection
          const secret = process.env['WHATSAPP_API_KEY'];
          if (!secret) return new Response('Not configured', { status: 503 });
          const eventHeader = request.headers.get('x-lovable-event');
          if (!validInboxHeaders(deliveryHeader, eventHeader)) return new Response('Bad request', { status: 400 });
          if (Number(request.headers.get('content-length') ?? '0') > INBOX_MAX_BYTES) return new Response('Payload too large', { status: 413 });
          const { verifyWebhookRequest, WebhookError } = await import('@lovable.dev/webhooks-js');
          try {
            ({ payload } = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: INBOX_MAX_BYTES }));
          } catch (e) {
            if (e instanceof WebhookError && e.code === 'body_too_large') return new Response('Payload too large', { status: 413 });
            if (e instanceof WebhookError && (e.code === 'invalid_json' || e.code === 'invalid_payload')) return new Response('Bad request', { status: 400 });
            return new Response('Invalid signature', { status: 401 });
          }
          if (!eventHeader) return new Response('Bad request', { status: 400 });
          deliveryId = deliveryHeader; event = eventHeader; source = 'gateway';
        } else {
          // Direct Meta Cloud API
          const { verifyMetaSignature, sha256Hex, MAX_WEBHOOK_BYTES } = await import('@/one/whatsapp.server');
          const secret = process.env['WHATSAPP_APP_SECRET'];
          if (!secret) return new Response('Not configured', { status: 503 });
          const { readWhatsAppBody, WhatsAppBodyTooLarge } = await import('@/one/whatsappRequest');
          let raw: Uint8Array;
          try { raw = await readWhatsAppBody(request, MAX_WEBHOOK_BYTES); }
          catch (error) { return new Response(error instanceof WhatsAppBodyTooLarge ? 'Payload too large' : 'Bad request', { status: error instanceof WhatsAppBodyTooLarge ? 413 : 400 }); }
          if (!(await verifyMetaSignature(raw, request.headers.get('x-hub-signature-256'), secret))) return new Response('Invalid signature', { status: 401 });
          const text = new TextDecoder().decode(raw);
          try { payload = JSON.parse(text); } catch { return new Response('Bad request', { status: 400 }); }
          deliveryId = `meta:${await sha256Hex(text)}`; event = 'meta.webhook'; source = 'meta';
        }
        if (!payload || typeof payload !== 'object') return new Response('Bad request', { status: 400 });
        const { whatsappPayloadSchema } = await import('@/one/whatsappRequest');
        if (!whatsappPayloadSchema.safeParse(payload).success) return new Response('Bad request', { status: 400 });

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        // srvx/Nitro attaches waitUntil to the request in the deployed Worker and dev server.
        const background = 'waitUntil' in request && typeof request.waitUntil === 'function'
          ? request.waitUntil.bind(request) as (work: Promise<unknown>) => void : null;
        try {
          await receiveDelivery(supabaseAdmin, deliveryId, event, payload, source, { storeOnly: Boolean(background) });
        } catch (error) {
          console.error('whatsapp webhook processing failed', error instanceof Error ? error.message : 'unknown');
          return new Response('Retry later', { status: 500 });
        }
        if (background) {
          background((async () => {
            try { await receiveDelivery(supabaseAdmin, deliveryId, event, payload, source); }
            catch { console.error('whatsapp background processing pending'); }
            await processPendingDeliveries(supabaseAdmin, { exclude: deliveryId, budgetMs: 1500 });
          })());
          return new Response('EVENT_RECEIVED', { status: 200 });
        }
        // Bounded catch-up of earlier unfinished deliveries (never blocks this acknowledgement on failure).
        try { await processPendingDeliveries(supabaseAdmin, { exclude: deliveryId, budgetMs: 1500 }); } catch { /* retried later */ }
        return new Response('EVENT_RECEIVED', { status: 200 });
      },
    },
  },
});
