import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { runDjeliTurn, type DjeliTurn, type DjeliDeps } from '@/one/djeli.server';

// Capture production validators without running server infrastructure in the test browser.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    let validate: (data: unknown) => unknown = data => data;
    const chain = {
      middleware: () => chain,
      validator: (validator: (data: unknown) => unknown) => { validate = validator; return chain; },
      handler: () => ({ validate: (data: unknown) => validate(data) }),
    };
    return chain;
  },
}));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));

const { askAssistant, djeliSpeak } = await import('@/one/assistant.functions');
const { readIdentityDocument } = await import('@/one/identity.functions');
const validate = (fn: unknown, data: unknown): unknown =>
  (fn as { validate: (data: unknown) => unknown }).validate(data);
const MiB = 1024 * 1024;
// Explicit collection makes retained-memory checks independent of Vitest's GC schedule.
// This affects the test process only, never the app or its hosted runtime.
setFlagsFromString('--expose_gc');
const collect = runInNewContext('gc') as () => void;
let calls = 0;
let guards = 0;
let promptChars = 0;
const deps: DjeliDeps = {
  userDb: {} as DjeliDeps['userDb'],
  adminDb: { from: () => ({ insert: async () => ({ error: null }) }) } as unknown as DjeliDeps['adminDb'],
  guard: async () => { guards++; return null; },
  model: async (_, input) => { calls++; promptChars = Math.max(promptChars, input.length); return { text: 'Bonjour.' }; },
  systemPrompt: () => 'Réponds brièvement.',
};
beforeEach(() => { calls = 0; guards = 0; promptChars = 0; });

describe('IA : entrées volumineuses sans service externe', () => {
  it('valide et orchestre 64 conversations de 40 × 4 000 caractères, concurrence 8', async () => {
    const baseline = process.memoryUsage().rss;
    let peak = baseline;
    for (let batch = 0; batch < 8; batch++) {
      await Promise.all(Array.from({ length: 8 }, async (_, index) => {
        const messages = Array.from({ length: 40 }, (_, i) => ({
          role: i % 2 ? 'user' : 'assistant',
          content: `${batch}-${index}-${i} Bonjour `.padEnd(4000, 'é'),
        }));
        const data = validate(askAssistant, { lang: 'fr', country: 'CI', messages }) as Pick<DjeliTurn, 'lang' | 'country' | 'messages'>;
        const result = await runDjeliTurn({ ...data, langName: 'français', userId: 'local-test' }, deps);
        expect(result.ok).toBe(true);
        peak = Math.max(peak, process.memoryUsage().rss);
      }));
    }
    expect(calls).toBe(64);
    expect(guards).toBe(64);
    // Production history is truncated to 12 000 chars, plus the last 4 000-char question.
    expect(promptChars).toBeLessThan(25_000);
    expect(peak - baseline).toBeLessThan(96 * MiB);
    console.info('Conversations : hausse mémoire maximale (MiB)', (peak - baseline) / MiB);
  }, 20_000);

  it('valide et sérialise 12 images à la limite de 7 000 000 caractères, concurrence 2', async () => {
    collect();
    const baseline = process.memoryUsage().rss;
    let peak = baseline;
    let processed = 0;
    for (let batch = 0; batch < 6; batch++) {
      await Promise.all(Array.from({ length: 2 }, async (_, index) => {
        const contentBase64 = `${batch}${index}`.padEnd(7_000_000, 'A');
        const data = validate(readIdentityDocument, { mimeType: 'image/jpeg', contentBase64 }) as { mimeType: string; contentBase64: string };
        // Local transport encoding only: no OCR model or gateway call.
        const encoded = JSON.stringify({ image_url: `data:${data.mimeType};base64,${data.contentBase64}` });
        await Promise.resolve();
        peak = Math.max(peak, process.memoryUsage().rss);
        expect((JSON.parse(encoded) as { image_url: string }).image_url.length).toBe(7_000_023);
        peak = Math.max(peak, process.memoryUsage().rss);
        processed++;
      }));
      collect();
      expect(Math.max(0, process.memoryUsage().rss - baseline)).toBeLessThan(48 * MiB);
    }
    expect(processed).toBe(12);
    expect(peak - baseline).toBeLessThan(96 * MiB);
    console.info('Images : hausse mémoire maximale (MiB)', (peak - baseline) / MiB);
  }, 20_000);

  it.each([
    ['message de 1 000 000 caractères', askAssistant, { lang: 'fr', messages: [{ role: 'user', content: 'é'.repeat(1_000_000) }] }],
    ['41 messages', askAssistant, { lang: 'fr', messages: Array.from({ length: 41 }, () => ({ role: 'user', content: 'Bonjour' })) }],
    ['image de 7 000 001 caractères', readIdentityDocument, { mimeType: 'image/png', contentBase64: 'A'.repeat(7_000_001) }],
    ['image malformée volumineuse', readIdentityDocument, { mimeType: 'image/png', contentBase64: 'A'.repeat(1_000_000) + '<' }],
    ['voix de 3 001 caractères', djeliSpeak, { text: 'a'.repeat(3001), lang: 'fr' }],
  ])('refuse %s avant le traitement, même sur 100 tentatives', (_, fn, data) => {
    const downstream = vi.fn();
    for (let i = 0; i < 100; i++) {
      expect(() => { const accepted = validate(fn, data); downstream(accepted); }).toThrow();
    }
    expect(downstream).not.toHaveBeenCalled();
  }, 20_000);
});