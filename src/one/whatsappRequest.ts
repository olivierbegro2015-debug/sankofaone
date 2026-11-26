import { z } from 'zod';

export class WhatsAppBodyTooLarge extends Error {}

/** Bound the stream itself, even when Content-Length is absent or false. */
export async function readWhatsAppBody(request: Request, limit: number): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length') ?? '0') > limit) throw new WhatsAppBodyTooLarge();
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new WhatsAppBodyTooLarge(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

const id = z.string().min(1).max(200);
const message = z.object({
  id, from: z.string().regex(/^[0-9]{6,20}$/), type: z.string().min(1).max(80),
  timestamp: z.string().regex(/^[0-9]{1,12}$/).optional(),
  text: z.object({ body: z.string().max(4000) }).passthrough().optional(),
  audio: z.object({ id, mime_type: z.string().max(80).optional(), voice: z.boolean().optional() }).passthrough().optional(),
}).passthrough();

/** Preserve unknown fields/events in the inbox, but never silently truncate message batches. */
export const whatsappPayloadSchema = z.object({
  object: z.literal('whatsapp_business_account').optional(),
  entry: z.array(z.object({
    changes: z.array(z.object({
      field: z.string().min(1).max(80),
      value: z.object({
        metadata: z.object({ phone_number_id: z.string().regex(/^[0-9]{5,30}$/) }).passthrough().optional(),
        messages: z.array(message).max(50).optional(),
        statuses: z.array(z.object({ id, status: z.string().min(1).max(40) }).passthrough()).max(100).optional(),
        errors: z.array(z.object({}).passthrough()).max(20).optional(),
      }).passthrough(),
    }).passthrough()).max(20),
  }).passthrough()).max(20),
}).passthrough();