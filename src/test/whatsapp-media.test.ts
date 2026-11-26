import { describe, expect, it } from 'vitest';
import { checkOutbound, inboundMediaRef } from '@/one/whatsappMedia';

describe('WhatsApp centre files', () => {
  it('reads an inbound document reference', () => {
    expect(inboundMediaRef({ type: 'document', document: { id: '123', mime_type: 'application/pdf', filename: 'statuts.pdf', caption: 'voici' } }))
      .toEqual({ kind: 'document', mediaId: '123', mime: 'application/pdf', filename: 'statuts.pdf', caption: 'voici' });
  });
  it('ignores text messages', () => { expect(inboundMediaRef({ type: 'text', text: { body: 'x' } })).toBeNull(); });
  it('limits photos to 5 MB', () => {
    expect(checkOutbound('image/jpeg', 5 * 1024 * 1024).ok).toBe(true);
    expect(checkOutbound('image/jpeg', 5 * 1024 * 1024 + 1).ok).toBe(false);
  });
  it('limits documents to 8 MB', () => {
    expect(checkOutbound('application/pdf', 8 * 1024 * 1024).ok).toBe(true);
    expect(checkOutbound('application/pdf', 8 * 1024 * 1024 + 1).ok).toBe(false);
  });
  it('refuses browser webm voice recordings', () => { expect(checkOutbound('audio/webm', 1000).ok).toBe(false); });
});
