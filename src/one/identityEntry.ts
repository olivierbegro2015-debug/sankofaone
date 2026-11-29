import type { IdentityOcr } from './identity.functions';

/** Empty user-entered values; never an OCR result or identity verification. */
export function manualIdentity(): IdentityOcr {
  return { documentType: 'INCONNU', surname: '', givenNames: '', birthDate: '', documentNumber: '', expiryDate: '', nationality: '', readable: false, expired: false };
}
export function identityEntryReady(entry: IdentityOcr, today: string): boolean {
  return ['CNI', 'PASSEPORT'].includes(entry.documentType) && Boolean(entry.surname.trim() && entry.documentNumber.trim()) && (!entry.expiryDate || (/^\d{4}-\d{2}-\d{2}$/.test(entry.expiryDate) && entry.expiryDate >= today));
}