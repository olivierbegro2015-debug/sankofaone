import { describe, expect, it } from 'vitest';
import { SIM_TRAD_VOICE_ENABLED } from '../one/SimTradLang';
describe('simulateur en langue traditionnelle', () => {
  it('reste à l’écrit tant que locuteurs et droits des moteurs ne sont pas validés', () => expect(SIM_TRAD_VOICE_ENABLED).toBe(false));
});
