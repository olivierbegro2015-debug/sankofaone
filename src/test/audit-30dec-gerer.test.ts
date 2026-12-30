import { describe, expect, it } from 'vitest';
import { carnetState, inputError, prepareOp, type CarnetOp } from '@/one/carnet';
import { creditReductions, invoiceCarnetDue } from '@/one/salesChain';
import { creditNoteError } from '@/one/invoiceNumber';
import { businessDay, isCalendarDate } from '@/one/businessDay';
import { wholeAmount } from '@/one/wholeAmount';

const INV = '11111111-1111-4111-8111-111111111111';
const sale: CarnetOp = { id: 's1', seq: 1, clientRef: `inv-${INV}`, kind: 'SALE', opDate: '2026-03-01', recordedAt: '2026-03-01T10:00:00Z', currency: 'XOF', amount: 17500, received: { CASH: 5000 }, account: null, toAccount: null, customer: 'Koné', allocations: [], label: '', reason: '', cancelsId: null, expected: null, author: 'Awa' };

describe('avoirs après écriture au carnet', () => {
  it('17 500 facturés, 5 000 reçus, avoir de 2 000 : il reste 10 500', () => {
    const reductions = creditReductions([sale], new Map([[INV, 15500]]));
    expect(carnetState([sale], reductions).totalDue).toBe(10500);
    expect(invoiceCarnetDue([sale], reductions).get(INV)).toBe(10500);
  });
  it('un avoir total sur un client qui a payé 5 000 lui laisse 5 000 d’avance, sans dette', () => {
    const s = carnetState([sale], creditReductions([sale], new Map([[INV, 0]])));
    expect(s.totalDue).toBe(0);
    expect(s.totalCredit).toBe(5000);
    expect(s.balances.CASH).toBe(5000);
  });
  it('on ne peut pas encaisser plus que ce qui reste après l’avoir', () => {
    const r = prepareOp([sale], { clientRef: 'regle-0001', kind: 'SETTLEMENT', opDate: '2026-03-02', amount: 12000, account: 'CASH', customer: 'Koné', allocations: [{ saleId: 's1', amount: 12000 }] }, '2026-03-02', 'XOF', creditReductions([sale], new Map([[INV, 15500]])));
    expect('error' in r).toBe(true);
  });
  it('le total des avoirs ne dépasse jamais la facture', () => {
    const invoice = { status: 'APPROVED', amount: 17500, isCredit: false };
    expect(creditNoteError(invoice, 17500, 0)).toBeNull();
    expect(creditNoteError(invoice, 1, 17500)).toContain('avoirs');
  });
});

describe('dates et montants', () => {
  it('refuse le 31 février', () => {
    expect(isCalendarDate('2026-02-31')).toBe(false);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(inputError({ clientRef: 'invalid-01', kind: 'EXPENSE', opDate: '2026-02-31', amount: 1000, account: 'CASH' }, '2026-03-10')?.field).toBe('opDate');
  });
  it('le jour est celui du pays de l’entreprise', () => {
    const late = new Date('2026-12-30T23:30:00Z');
    expect(businessDay('CI', late)).toBe('2026-12-30');
    expect(businessDay('CM', late)).toBe('2026-12-31');
  });
  it('ne transforme pas « 1000,50 » ou « -500 » en un autre montant', () => {
    expect(wholeAmount('85 000')).toBe('85000');
    expect(wholeAmount('1000,50')).toBeNull();
    expect(wholeAmount('-500')).toBeNull();
    expect(wholeAmount('1.5')).toBeNull();
  });
});
