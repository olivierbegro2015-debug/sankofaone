// Country packs are preparatory; official integrations remain closed in every country.
export const COUNTRIES = [
  { code: 'CI', name: 'Côte d’Ivoire', currency: 'XOF', flag: '🇨🇮' },
  { code: 'SN', name: 'Sénégal', currency: 'XOF', flag: '🇸🇳' },
  { code: 'BJ', name: 'Bénin', currency: 'XOF', flag: '🇧🇯' },
  { code: 'TG', name: 'Togo', currency: 'XOF', flag: '🇹🇬' },
  { code: 'BF', name: 'Burkina Faso', currency: 'XOF', flag: '🇧🇫' },
  { code: 'ML', name: 'Mali', currency: 'XOF', flag: '🇲🇱' },
  { code: 'NE', name: 'Niger', currency: 'XOF', flag: '🇳🇪' },
  { code: 'GW', name: 'Guinée-Bissau', currency: 'XOF', flag: '🇬🇼' },
] as const;

export const countryPack = (code: string) => COUNTRIES.find(country => country.code === code);
export const countryName = (code: string) => countryPack(code)?.name ?? code;
export const NATIONAL_FORMALIZATION: Record<string, { authority: string; source: string; confirmed: boolean }> = {
  CI: { authority: 'CEPICI / RCCM', source: 'https://www.cepici.gouv.ci/creation_entreprise', confirmed: true },
  SN: { authority: 'APIX · Bureau de création d’entreprise', source: 'https://investinsenegal.sn/services/creation-dentreprise/', confirmed: true },
  BJ: { authority: 'APIEx · GUFE', source: 'https://monentreprise.bj/', confirmed: true },
  TG: { authority: 'Centre de formalités des entreprises', source: 'https://www.cfetogo.tg/', confirmed: true },
  BF: { authority: 'CEFORE · Maison de l’entreprise', source: 'https://www.creerentreprise.me.bf/', confirmed: true },
  ML: { authority: 'API-Mali · Guichet unique', source: 'https://apimali.gov.ml/formalisation-2/', confirmed: true },
  NE: { authority: 'Maison de l’entreprise', source: 'https://mde.ne/', confirmed: true },
  GW: { authority: 'Autorité nationale à confirmer', source: '', confirmed: false },
};
export const requiresStaffReview = (kind: string, status: string) =>
  ['formalizations', 'contracts', 'invoices'].includes(kind) && status === 'APPROVED';