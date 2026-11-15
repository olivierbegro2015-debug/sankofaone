import { describe, expect, it } from 'vitest';
import { receivables, reminderLinks, reminderText, waNumber } from '@/one/insights';
import type { RecordItem } from '@/one/types';

const inv = (data: Record<string, unknown>, daysAgo: number): RecordItem => ({ id: 'i' + daysAgo, kind: 'invoices', title: 'Facture 12', status: 'APPROVED', data, createdAt: new Date(Date.parse('2026-11-15T00:00:00Z') - daysAgo * 86_400_000).toISOString() } as unknown as RecordItem);

describe('relance des factures impayées', () => {
  it('marks an invoice late after 30 days and carries the customer contact', () => {
    const r = receivables([inv({ client: 'Awa', amount: 50_000, fneClientPhone: '+225 07 01 02 03 04' }, 31), inv({ client: 'Koffi', amount: 10_000 }, 5)], new Date('2026-11-15T00:00:00Z'));
    expect(r.items.map(i => [i.client, i.overdue])).toEqual([['Awa', true], ['Koffi', false]]);
    expect(r.items[0]!.phone).toBe('+225 07 01 02 03 04');
  });
  it('fills the message with the customer, the invoice, the amount and the business', () => {
    expect(reminderText('Bonjour {client}, la facture « {title} » de {amount}. {business}', { client: 'Awa', title: 'Facture 12', amount: '50 000 FCFA', business: 'Boutique Awa' }))
      .toBe('Bonjour Awa, la facture « Facture 12 » de 50 000 FCFA. Boutique Awa');
  });
  it('only uses international numbers for WhatsApp, never a guessed local number', () => {
    expect(waNumber('+225 07 01 02 03 04')).toBe('2250701020304');
    expect(waNumber('00225 0701020304')).toBe('2250701020304');
    expect(waNumber('07 01 02 03 04')).toBe('');
    expect(reminderLinks({ phone: '07 01 02 03 04', email: '' }, 'Bonjour', 'Rappel').whatsapp).toBe('https://wa.me/?text=Bonjour');
  });
  it('offers e-mail only with a valid address', () => {
    expect(reminderLinks({ phone: '', email: 'awa@exemple.ci' }, 'Bonjour', 'Rappel').email).toBe('mailto:awa@exemple.ci?subject=Rappel&body=Bonjour');
    expect(reminderLinks({ phone: '', email: 'awa' }, 'Bonjour', 'Rappel').email).toBeNull();
  });
});
