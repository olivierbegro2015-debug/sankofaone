import { describe, expect, it } from 'vitest';
import { isTurn, nextSigner, signatureJurisdiction, signersError } from './signingFlow';
describe('signature en série', () => {
  const s = [{ position: 2, status: 'WAITING' as const }, { position: 1, status: 'SIGNED' as const }, { position: 3, status: 'WAITING' as const }];
  it('fait signer dans l’ordre : le 2e après le 1er', () => { expect(nextSigner(s)?.position).toBe(2); expect(isTurn(s, 3)).toBe(false); expect(isTurn(s, 2)).toBe(true); });
  it('termine quand tous ont signé', () => { expect(nextSigner(s.map(x => ({ ...x, status: 'SIGNED' as const })))).toBeNull(); });
  it('refuse deux signataires avec le même e-mail', () => { expect(signersError([{ name: 'Awa', email: 'a@x.ci' }, { name: 'Kofi', email: 'A@x.ci' }])).toContain('différente'); });
  it('refuse plus de 10 signataires', () => { expect(signersError(Array.from({ length: 11 }, (_, i) => ({ name: 'Nom', email: `p${i}@x.ci` })))).toContain('10'); });
  it('réserve le cadre ivoirien à la CI, pas au Burkina ni au Ghana', () => {
    expect(signatureJurisdiction('CI')).toBe('CI');
    expect(signatureJurisdiction('BF')).toBe('NATIONAL_UNVERIFIED');
    expect(signatureJurisdiction('GH')).toBe('NATIONAL_UNVERIFIED');
  });
});
