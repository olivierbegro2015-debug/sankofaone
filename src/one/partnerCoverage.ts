// C-01 (V6.3): partner coverage of the formalisation fee. Browser-safe rule, shared by checkout and tests.
// A partner-billed invitation covers only the business created from it, by the invited user,
// and only while the partner's agreement is countersigned by Legalis Africa.

export type CoverageItem = { userId: string | null; businessId: string | null; status: string; billing: string; partnerUserId: string };

export const isCoveredBy = (item: CoverageItem, userId: string, businessId: string, countersigned: ReadonlySet<string>) =>
  item.status === 'LINKED' && item.billing === 'PARTNER' && item.userId === userId && item.businessId === businessId && countersigned.has(item.partnerUserId);

export const coveringItem = (items: readonly CoverageItem[], userId: string, businessId: string, countersigned: ReadonlySet<string>) =>
  items.find(i => isCoveredBy(i, userId, businessId, countersigned)) ?? null;

export const CONVENTION_REQUIRED_MESSAGE = 'Ta convention doit être signée par toi et par Legalis Africa avant de prendre en charge les frais de tes clients.';
