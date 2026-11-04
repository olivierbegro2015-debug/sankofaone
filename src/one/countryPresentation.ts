import { countryPack } from './countries';
import type { UiLang } from './i18n';

export const NATIONAL_WORDS = {
  fr: { documents: 'Pièces et documents nationaux', pending: 'Liste nationale à confirmer selon la forme juridique, l’activité et la situation du dirigeant. Aucun dossier ivoirien n’est transposé.', tariff: 'Tarif local sur devis', fees: 'Hors frais administratifs nationaux', create: 'Préparation du dossier selon les exigences nationales', secure: 'Contrats selon les modèles et règles nationales validés', unknown: 'Organisme et formalités à confirmer auprès des autorités locales', small: 'Budget de démarrage limité', medium: 'Budget de démarrage intermédiaire', large: 'Budget de démarrage important' },
  en: { documents: 'National documents and requirements', pending: 'National requirements must be confirmed for the legal form, activity and director’s circumstances. Ivorian requirements are not transferred.', tariff: 'Local price on quotation', fees: 'Excluding national administrative fees', create: 'File preparation according to national requirements', secure: 'Contracts using validated national templates and rules', unknown: 'Authority and procedures to be confirmed locally', small: 'Limited starting budget', medium: 'Medium starting budget', large: 'Substantial starting budget' },
  pt: { documents: 'Documentos e requisitos nacionais', pending: 'Confirmar os requisitos segundo a forma jurídica, atividade e situação do dirigente. Os requisitos marfinenses não são transpostos.', tariff: 'Preço local sob orçamento', fees: 'Sem taxas administrativas nacionais', create: 'Preparação do processo segundo os requisitos nacionais', secure: 'Contratos segundo modelos e regras nacionais validados', unknown: 'Organismo e procedimentos a confirmar localmente', small: 'Orçamento inicial limitado', medium: 'Orçamento inicial intermédio', large: 'Orçamento inicial elevado' },
  es: { documents: 'Documentos y requisitos nacionales', pending: 'Confirmar los requisitos según la forma jurídica, actividad y situación del dirigente. No se trasladan los requisitos marfileños.', tariff: 'Precio local bajo presupuesto', fees: 'Sin tasas administrativas nacionales', create: 'Preparación del expediente según requisitos nacionales', secure: 'Contratos según modelos y normas nacionales validados', unknown: 'Organismo y trámites por confirmar localmente', small: 'Presupuesto inicial limitado', medium: 'Presupuesto inicial intermedio', large: 'Presupuesto inicial elevado' },
  ar: { documents: 'الوثائق والمتطلبات الوطنية', pending: 'تُؤكد المتطلبات حسب الشكل القانوني والنشاط ووضع المدير. لا تُنقل المتطلبات الإيفوارية إلى هذا البلد.', tariff: 'السعر المحلي حسب عرض السعر', fees: 'دون الرسوم الإدارية الوطنية', create: 'إعداد الملف وفق المتطلبات الوطنية', secure: 'عقود وفق النماذج والقواعد الوطنية المعتمدة', unknown: 'تُؤكد الجهة والإجراءات لدى السلطات المحلية', small: 'ميزانية بدء محدودة', medium: 'ميزانية بدء متوسطة', large: 'ميزانية بدء كبيرة' },
} satisfies Record<UiLang, Record<string, string>>;

/** No invented exchange rates: fixed XOF tariffs remain XOF; other currencies require an approved quote. */
export function localTariff(code: string, xofAmount: number, lang: UiLang) {
  const currency = countryPack(code)?.currency;
  if (!currency) return NATIONAL_WORDS[lang].tariff;
  return currency === 'XOF'
    ? `${xofAmount.toLocaleString('fr-FR')} FCFA (XOF)`
    : `${NATIONAL_WORDS[lang].tariff} · ${currency}`;
}
export const canUseIvorianFees = (code: string) => code === 'CI';