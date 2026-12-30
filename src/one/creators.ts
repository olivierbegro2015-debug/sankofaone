// Browser-safe rules of the creator programme (cahier « Offres et Wave », pages 13-16). Preparation only:
// no code is accepted at checkout yet and no campaign can be activated (the database refuses an ACTIVE status).
export type Benefit = 'NONE' | 'PERCENT' | 'FIXED';
export type CampaignTerms = {
  discountType: Benefit; discountValue: number; maxDiscount: number;
  commissionType: Benefit; commissionValue: number;
  maxUses: number; discountBudget: number; commissionBudget: number;
};

/** Customer discount on the Sankofa fees, never below the protected minimum (« plancher »). */
export function campaignDiscount(t: CampaignTerms, price: number, floor = 0): number {
  const raw = t.discountType === 'PERCENT' ? Math.floor(price * t.discountValue / 100) : t.discountType === 'FIXED' ? t.discountValue : 0;
  const capped = t.maxDiscount > 0 ? Math.min(raw, t.maxDiscount) : raw;
  return Math.max(0, Math.min(capped, price - floor));
}

/** Commission on the net fees actually collected (after the discount). */
export function campaignCommission(t: CampaignTerms, netFees: number): number {
  const raw = t.commissionType === 'PERCENT' ? Math.floor(netFees * t.commissionValue / 100) : t.commissionType === 'FIXED' ? t.commissionValue : 0;
  return Math.max(0, Math.min(raw, netFees));
}

export function simulateCampaign(t: CampaignTerms, price: number, floor = 0) {
  const discount = campaignDiscount(t, price, floor);
  const toPay = price - discount;
  const commission = campaignCommission(t, toPay);
  return { price, discount, capped: discount < campaignDiscount(t, price, 0), toPay, commission, left: toPay - commission };
}

export function campaignError(t: CampaignTerms & { code: string; startsOn: string; endsOn: string }): string | null {
  if (!/^[A-Z0-9]{3,20}$/.test(t.code)) return 'Code : 3 à 20 lettres ou chiffres.';
  if (!t.startsOn || !t.endsOn || t.endsOn < t.startsOn) return 'La campagne a une date de début et une date de fin, dans l’ordre.';
  if (t.discountType === 'NONE' && t.commissionType === 'NONE') return 'Choisis une remise client, une commission créateur, ou les deux.';
  if (t.discountType === 'PERCENT' && (t.discountValue < 1 || t.discountValue > 50)) return 'Remise en pourcentage : de 1 à 50.';
  if (t.commissionType === 'PERCENT' && (t.commissionValue < 1 || t.commissionValue > 50)) return 'Commission en pourcentage : de 1 à 50.';
  if (!Number.isSafeInteger(t.maxUses) || t.maxUses < 1) return 'Nombre maximum d’utilisations : au moins 1.';
  if (t.discountType !== 'NONE' && t.discountBudget <= 0) return 'Indique le budget des remises.';
  if (t.commissionType !== 'NONE' && t.commissionBudget <= 0) return 'Indique le budget des commissions.';
  return null;
}
