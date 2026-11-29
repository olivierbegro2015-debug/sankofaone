import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiAvailability, aiAllowed } from '@/one/aiAvailability.server';
import { reserveAi } from '@/one/aiBudget.server';
afterEach(() => vi.unstubAllEnvs());
describe('IA facultative sans bloquer le moteur métier', () => {
  it('AI_ENABLED=false désactive toutes les capacités IA', () => {
    expect(aiAvailability({ AI_ENABLED: 'false', DJELI_ENABLED: 'true' })).toEqual({ ai: false, djeli: false });
  });
  it('DJELI_ENABLED=false ne désactive pas les autres aides IA', () => {
    expect(aiAvailability({ DJELI_ENABLED: 'false' })).toEqual({ ai: true, djeli: false });
  });
  it('ne réserve aucun crédit ni quota quand AI_ENABLED est désactivé', async () => {
    vi.stubEnv('AI_ENABLED', 'false');
    const rpc = vi.fn();
    expect(await reserveAi({ rpc } as never, 'u:test', 'identity_ocr')).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
  it('désactive les vocaux Djeli sans désactiver les reçus', () => {
    vi.stubEnv('DJELI_ENABLED', 'false');
    expect(aiAllowed('whatsapp_voice')).toBe(false);
    expect(aiAllowed('receipt_ocr')).toBe(true);
  });
});