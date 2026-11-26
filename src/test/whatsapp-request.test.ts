import { describe, expect, it } from 'vitest';
import { readWhatsAppBody, WhatsAppBodyTooLarge, whatsappPayloadSchema } from '@/one/whatsappRequest';
import { inboundReplyTime, replyExpired } from '@/one/whatsappReplies';

describe('WhatsApp request bounds', () => {
  it('rejects oversized streamed bodies without Content-Length', async () => {
    const req = new Request('https://example.test', { method: 'POST', body: 'abcdef' });
    await expect(readWhatsAppBody(req, 5)).rejects.toBeInstanceOf(WhatsAppBodyTooLarge);
  });
  it('keeps the signed bytes intact within the limit', async () => {
    const req = new Request('https://example.test', { method: 'POST', body: 'é' });
    expect(new TextDecoder().decode(await readWhatsAppBody(req, 2))).toBe('é');
  });
  it('rejects malformed batches instead of processing or losing them', () => {
    expect(whatsappPayloadSchema.safeParse({ object: 'whatsapp_business_account', entry: {} }).success).toBe(false);
  });
});

describe('WhatsApp original service window', () => {
  const now = Date.parse('2026-11-26T14:00:00Z');
  it('does not reopen the 24-hour window when an old delivery is retried', () => {
    expect(inboundReplyTime(String((now - 24 * 3600_000) / 1000), now)).toBeNull();
  });
  it('uses the original message time for a recent delayed delivery', () => {
    expect(inboundReplyTime(String((now - 2 * 3600_000) / 1000), now)).toBe('2026-11-26T12:00:00.000Z');
  });
  it('fails closed on missing or future message timestamps', () => {
    expect(inboundReplyTime(undefined, now)).toBeNull();
    expect(inboundReplyTime(String((now + 1000) / 1000), now)).toBeNull();
    expect(replyExpired('invalid', now)).toBe(true);
  });
});