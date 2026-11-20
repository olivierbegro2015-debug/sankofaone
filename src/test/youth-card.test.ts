import { describe, expect, it } from 'vitest';
import { canAskAgain, cardLast4, decisionError, effectiveStatus, youthDiscount } from '@/one/youthCard';
import { professionTabs } from '@/one/partnerAccess';
import { CI_ONLY_PROFESSIONS } from '@/one/partnerProfessions';

const none = { formalisationPaid: false, subscriptionMonthsPaid: 0 };
describe('Carte Jeunes CIV', () => {
  it('formalisation : 25 % de 20 000 = 5 000 de remise, une seule fois', () => {
    expect(youthDiscount(20000, 'FORMALISATION', none)).toBe(5000);
    expect(youthDiscount(20000, 'FORMALISATION', { ...none, formalisationPaid: true })).toBe(0);
  });
  it('TPE : 20 % de 5 000 = 1 000 de remise ; PME : 3 000', () => {
    expect(youthDiscount(5000, 'TPE', none)).toBe(1000);
    expect(youthDiscount(15000, 'PME', none)).toBe(3000);
  });
  it('abonnement : plus de remise après 3 mois payés', () => expect(youthDiscount(5000, 'TPE', { ...none, subscriptionMonthsPaid: 3 })).toBe(0));
  it('les modifications d’entreprise ne sont pas remisées', () => expect(youthDiscount(20000, 'MODIFICATION', none)).toBe(0));
  it('une carte est validée seulement après contrôle Business Pro et référence', () => {
    expect(decisionError('pending', { to: 'verified', verificationRef: 'BP-001' }, '2026-11-20')).not.toBeNull();
    expect(decisionError('pending', { to: 'verified', verificationRef: 'BP-001', checkedInBusinessPro: true }, '2026-11-20')).toBeNull();
  });
  it('un refus doit donner sa raison', () => expect(decisionError('pending', { to: 'rejected' }, '2026-11-20')).not.toBeNull());
  it('une carte refusée ne peut pas passer directement à vérifiée', () => expect(decisionError('rejected', { to: 'verified', verificationRef: 'BP-1', checkedInBusinessPro: true }, '2026-11-20')).not.toBeNull());
  it('une carte vérifiée dont la date est passée est expirée', () => expect(effectiveStatus('verified', '2026-11-19', '2026-11-20')).toBe('expired'));
  it('5 demandes au plus', () => { expect(canAskAgain('rejected', 4)).toBe(true); expect(canAskAgain('rejected', 5)).toBe(false); });
  it('seuls les 4 derniers caractères sont gardés', () => expect(cardLast4('cj-2026-00ab12')).toBe('AB12'));
  it('l’opérateur Carte Jeunes a son onglet et exerce en Côte d’Ivoire seulement', () => {
    expect(professionTabs('carte_jeunes')).toContain('carte_jeunes');
    expect(CI_ONLY_PROFESSIONS).toContain('carte_jeunes');
  });
});
