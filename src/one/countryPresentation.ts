import { countryPack } from './countries';
import type { UiLang } from './i18n';

export const NATIONAL_WORDS = {
  fr: { documents: 'Pièces et documents nationaux', pending: 'Liste nationale à confirmer selon la forme juridique, l’activité et la situation du dirigeant. Aucun dossier ivoirien n’est transposé.', tariff: 'Tarif local sur devis', fees: 'Hors frais administratifs nationaux', create: 'Préparation du dossier selon les exigences nationales', secure: 'Contrats selon les modèles et règles nationales validés', unknown: 'Organisme et formalités à confirmer auprès des autorités locales', small: 'Budget de démarrage limité', medium: 'Budget de démarrage intermédiaire', large: 'Budget de démarrage important' },
  en: { documents: 'National documents and requirements', pending: 'National requirements must be confirmed for the legal form, activity and director’s circumstances. Ivorian requirements are not transferred.', tariff: 'Local price on quotation', fees: 'Excluding national administrative fees', create: 'File preparation according to national requirements', secure: 'Contracts using validated national templates and rules', unknown: 'Authority and procedures to be confirmed locally', small: 'Limited starting budget', medium: 'Medium starting budget', large: 'Substantial starting budget' },
  pt: { documents: 'Documentos e requisitos nacionais', pending: 'Confirmar os requisitos segundo a forma jurídica, atividade e situação do dirigente. Os requisitos marfinenses não são transpostos.', tariff: 'Preço local sob orçamento', fees: 'Sem taxas administrativas nacionais', create: 'Preparação do processo segundo os requisitos nacionais', secure: 'Contratos segundo modelos e regras nacionais validados', unknown: 'Organismo e procedimentos a confirmar localmente', small: 'Orçamento inicial limitado', medium: 'Orçamento inicial intermédio', large: 'Orçamento inicial elevado' },
  es: { documents: 'Documentos y requisitos nacionales', pending: 'Confirmar los requisitos según la forma jurídica, actividad y situación del dirigente. No se trasladan los requisitos marfileños.', tariff: 'Precio local bajo presupuesto', fees: 'Sin tasas administrativas nacionales', create: 'Preparación del expediente según requisitos nacionales', secure: 'Contratos según modelos y normas nacionales validados', unknown: 'Organismo y trámites por confirmar localmente', small: 'Presupuesto inicial limitado', medium: 'Presupuesto inicial intermedio', large: 'Presupuesto inicial elevado' },
  ar: { documents: 'الوثائق والمتطلبات الوطنية', pending: 'تُؤكد المتطلبات حسب الشكل القانوني والنشاط ووضع المدير. لا تُنقل المتطلبات الإيفوارية إلى هذا البلد.', tariff: 'السعر المحلي حسب عرض السعر', fees: 'دون الرسوم الإدارية الوطنية', create: 'إعداد الملف وفق المتطلبات الوطنية', secure: 'عقود وفق النماذج والقواعد الوطنية المعتمدة', unknown: 'تُؤكد الجهة والإجراءات لدى السلطات المحلية', small: 'ميزانية بدء محدودة', medium: 'ميزانية بدء متوسطة', large: 'ميزانية بدء كبيرة' },
} satisfies Record<UiLang, Record<string, string>>;

/** Monnaies arrimées à l'euro par traité (taux officiels fixes) : 1 EUR = 655,957 XOF/XAF. */
export const XOF_PER_EUR = 655.957;
export const FIXED_PEGS_PER_EUR: Record<string, number> = { XOF: 655.957, XAF: 655.957, KMF: 491.96775, CVE: 110.265, STN: 24.5 };
export type Rates = { perEur: Record<string, number>; date: string; unavailable?: true };
/** Set when the daily rate could not be read: prices then stay in FCFA instead of « … » forever. */
export const RATES_UNAVAILABLE: Rates = { perEur: {}, date: '', unavailable: true };
/** Montant en FCFA converti dans la monnaie du pays : taux fixe officiel si arrimage, sinon taux du jour publié (indicatif). */
export function convertXof(xofAmount: number, currency: string, rates?: Rates | null) {
  const perEur = FIXED_PEGS_PER_EUR[currency] ?? rates?.perEur[currency];
  if (!perEur) return null;
  return { amount: Math.round((xofAmount / XOF_PER_EUR) * perEur), fixed: currency in FIXED_PEGS_PER_EUR };
}
const NUM_LOCALE: Record<UiLang, string> = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT', es: 'es-ES', ar: 'fr-FR' };
const num = (n: number, lang: UiLang) => n.toLocaleString(NUM_LOCALE[lang] ?? 'fr-FR');
/** FCFA covers both XOF (UEMOA) and XAF (CEMAC) at the same treaty parity. */
const isCfa = (currency?: string) => !currency || currency === 'XOF' || currency === 'XAF';

/** Sankofa amount (set in FCFA) shown in the country's own currency; « … » until the daily rate is loaded. */
export function localTariff(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null) {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return `${num(xofAmount, lang)} FCFA`;
  const c = convertXof(xofAmount, currency, rates);
  if (!c) return `… ${currency}`;
  return `${c.fixed ? '' : '≈ '}${num(c.amount, lang)} ${currency}`;
}

/** Rounded to two significant digits, for thresholds (budgets) rather than prices. */
export function roundNice(n: number): number {
  if (n < 100) return Math.round(n);
  const p = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}
/** A FCFA threshold in the country's currency, or null while the rate is unknown. */
export function localThreshold(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null): string | null {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return `${num(xofAmount, lang)} FCFA`;
  const c = convertXof(xofAmount, currency, rates);
  return c ? `${c.fixed ? '' : '≈ '}${num(roundNice(c.amount), lang)} ${currency}` : null;
}

/** Currency name in the reader's language (« cedi ghanéen »), FCFA for the CFA franc zones. */
export function currencyName(iso: string, lang: UiLang): string {
  if (isCfa(iso)) return 'FCFA';
  try { return new Intl.DisplayNames([lang === 'ar' ? 'ar' : NUM_LOCALE[lang] ?? 'fr-FR'], { type: 'currency' }).of(iso) ?? iso; } catch { return iso; }
}
export const canUseIvorianFees = (code: string) => code === 'CI';
/** Price actually charged (always FCFA) followed by the country-currency equivalent, e.g. « 5 000 FCFA (≈ 98 GHS) ». */
export function payableTariff(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null) {
  // Owner decision (6 Dec 2026): outside the CFA zones, prices show only the national currency, never FCFA.
  return localTariff(code, xofAmount, lang, rates);
}

/**
 * Outside the CFA zones the displayed price is a local-currency estimate while the checkout charges FCFA:
 * the exact charged amount and currency must be shown before the payer is sent to checkout. Null in CFA zones.
 */
export function chargeNotice(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null): string | null {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return null;
  const local = localTariff(code, xofAmount, lang, rates);
  return `Montant réellement demandé au paiement : ${num(xofAmount, lang)} XOF (franc CFA, FCFA)${local.startsWith('…') ? '' : ` — environ ${local.replace(/^≈ /, '')} au taux indicatif`}. Ta banque ou ton opérateur Mobile Money peut appliquer son propre taux de change et des frais. Continuer ?`;
}

/** WhatsApp variant (owner decision, 6 Dec 2026): outside the CFA zones only the national currency is named. */
export function chargeNoticeLocalOnly(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null): string | null {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return null;
  const local = localTariff(code, xofAmount, lang, rates);
  return `Montant à payer : ${local.startsWith('…') ? `en ${currencyName(currency, lang)} (taux du jour indisponible)` : local}. Le montant exact dans ta monnaie peut varier selon le taux et les frais de ta banque ou de ton opérateur Mobile Money. Continuer ?`;
}
