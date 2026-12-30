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

// Monnaies récentes que certains navigateurs ne nomment pas : sans ces noms fixes, la page change entre serveur et navigateur.
const RECENT_CURRENCY_NAMES: Record<string, Record<UiLang, string>> = {
  SLE: { fr: 'leone sierra-léonais', en: 'Sierra Leonean Leone', pt: 'leone de Serra Leoa', es: 'leona sierraleonesa', ar: 'ليون سيراليوني' },
  ZWG: { fr: 'or du Zimbabwe', en: 'Zimbabwean Gold', pt: 'ouro zimbabuense', es: 'oro zimbabuense', ar: 'ذهب زيمبابوي' },
};
/** Currency name in the reader's language (« cedi ghanéen »), FCFA for the CFA franc zones. */
export function currencyName(iso: string, lang: UiLang): string {
  if (isCfa(iso)) return 'FCFA';
  const recent = RECENT_CURRENCY_NAMES[iso]?.[lang];
  if (recent) return recent;
  try { return new Intl.DisplayNames([lang === 'ar' ? 'ar' : NUM_LOCALE[lang] ?? 'fr-FR'], { type: 'currency' }).of(iso) ?? iso; } catch { return iso; }
}
export const canUseIvorianFees = (code: string) => code === 'CI';
/** Price actually charged (always FCFA) followed by the country-currency equivalent, e.g. « 5 000 FCFA (≈ 98 GHS) ». */
export function payableTariff(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null) {
  // Owner decision (6 Dec 2026): outside the CFA zones, prices show only the national currency, never FCFA.
  return localTariff(code, xofAmount, lang, rates);
}

/** The confirmation shown before checkout, in the reader's language. The figure is the base price: tax and discounts are applied by the server. */
const CHARGE_WORDS: Record<UiLang, { web: (xof: string, local: string | null) => string; local: (amount: string | null, currency: string) => string }> = {
  fr: {
    web: (xof, local) => `Montant demandé au paiement, avant taxe et remise éventuelles : ${xof} XOF (franc CFA, FCFA)${local ? ` — environ ${local} au taux indicatif` : ''}. Ta banque ou ton opérateur Mobile Money peut appliquer son propre taux de change et des frais. Continuer ?`,
    local: (amount, currency) => `Montant à payer, avant taxe et remise éventuelles : ${amount ?? `en ${currency} (taux du jour indisponible)`}. Le montant exact dans ta monnaie peut varier selon le taux et les frais de ta banque ou de ton opérateur Mobile Money. Continuer ?`,
  },
  en: {
    web: (xof, local) => `Amount requested at checkout, before any tax or discount: ${xof} XOF (CFA franc, FCFA)${local ? ` — about ${local} at the indicative rate` : ''}. Your bank or Mobile Money operator may apply its own exchange rate and fees. Continue?`,
    local: (amount, currency) => `Amount to pay, before any tax or discount: ${amount ?? `in ${currency} (today’s rate unavailable)`}. The exact amount in your currency may vary with the rate and fees of your bank or Mobile Money operator. Continue?`,
  },
  pt: {
    web: (xof, local) => `Montante pedido no pagamento, antes de imposto ou desconto: ${xof} XOF (franco CFA, FCFA)${local ? ` — cerca de ${local} à taxa indicativa` : ''}. O seu banco ou operador Mobile Money pode aplicar a sua própria taxa de câmbio e comissões. Continuar?`,
    local: (amount, currency) => `Montante a pagar, antes de imposto ou desconto: ${amount ?? `em ${currency} (taxa do dia indisponível)`}. O montante exato na sua moeda pode variar conforme a taxa e as comissões do seu banco ou operador Mobile Money. Continuar?`,
  },
  es: {
    web: (xof, local) => `Importe solicitado al pagar, antes de impuestos o descuentos: ${xof} XOF (franco CFA, FCFA)${local ? ` — unos ${local} al tipo indicativo` : ''}. Tu banco u operador Mobile Money puede aplicar su propio tipo de cambio y comisiones. ¿Continuar?`,
    local: (amount, currency) => `Importe a pagar, antes de impuestos o descuentos: ${amount ?? `en ${currency} (tipo del día no disponible)`}. El importe exacto en tu moneda puede variar según el tipo y las comisiones de tu banco u operador Mobile Money. ¿Continuar?`,
  },
  ar: {
    web: (xof, local) => `المبلغ المطلوب عند الدفع، قبل أي ضريبة أو خصم: ${xof} XOF (الفرنك الأفريقي، FCFA)${local ? ` — حوالي ${local} بسعر استرشادي` : ''}. قد يطبّق مصرفك أو مشغّل المال عبر الهاتف سعر صرف ورسومًا خاصة. هل تتابع؟`,
    local: (amount, currency) => `المبلغ الواجب دفعه، قبل أي ضريبة أو خصم: ${amount ?? `بعملة ${currency} (سعر اليوم غير متاح)`}. قد يختلف المبلغ الدقيق بعملتك حسب السعر ورسوم مصرفك أو مشغّل المال عبر الهاتف. هل تتابع؟`,
  },
};

/**
 * Outside the CFA zones the displayed price is a local-currency estimate while the checkout charges FCFA:
 * the charged currency must be shown before the payer is sent to checkout. Null in CFA zones.
 */
export function chargeNotice(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null): string | null {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return null;
  const local = localTariff(code, xofAmount, lang, rates);
  return (CHARGE_WORDS[lang] ?? CHARGE_WORDS.fr).web(num(xofAmount, lang), local.startsWith('…') ? null : local.replace(/^≈ /, ''));
}

/** WhatsApp variant (owner decision, 6 Dec 2026): outside the CFA zones only the national currency is named. */
export function chargeNoticeLocalOnly(code: string, xofAmount: number, lang: UiLang, rates?: Rates | null): string | null {
  const currency = countryPack(code)?.currency;
  if (!currency || isCfa(currency)) return null;
  const local = localTariff(code, xofAmount, lang, rates);
  return (CHARGE_WORDS[lang] ?? CHARGE_WORDS.fr).local(local.startsWith('…') ? null : local, currencyName(currency, lang));
}
