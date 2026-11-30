// Public authority destinations only. Never carry credentials or imply active API access.
import { FNE_SOURCE } from './eInvoice';

export const CI_TAX_PORTALS = [
  { id: 'e-impots', label: 'Aller sur e-Impôts', url: 'https://e-impots.gouv.ci' },
  { id: 'fne', label: 'Aller sur FNE', url: FNE_SOURCE.portal },
] as const;

export function taxPortalLinks(country: string) { return country === 'CI' ? CI_TAX_PORTALS : []; }