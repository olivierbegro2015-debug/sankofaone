import { describe, expect, it } from 'vitest';
import { conversationMode, windowLeftMs, SERVICE_WINDOW_MS } from '@/one/whatsappCenter';

describe('WhatsApp Business Center rules', () => {
  const now = Date.parse('2026-11-26T12:00:00Z');
  it('allows free text only within 24 hours of the client’s last message', () => {
    expect(windowLeftMs('2026-11-26T11:00:00Z', now)).toBe(SERVICE_WINDOW_MS - 3_600_000);
    expect(windowLeftMs('2026-11-25T11:59:00Z', now)).toBe(0);
    expect(windowLeftMs(null, now)).toBe(0);
  });
  it('distinguishes Djeli, a waiting request, an advisor and a closed conversation', () => {
    expect(conversationMode({ handoff_at: null, handoff_by: null, closed_at: null })).toBe('djeli');
    expect(conversationMode({ handoff_at: 'x', handoff_by: null, closed_at: null })).toBe('waiting');
    expect(conversationMode({ handoff_at: 'x', handoff_by: 'u', closed_at: null })).toBe('advisor');
    expect(conversationMode({ handoff_at: null, handoff_by: null, closed_at: 'x' })).toBe('closed');
  });
});
