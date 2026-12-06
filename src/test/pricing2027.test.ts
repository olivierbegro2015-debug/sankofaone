import { describe, expect, it } from 'vitest';
import { PRICING_2027_LIVE, offerPrice, upgrade2027, tierIncludes, quotaAlert, priceForExisting, SERVICES_2027 } from '@/one/pricing2027';
import { PAYABLE } from '@/one/payments';

describe('offres 2027', () => {
  it('reste non publié', () => expect(PRICING_2027_LIVE).toBe(false));
  it('prix actuels inchangés', () => { expect(PAYABLE.TPE.amount).toBe(5_000); expect(PAYABLE.PME.amount).toBe(15_000); });
  it('BUSINESS PRO 30 000, annuel = 10 mois', () => { expect(offerPrice('BUSINESS_PRO', 'monthly')).toBe(30_000); expect(offerPrice('BUSINESS_PRO', 'annual')).toBe(300_000); expect(offerPrice('TPE', 'annual')).toBe(50_000); });
  it('ENTERPRISE dès 75 000, FREE gratuit, INSTITUTION sur devis', () => { expect(offerPrice('ENTERPRISE', 'annual')).toBe(750_000); expect(offerPrice('FREE', 'monthly')).toBe(0); expect(offerPrice('INSTITUTION', 'monthly')).toBeNull(); });
  it('upgrade TPE→PME 15 j sur 30 = 5 000', () => expect(upgrade2027('TPE', 'PME', 15, 30)).toBe(5_000));
  it('pas de downgrade payé', () => expect(upgrade2027('PME', 'TPE', 15, 30)).toBeNull());
  it('héritage des droits', () => { expect(tierIncludes('BUSINESS_PRO', 'PME')).toBe(true); expect(tierIncludes('TPE', 'PME')).toBe(false); });
  it('alertes 80/100 %', () => { expect(quotaAlert(79, 100)).toBeNull(); expect(quotaAlert(80, 100)).toBe(80); expect(quotaAlert(100, 100)).toBe(100); });
  it('ancien devis honoré', () => expect(priceForExisting(20_000, 10, 5, 35_000)).toBe(20_000));
  it('EI reste à 20 000', () => expect(SERVICES_2027.FORM_EI.amount).toBe(20_000));
});
