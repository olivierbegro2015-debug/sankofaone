import { describe, expect, it } from 'vitest';
import { nextReplyStatus } from '@/one/whatsappReplies';

describe('statut des réponses WhatsApp dans l’historique', () => {
  it('suit la progression envoyé → remis → lu', () => {
    expect(nextReplyStatus('queued', 'sent')).toBe('sent');
    expect(nextReplyStatus('accepted', 'delivered')).toBe('delivered');
    expect(nextReplyStatus('delivered', 'read')).toBe('read');
  });
  it('un statut tardif ne fait jamais reculer', () => {
    expect(nextReplyStatus('read', 'sent')).toBeNull();
    expect(nextReplyStatus('read', 'delivered')).toBeNull();
  });
  it('un échec est noté sauf si la réponse est déjà remise', () => {
    expect(nextReplyStatus('sent', 'failed')).toBe('failed');
    expect(nextReplyStatus('read', 'failed')).toBeNull();
  });
  it('ignore un statut inconnu', () => {
    expect(nextReplyStatus('queued', 'bizarre')).toBeNull();
  });
});
