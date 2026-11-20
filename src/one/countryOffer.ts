// Browser-safe per-country offer cards: the lines shown under each Sankofa amount follow the selected country
// (national documents, filing desk, tax identifier, available reminders, contract law, local experts).
// Ivorian lines stay in Welcome (validated CI offer); nothing here promises a CI-only service elsewhere.
import { countryPack } from './countries';
import { authorityShort, receiveDocs } from './countryJourney';
import { fiscalId } from './fiscalId';
import { fiscalRules } from './fiscal';
import { persona } from './djeliPersona';
import { formalizationOffered } from './serviceLevel';
import { L } from './appI18n';
import type { UiLang } from './i18n';

const W = {
  fr: { fee: 'Honoraires de formalisation, hors frais {desk}', filing: 'Dépôt et suivi du dossier · {desk}', invoices: 'Factures et devis numérotés, avec ton {tax}', cash: 'Journal de caisse et suivi des recettes / dépenses', fiscalFull: 'Calendrier fiscal automatique avec rappels d’échéances', fiscalOhada: 'Rappel OHADA : approbation des comptes annuels', reminders: 'Rappels de fins de contrats et d’échéances', vault: 'Coffre-fort de documents et signature électronique', ai: '{ai}, l’assistant IA, dans ta langue', allTpe: 'Tout ce qui est inclus dans l’offre TPE', reviewOhada: 'Revue de tes contrats par {ai} selon le droit OHADA', reviewNat: 'Revue de tes contrats par {ai} selon le droit national', permits: 'Suivi des autorisations, licences et échéances juridiques', funding: 'Dossiers de financement et opportunités d’affaires', experts: 'Rendez-vous avec des experts vérifiés de ton pays', allPme: 'Tout ce qui est inclus dans l’offre PME', multi: 'Plusieurs entités et pays', dedicated: 'Accompagnement juridique, fiscal et comptable par des experts de ton pays' },
  en: { fee: 'Formalization fees, excluding {desk} fees', filing: 'Filing and follow-up · {desk}', invoices: 'Numbered invoices and quotes with your {tax}', cash: 'Cash book and income / expense tracking', fiscalFull: 'Automatic tax calendar with deadline reminders', fiscalOhada: 'OHADA reminder: approval of annual accounts', reminders: 'Reminders for contract end dates and deadlines', vault: 'Document vault and e-signature', ai: '{ai}, the AI assistant, in your language', allTpe: 'Everything in the micro-business plan', reviewOhada: 'Contract review by {ai} under OHADA law', reviewNat: 'Contract review by {ai} under national law', permits: 'Tracking of permits, licences and legal deadlines', funding: 'Financing files and business opportunities', experts: 'Appointments with verified experts in your country', allPme: 'Everything in the SME plan', multi: 'Several entities and countries', dedicated: 'Legal, tax and accounting support from experts in your country' },
  pt: { fee: 'Honorários de formalização, sem taxas {desk}', filing: 'Depósito e acompanhamento · {desk}', invoices: 'Faturas e orçamentos numerados com o seu {tax}', cash: 'Livro de caixa e acompanhamento de receitas / despesas', fiscalFull: 'Calendário fiscal automático com lembretes de prazos', fiscalOhada: 'Lembrete OHADA: aprovação das contas anuais', reminders: 'Lembretes de fim de contratos e prazos', vault: 'Cofre de documentos e assinatura eletrónica', ai: '{ai}, o assistente de IA, na sua língua', allTpe: 'Tudo o que inclui a oferta microempresa', reviewOhada: 'Revisão dos seus contratos por {ai} segundo o direito OHADA', reviewNat: 'Revisão dos seus contratos por {ai} segundo o direito nacional', permits: 'Acompanhamento de autorizações, licenças e prazos jurídicos', funding: 'Dossiês de financiamento e oportunidades de negócio', experts: 'Marcações com especialistas verificados do seu país', allPme: 'Tudo o que inclui a oferta PME', multi: 'Várias entidades e países', dedicated: 'Acompanhamento jurídico, fiscal e contabilístico por especialistas do seu país' },
  es: { fee: 'Honorarios de formalización, sin tasas {desk}', filing: 'Presentación y seguimiento · {desk}', invoices: 'Facturas y presupuestos numerados con tu {tax}', cash: 'Libro de caja y seguimiento de ingresos / gastos', fiscalFull: 'Calendario fiscal automático con recordatorios', fiscalOhada: 'Recordatorio OHADA: aprobación de las cuentas anuales', reminders: 'Recordatorios de fin de contratos y plazos', vault: 'Caja fuerte de documentos y firma electrónica', ai: '{ai}, el asistente de IA, en tu idioma', allTpe: 'Todo lo incluido en la oferta microempresa', reviewOhada: 'Revisión de tus contratos por {ai} según el derecho OHADA', reviewNat: 'Revisión de tus contratos por {ai} según el derecho nacional', permits: 'Seguimiento de autorizaciones, licencias y plazos jurídicos', funding: 'Expedientes de financiación y oportunidades de negocio', experts: 'Citas con expertos verificados de tu país', allPme: 'Todo lo incluido en la oferta pyme', multi: 'Varias entidades y países', dedicated: 'Acompañamiento jurídico, fiscal y contable por expertos de tu país' },
  ar: { fee: 'أتعاب التأسيس، دون رسوم {desk}', filing: 'الإيداع والمتابعة · {desk}', invoices: 'فواتير وعروض أسعار مرقمة مع {tax} الخاص بك', cash: 'دفتر الصندوق ومتابعة الإيرادات والمصروفات', fiscalFull: 'تقويم ضريبي تلقائي مع تذكير بالمواعيد', fiscalOhada: 'تذكير أوهادا: المصادقة على الحسابات السنوية', reminders: 'تذكير بانتهاء العقود والمواعيد', vault: 'خزنة المستندات والتوقيع الإلكتروني', ai: '{ai}، المساعد الذكي، بلغتك', allTpe: 'كل ما يشمله عرض المقاولة الصغيرة', reviewOhada: 'مراجعة عقودك من طرف {ai} وفق قانون أوهادا', reviewNat: 'مراجعة عقودك من طرف {ai} وفق القانون الوطني', permits: 'متابعة التراخيص والرخص والمواعيد القانونية', funding: 'ملفات التمويل وفرص الأعمال', experts: 'مواعيد مع خبراء معتمدين في بلدك', allPme: 'كل ما يشمله عرض المؤسسات الصغيرة والمتوسطة', multi: 'عدة كيانات وبلدان', dedicated: 'مرافقة قانونية وضريبية ومحاسبية من خبراء بلدك' },
} satisfies Record<UiLang, Record<string, string>>;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

export type CountryOffer = { feeTitle: string; fee: string[]; tpe: string[]; pme: string[]; ge: string[] };

/** Lines under each amount for a country other than Côte d'Ivoire. */
export function countryOffer(code: string, lang: UiLang): CountryOffer {
  const w = W[lang] ?? W.fr;
  const ohada = Boolean(countryPack(code)?.ohada);
  const v = { desk: authorityShort(code), tax: fiscalId(code).short, ai: persona(code).name };
  const docs = receiveDocs(code).filter(d => !d.option).slice(0, -2).map(d => L(d.label)); // without the two Sankofa-wide closing lines
  const rules = fiscalRules(code, 'SARL');
  const national = rules.some(r => !r.id.startsWith('OHADA'));
  const fiscalLine = national ? w.fiscalFull : rules.length ? w.fiscalOhada : w.reminders;
  return {
    feeTitle: fill(w.fee, v),
    fee: formalizationOffered(code) ? [...docs, fill(w.filing, v)] : docs, // pays « information » : aucune promesse de dépôt
    tpe: [fill(w.invoices, v), w.cash, fiscalLine, w.vault, fill(w.ai, v)],
    pme: [w.allTpe, fill(ohada ? w.reviewOhada : w.reviewNat, v), w.permits, w.funding, w.experts],
    ge: [w.allPme, w.multi, w.dedicated],
  };
}
