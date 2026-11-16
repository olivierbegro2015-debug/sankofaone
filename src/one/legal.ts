// Informations légales et contacts de l'éditeur (fournis par Legalis Africa).
import { addTranslations } from './appI18n';
export const COMPANY = {
  name: 'LEGALIS AFRICA', form: 'Société à Responsabilité Limitée (SARL)', capital: '1 000 000 FCFA',
  rccm: 'CI-BAS-01-2022-B13-08119', registeredOn: '6 septembre 2022',
  seat: 'Grand-Bassam, quartier Mockeyville, Îlot 100, Lot 35, Côte d’Ivoire', postal: '01 BP 4024 Abidjan 01, Côte d’Ivoire',
  email: 'olivier.begro@legalisafrica1.com', phone: '+225 07 77 34 61 36', phoneHref: 'tel:+2250777346136',
  whatsappNumber: '+225 07 01 96 99 65', whatsapp: 'https://wa.me/2250701969965', manager: 'Olivier BEGRO', publisher: 'Olivier BEGRO, Gérant de LEGALIS AFRICA',
  site: 'https://www.legalisafrica1.com',
};
export const SOCIALS = [
  { id: 'whatsapp', label: 'WhatsApp', href: COMPANY.whatsapp },
  { id: 'linkedin', label: 'LinkedIn Sankofa One', href: 'https://www.linkedin.com/company/sankofa-sankofa-by-legalis-africa' },
  { id: 'linkedin', label: 'LinkedIn Legalis Africa', href: 'https://www.linkedin.com/company/legalis-africa' },
] as const;

// The publisher's address follows the interface language (country's modern official language by default).
addTranslations({
  'Grand-Bassam, quartier Mockeyville, Îlot 100, Lot 35, Côte d’Ivoire': ['Grand-Bassam, Mockeyville district, Block 100, Lot 35, Côte d’Ivoire', 'Grand-Bassam, bairro Mockeyville, Quarteirão 100, Lote 35, Costa do Marfim', 'Grand-Bassam, barrio Mockeyville, Manzana 100, Lote 35, Costa de Marfil', 'غران بسام، حي موكيفيل، المربع 100، القطعة 35، كوت ديفوار'],
  '01 BP 4024 Abidjan 01, Côte d’Ivoire': ['01 BP 4024 Abidjan 01, Côte d’Ivoire', '01 BP 4024 Abidjan 01, Costa do Marfim', '01 BP 4024 Abidjan 01, Costa de Marfil', '01 BP 4024 أبيدجان 01، كوت ديفوار'],
  'Grand-Bassam, Côte d’Ivoire': ['Grand-Bassam, Côte d’Ivoire', 'Grand-Bassam, Costa do Marfim', 'Grand-Bassam, Costa de Marfil', 'غران بسام، كوت ديفوار'],
});
