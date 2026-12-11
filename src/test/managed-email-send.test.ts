import { afterEach, expect, it, vi } from 'vitest';
const send = vi.hoisted(() => vi.fn());
vi.mock('@lovable.dev/email-js', () => ({ sendLovableEmail: send, cancelLovableEmail: vi.fn(), EmailAPIError: class extends Error {} }));
import { sendTemplateEmail } from '@/lib/email-templates/send-email';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it('renders a registered notification and uses the verified sender and event key', async () => {
  vi.stubEnv('LOVABLE_API_KEY', 'test-only-no-real-key');
  send.mockResolvedValue({ status: 'sent' });
  expect(await sendTemplateEmail('dossier-received', 'learner@example.com', { templateData: { lang: 'fr', company: 'Example', dossier: 'Example draft' }, idempotencyKey: 'test-event:1' })).toEqual({ sent: true });
  const message = send.mock.calls[0]?.[0];
  expect(message.from).toEqual({ name: 'SANKOFA ONE', address: 'noreply@sankofaone.com' });
  expect(message.sender_domain).toBe('sankofaone.com');
  expect(message.idempotency_key).toBe('test-event:1');
  expect(message.html).toContain('Example draft');
  expect(message.text).toContain('Example');
  expect(send).toHaveBeenCalledTimes(1);
});