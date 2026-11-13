// V5.4 (REC-028) : référentiel comptable par pays. Le SYSCOHADA révisé ne vaut que pour les 17 États OHADA ;
// ailleurs le moteur national n'existe pas encore et la fonction est annoncée « en préparation ».
import { COUNTRIES } from './countries';

export type AccountingFramework = { framework: 'SYSCOHADA' | 'NATIONAL_PENDING'; label: string };

export function accountingFramework(country: string): AccountingFramework {
  const ohada = COUNTRIES.find(c => c.code === country)?.ohada === true;
  return ohada
    ? { framework: 'SYSCOHADA', label: 'SYSCOHADA révisé (OHADA)' }
    : { framework: 'NATIONAL_PENDING', label: 'Normes comptables nationales — en préparation' };
}
