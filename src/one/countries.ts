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
export const requiresStaffReview = (kind: string, status: string) =>
  ['formalizations', 'contracts', 'invoices'].includes(kind) && status === 'APPROVED';