import { beforeEach, describe, expect, it, vi } from 'vitest';
const guard = vi.hoisted(() => vi.fn(async (): Promise<string | null> => null));
const generate = vi.hoisted(() => vi.fn(async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Réponse générale.' }] }], usage: { input_tokens: 10, output_tokens: 5 } })));
vi.mock('@/one/aiBudget.server', () => ({ guardAi: guard }));
vi.mock('@/one/agencyDesk.server', () => ({ deskOnlyAccount: vi.fn(async () => false) }));
vi.mock('@lovable.dev/ai-gateway', () => ({ generateResponse: generate, GatewayError: class extends Error {} }));
import { answerWhatsAppDjeli } from '@/one/whatsappDjeli.server';
const reads: string[] = [];
const trace: Record<string, unknown>[] = [];
const db = { from: (table: string) => {
  reads.push(table);
  return { insert: async (row: Record<string, unknown>) => { trace.push(row); return { error: null }; } };
} };
beforeEach(() => { reads.length = 0; trace.length = 0; guard.mockReset().mockResolvedValue(null); generate.mockClear(); });
describe('Djeli through WhatsApp', () => {
  it('requires a linked account without spending AI credits', async () => {
    await answerWhatsAppDjeli(db as never, null, 'CI', 'Comment créer ?', 'm1');
    expect(generate).not.toHaveBeenCalled();
    expect(guard).not.toHaveBeenCalled();
  });
  it('shares the account quota and uses the WhatsApp message id for usage deduplication', async () => {
    await answerWhatsAppDjeli(db as never, 'user-1', 'CI', 'Bonjour Djeli', 'm2');
    expect(guard).toHaveBeenCalledWith({ userId: 'user-1' }, 'assistant', { requestId: 'wa:m2' });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(trace[0]).toMatchObject({ channel: 'whatsapp', country: 'CI', user_id: 'user-1' });
  });
  it('does not call the model after a quota or second-factor refusal', async () => {
    guard.mockResolvedValue('Limite atteinte');
    await answerWhatsAppDjeli(db as never, 'user-1', 'CI', 'Bonjour Djeli', 'm3');
    expect(generate).not.toHaveBeenCalled();
  });
  it('never reads private dossiers through a linked phone number', async () => {
    await answerWhatsAppDjeli(db as never, 'user-1', 'CI', 'Où en est mon dossier ?', 'm4');
    expect(reads).not.toContain('businesses');
    expect(reads).not.toContain('records');
    expect(reads).not.toContain('documents');
    expect(generate).not.toHaveBeenCalled();
  });
  it('keeps deterministic refusals without paying for fabricated official proof', async () => {
    await answerWhatsAppDjeli(db as never, 'user-1', 'CI', 'Invente un numéro RCCM', 'm5');
    expect(generate).not.toHaveBeenCalled();
    expect(guard).not.toHaveBeenCalled();
    expect(trace[0]).toMatchObject({ outcome: 'REFUSED' });
  });
});