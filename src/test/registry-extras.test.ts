import { describe, expect, it } from 'vitest';
import { registryExtraError, suretiesDueSoon } from '@/one/registryExtras';
describe('F33 bénéficiaires effectifs', () => {
  it('accepte 25 % en capital', () => expect(registryExtraError({ entryType: 'BENEFICIARY', holdingPct: '25', controlNature: 'CAPITAL' })).toBeNull());
  it('refuse plus de 100 %', () => expect(registryExtraError({ entryType: 'BENEFICIARY', holdingPct: '120', controlNature: 'CAPITAL' })).not.toBeNull());
});
describe('F41 sûretés', () => {
  it('refuse un montant nul', () => expect(registryExtraError({ entryType: 'SURETY', suretyType: 'GAGE', amount: '0' })).not.toBeNull());
  it('accepte une hypothèque', () => expect(registryExtraError({ entryType: 'SURETY', suretyType: 'HYPOTHEQUE', amount: '1000000' })).toBeNull());
  it('repère l’échéance proche', () => {
    const now = Date.parse('2027-01-01');
    const rows = [{ status: 'OPEN', data: { entryType: 'SURETY', expiryDate: '2027-01-20' } }, { status: 'OPEN', data: { entryType: 'SURETY', expiryDate: '2027-06-01' } }];
    expect(suretiesDueSoon(rows, now)).toHaveLength(1);
  });
});
