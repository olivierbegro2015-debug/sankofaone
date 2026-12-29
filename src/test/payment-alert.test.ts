import { describe, expect, it } from 'vitest';
import { paymentAlert, paymentAlertBody, staffRecipients } from '@/one/staffAlerts';

describe('alerte de paiement pour l’équipe', () => {
  it('dit l’offre, le montant et le service de paiement', () => {
    expect(paymentAlert('TPE_AN').title).toBe('Paiement confirmé : Abonnement TPE (1 an)');
    expect(paymentAlertBody('LEGALIS AFRICA', 'CI', 50000, 'XOF', 'wave').replace(/\s/g, ' ')).toBe('LEGALIS AFRICA · CI · 50 000 FCFA · payé par Wave');
  });
  it('va à l’administrateur de tous les pays', () => {
    expect(staffRecipients([{ userId: 'olivier', scopes: ['ALL'] }, { userId: 'sn', scopes: ['SN'] }], 'CI')).toEqual(['olivier']);
  });
});
