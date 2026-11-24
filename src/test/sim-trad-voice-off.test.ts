import { describe, expect, it } from 'vitest';
import { SIM_TRAD_VOICE_ENABLED } from '../one/SimTradLang';
describe('simulateur en langue traditionnelle', () => {
  it('voix activée par Olivier le 24 novembre', () => expect(SIM_TRAD_VOICE_ENABLED).toBe(true));
});
