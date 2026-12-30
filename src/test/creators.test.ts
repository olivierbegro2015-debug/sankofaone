import { describe, expect, it } from 'vitest';
import { campaignError, simulateCampaign, type CampaignTerms } from '@/one/creators';

const awa: CampaignTerms = { discountType: 'PERCENT', discountValue: 10, maxDiscount: 0, commissionType: 'PERCENT', commissionValue: 10, maxUses: 100, discountBudget: 50_000, commissionBudget: 50_000 };

describe('programme créateurs (préparation)', () => {
  it('exemple du cahier : TPE 5 000, remise 500, à payer 4 500, commission 450', () => {
    expect(simulateCampaign(awa, 5_000)).toMatchObject({ discount: 500, toPay: 4_500, commission: 450, left: 4_050 });
  });
  it('OSC : la remise ne descend jamais sous le minimum', () => {
    expect(simulateCampaign(awa, 200_000, 200_000)).toMatchObject({ discount: 0, toPay: 200_000, capped: true });
    expect(simulateCampaign({ ...awa, discountValue: 50 }, 220_000, 200_000)).toMatchObject({ discount: 20_000, toPay: 200_000, capped: true });
  });
  it('une campagne sans dates, sans budget ou sans avantage est refusée', () => {
    const base = { ...awa, code: 'AWA10', startsOn: '2027-01-01', endsOn: '2027-01-31' };
    expect(campaignError(base)).toBeNull();
    expect(campaignError({ ...base, endsOn: '2026-12-01' })).not.toBeNull();
    expect(campaignError({ ...base, discountBudget: 0 })).not.toBeNull();
    expect(campaignError({ ...base, discountType: 'NONE', commissionType: 'NONE' })).not.toBeNull();
  });
});
