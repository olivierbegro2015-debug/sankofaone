// Server-only choice of the WhatsApp channel. Two ways to reach the same WhatsApp Business number:
// - "gateway": the Lovable WhatsApp Business connection (LOVABLE_API_KEY + WHATSAPP_API_KEY). No Meta token,
//   app secret, phone-number id or WABA id is handled here; the gateway injects them. Works with a number that
//   stays on the WhatsApp Business phone app (coexistence).
// - "meta": direct Meta Cloud API secrets (legacy path kept intact).
// The gateway wins when both exist. Secrets are read per call and never logged or returned.
export const WA_GATEWAY_URL = 'https://connector-gateway.lovable.dev/whatsapp';
const DEFAULT_GRAPH_VERSION = 'v25.0';
export type WaMode = 'gateway' | 'meta';
export type WaTarget = 'messages' | 'phone' | 'templates' | 'subscribed';

const phoneIdOk = (v: string | undefined) => /^[0-9]{5,30}$/.test(v ?? '');

export function waMode(): WaMode | null {
  if (process.env['LOVABLE_API_KEY'] && process.env['WHATSAPP_API_KEY']) return 'gateway';
  if (process.env['WHATSAPP_ACCESS_TOKEN'] && phoneIdOk(process.env['WHATSAPP_PHONE_NUMBER_ID'])) return 'meta';
  return null;
}

export function graphVersion(): string {
  return /^v\d{1,3}\.\d$/.test(process.env['WHATSAPP_GRAPH_VERSION'] ?? '') ? process.env['WHATSAPP_GRAPH_VERSION']! : DEFAULT_GRAPH_VERSION;
}

/** URL + auth headers for one WhatsApp API target, or null when that target is unavailable on the active channel. */
export function waEndpoint(target: WaTarget, query?: Record<string, string>): { url: string; headers: Record<string, string> } | null {
  const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query)}` : '';
  const mode = waMode();
  if (mode === 'gateway') {
    const path = target === 'messages' ? '/messages' : target === 'phone' ? '/phone_number' : target === 'templates' ? '/message_templates' : null;
    if (!path) return null; // subscription is managed by Lovable on this channel
    return { url: `${WA_GATEWAY_URL}${path}${qs}`, headers: { Authorization: `Bearer ${process.env['LOVABLE_API_KEY']}`, 'X-Connection-Api-Key': process.env['WHATSAPP_API_KEY']! } };
  }
  if (mode === 'meta') {
    const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID']!;
    const waba = process.env['WABA_ID'] ?? '';
    const node = target === 'messages' ? `${phoneId}/messages` : target === 'phone' ? phoneId
      : phoneIdOk(waba) ? (target === 'templates' ? `${waba}/message_templates` : `${waba}/subscribed_apps`) : null;
    if (!node) return null;
    return { url: `https://graph.facebook.com/${graphVersion()}/${node}${qs}`, headers: { Authorization: `Bearer ${process.env['WHATSAPP_ACCESS_TOKEN']}` } };
  }
  return null;
}

/** POST a JSON body to /messages on the active channel. */
export async function waPostMessage(body: unknown, timeoutMs = 8000): Promise<Response | null> {
  const ep = waEndpoint('messages');
  if (!ep) return null;
  return fetch(ep.url, { method: 'POST', signal: AbortSignal.timeout(timeoutMs), headers: { ...ep.headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

/** Short provider error code (HTTP status + Meta error code), never the body (it may echo the recipient). */
export function waErrorCode(status: number, text: string): string {
  let code = `HTTP_${status}`;
  try { const e = (JSON.parse(text) as { error?: { code?: number; error_subcode?: number } }).error; if (e?.code) code += `_${e.code}`; if (e?.error_subcode) code += `_${e.error_subcode}`; } catch { /* keep HTTP code */ }
  return code;
}
