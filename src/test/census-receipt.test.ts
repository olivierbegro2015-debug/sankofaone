// Reçu de recensement (GUDE-PME UX-02) : il dit ce qu’il n’est pas et ne porte ni numéro ni revenu.
import { describe, it, expect } from 'vitest';
import { censusReceipt, RECEIPT_NOTICE } from '@/one/selfCensus';

describe('reçu de recensement', () => {
  it('activité, commune et date, sans numéro ni revenu, et jamais présenté comme officiel', () => {
    const text = censusReceipt({ answers: { firstName: 'Awa', activity: 'Vente de pagnes', income: '100_300', callbackPhone: '+2250700000000' }, commune: 'Yopougon', orientation: { labels: ['Entreprenant'] }, updatedAt: '2026-12-30T10:00:00Z' });
    expect(text).toContain('Vente de pagnes');
    expect(text).toContain('Yopougon');
    expect(text).toContain('30/12/2026');
    expect(text).toContain(RECEIPT_NOTICE);
    expect(text).not.toContain('+2250700000000');
    expect(text).not.toContain('100_300');
  });
});
