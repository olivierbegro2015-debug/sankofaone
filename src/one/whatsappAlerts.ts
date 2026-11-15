// WhatsApp alerts for clients, per module used (browser-safe, deterministic, versioned).
// Business-initiated WhatsApp messages need Meta-approved UTILITY templates: each alert maps to one template
// with positional parameters ({{1}}, {{2}}…). Nothing here sends anything; the server outbox does, only when
// the client linked a WhatsApp number, kept WhatsApp messages on, enabled the module and the channel is connected.
import type { UiLang } from './i18n';
import { moduleAccess, type ModuleId, type PlanId } from './payments';

export const WA_ALERTS_VERSION = 'WA-ALERTS-2026-11-12';
export type AlertModule = 'CREATE' | 'MANAGE' | 'SECURE' | 'GROW';
export const ALERT_MODULES: readonly AlertModule[] = ['CREATE', 'MANAGE', 'SECURE', 'GROW'];
export const MODULE_LABEL: Record<AlertModule, string> = { CREATE: 'Créer', MANAGE: 'Gérer', SECURE: 'Sécuriser', GROW: 'Développer' };
const MODULE_ID: Record<Exclude<AlertModule, 'CREATE'>, ModuleId> = { MANAGE: 'manage', SECURE: 'secure', GROW: 'grow' };

export type AlertType = 'dossier_update' | 'dossier_deposited' | 'official_proof' | 'documents_ready' | 'tax_deadline' | 'followup' | 'contract_ready' | 'signature_progress' | 'appointment_confirmed' | 'order_update' | 'legal_watch' | 'security_alert';

type Def = { module: AlertModule; label: string; params: number; ttlHours: number; body: Record<UiLang, string> };
/** Template bodies, one per interface language. {{n}} are filled in order; the link to the app is never a parameter. */
export const WA_ALERTS: Record<AlertType, Def> = {
  dossier_update: { module: 'CREATE', label: 'Avancement de ton dossier de création', params: 2, ttlHours: 72, body: {
    fr: 'Sankofa One : ton dossier « {{1}} » a avancé. Nouvelle étape : {{2}}. Retrouve le détail dans ton espace Sankofa One.',
    en: 'Sankofa One: your file “{{1}}” has moved forward. New step: {{2}}. See the details in your Sankofa One space.',
    pt: 'Sankofa One: o teu processo «{{1}}» avançou. Nova etapa: {{2}}. Vê os detalhes no teu espaço Sankofa One.',
    es: 'Sankofa One: tu expediente «{{1}}» ha avanzado. Nueva etapa: {{2}}. Consulta el detalle en tu espacio Sankofa One.',
    ar: 'سانكوفا وان: تقدّم ملفك «{{1}}». المرحلة الجديدة: {{2}}. اطّلع على التفاصيل في فضائك على سانكوفا وان.' } },
  dossier_deposited: { module: 'CREATE', label: 'Dépôt de ton dossier', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : ton dossier a été déposé auprès du guichet. Référence de dépôt : {{1}}. Ce n’est pas encore ton immatriculation ; nous te prévenons dès la réponse.',
    en: 'Sankofa One: your file has been filed with the registry desk. Filing reference: {{1}}. This is not your registration yet; we will let you know as soon as there is an answer.',
    pt: 'Sankofa One: o teu processo foi depositado no balcão. Referência do depósito: {{1}}. Ainda não é o teu registo; avisamos-te assim que houver resposta.',
    es: 'Sankofa One: tu expediente se ha presentado en la ventanilla. Referencia: {{1}}. Todavía no es tu inscripción; te avisaremos en cuanto haya respuesta.',
    ar: 'سانكوفا وان: تم إيداع ملفك لدى الشباك. مرجع الإيداع: {{1}}. هذا ليس تسجيلك بعد؛ سنُعلمك فور صدور الرد.' } },
  official_proof: { module: 'CREATE', label: 'Immatriculation confirmée', params: 1, ttlHours: 168, body: {
    fr: 'Sankofa One : la pièce officielle de « {{1}} » a été contrôlée par notre équipe. Elle est rangée dans ton coffre de documents.',
    en: 'Sankofa One: the official document for “{{1}}” has been checked by our team. It is stored in your document vault.',
    pt: 'Sankofa One: o documento oficial de «{{1}}» foi verificado pela nossa equipa. Está guardado no teu cofre de documentos.',
    es: 'Sankofa One: el documento oficial de «{{1}}» ha sido verificado por nuestro equipo. Está guardado en tu caja de documentos.',
    ar: 'سانكوفا وان: تحقّق فريقنا من الوثيقة الرسمية لـ«{{1}}». وهي محفوظة في خزانة وثائقك.' } },
  documents_ready: { module: 'CREATE', label: 'Documents préparés', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : les documents préparés pour « {{1}} » sont disponibles dans ton coffre. Relis-les avant toute signature.',
    en: 'Sankofa One: the documents prepared for “{{1}}” are available in your vault. Read them before signing anything.',
    pt: 'Sankofa One: os documentos preparados para «{{1}}» estão disponíveis no teu cofre. Lê-os antes de assinar.',
    es: 'Sankofa One: los documentos preparados para «{{1}}» están disponibles en tu caja. Léelos antes de firmar.',
    ar: 'سانكوفا وان: الوثائق المُعدّة لـ«{{1}}» متاحة في خزانتك. راجعها قبل أي توقيع.' } },
  tax_deadline: { module: 'MANAGE', label: 'Échéances fiscales', params: 2, ttlHours: 48, body: {
    fr: 'Sankofa One : rappel d’échéance. « {{1}} » est à déclarer avant le {{2}}. Vérifie la date officielle auprès de l’administration fiscale.',
    en: 'Sankofa One: deadline reminder. “{{1}}” must be filed before {{2}}. Check the official date with the tax administration.',
    pt: 'Sankofa One: lembrete de prazo. «{{1}}» deve ser declarado antes de {{2}}. Confirma a data oficial junto da administração fiscal.',
    es: 'Sankofa One: recordatorio de plazo. «{{1}}» debe declararse antes del {{2}}. Verifica la fecha oficial con la administración tributaria.',
    ar: 'سانكوفا وان: تذكير بموعد. يجب التصريح بـ«{{1}}» قبل {{2}}. تحقّق من التاريخ الرسمي لدى الإدارة الضريبية.' } },
  security_alert: { module: 'SECURE', label: 'Alerte de connexion', params: 2, ttlHours: 24, body: {
    fr: 'Sankofa One : nouvelle connexion à ton compte depuis {{1}} ({{2}}). Si ce n’est pas toi, change ton mot de passe tout de suite dans ton espace Sankofa One.',
    en: 'Sankofa One: new sign-in to your account from {{1}} ({{2}}). If this was not you, change your password right away in your Sankofa One space.',
    pt: 'Sankofa One: novo início de sessão na tua conta a partir de {{1}} ({{2}}). Se não foste tu, muda já a tua palavra-passe no teu espaço Sankofa One.',
    es: 'Sankofa One: nuevo inicio de sesión en tu cuenta desde {{1}} ({{2}}). Si no fuiste tú, cambia tu contraseña ahora mismo en tu espacio Sankofa One.',
    ar: 'سانكوفا وان: تسجيل دخول جديد إلى حسابك من {{1}} ({{2}}). إن لم تكن أنت، غيّر كلمة المرور فورًا في فضائك على سانكوفا وان.' } },
  legal_watch: { module: 'MANAGE', label: 'Veille juridique et fiscale', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : nouvelle information de veille pour ton entreprise : « {{1}} ». Lis le résumé et le lien vers le texte officiel dans ton espace Sankofa One.',
    en: 'Sankofa One: new legal and tax watch update for your company: “{{1}}”. Read the summary and the link to the official text in your Sankofa One space.',
    pt: 'Sankofa One: nova informação de vigilância para a tua empresa: «{{1}}». Lê o resumo e a ligação para o texto oficial no teu espaço Sankofa One.',
    es: 'Sankofa One: nueva información de vigilancia para tu empresa: «{{1}}». Lee el resumen y el enlace al texto oficial en tu espacio Sankofa One.',
    ar: 'سانكوفا وان: معلومة رقابة جديدة لشركتك: «{{1}}». اقرأ الملخّص ورابط النص الرسمي في فضائك على سانكوفا وان.' } },
  followup: { module: 'MANAGE', label: 'Conseils de suivi (J7, J30, J90)', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : {{1}}. Un conseil t’attend dans ton espace pour la suite de ton activité.',
    en: 'Sankofa One: {{1}}. A tip for the next step of your business is waiting in your space.',
    pt: 'Sankofa One: {{1}}. Tens um conselho no teu espaço para a próxima etapa da tua atividade.',
    es: 'Sankofa One: {{1}}. Te espera un consejo en tu espacio para la siguiente etapa de tu actividad.',
    ar: 'سانكوفا وان: {{1}}. تنتظرك نصيحة في فضائك للمرحلة التالية من نشاطك.' } },
  contract_ready: { module: 'SECURE', label: 'Contrats prêts', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : ton contrat « {{1}} » est rédigé et rangé dans ton coffre. Relis-le avant de le signer.',
    en: 'Sankofa One: your contract “{{1}}” is drafted and stored in your vault. Read it before signing.',
    pt: 'Sankofa One: o teu contrato «{{1}}» está redigido e guardado no teu cofre. Lê-o antes de assinar.',
    es: 'Sankofa One: tu contrato «{{1}}» está redactado y guardado en tu caja. Léelo antes de firmarlo.',
    ar: 'سانكوفا وان: تمت صياغة عقدك «{{1}}» وحفظه في خزانتك. راجعه قبل التوقيع.' } },
  signature_progress: { module: 'SECURE', label: 'Signatures électroniques', params: 2, ttlHours: 72, body: {
    fr: 'Sankofa One : « {{1}} » avance dans le circuit de signature ({{2}}). Le document signé est rangé dans ton coffre.',
    en: 'Sankofa One: “{{1}}” is moving through signing ({{2}}). The signed document is stored in your vault.',
    pt: 'Sankofa One: «{{1}}» avança no circuito de assinatura ({{2}}). O documento assinado está guardado no teu cofre.',
    es: 'Sankofa One: «{{1}}» avanza en el circuito de firma ({{2}}). El documento firmado está guardado en tu caja.',
    ar: 'سانكوفا وان: يتقدّم «{{1}}» في مسار التوقيع ({{2}}). الوثيقة الموقّعة محفوظة في خزانتك.' } },
  appointment_confirmed: { module: 'GROW', label: 'Rendez-vous avec un expert', params: 1, ttlHours: 72, body: {
    fr: 'Sankofa One : ton rendez-vous avec un expert est confirmé pour le {{1}}. Les détails sont dans ton espace.',
    en: 'Sankofa One: your appointment with an expert is confirmed for {{1}}. The details are in your space.',
    pt: 'Sankofa One: a tua reunião com um especialista está confirmada para {{1}}. Os detalhes estão no teu espaço.',
    es: 'Sankofa One: tu cita con un experto está confirmada para el {{1}}. Los detalles están en tu espacio.',
    ar: 'سانكوفا وان: تم تأكيد موعدك مع خبير في {{1}}. التفاصيل في فضائك.' } },
  order_update: { module: 'GROW', label: 'Commandes de services', params: 2, ttlHours: 72, body: {
    fr: 'Sankofa One : ta commande « {{1}} » a changé de statut : {{2}}. Retrouve le détail dans ton espace.',
    en: 'Sankofa One: your order “{{1}}” has a new status: {{2}}. See the details in your space.',
    pt: 'Sankofa One: o teu pedido «{{1}}» mudou de estado: {{2}}. Vê os detalhes no teu espaço.',
    es: 'Sankofa One: tu pedido «{{1}}» ha cambiado de estado: {{2}}. Consulta el detalle en tu espacio.',
    ar: 'سانكوفا وان: تغيّرت حالة طلبك «{{1}}» إلى: {{2}}. اطّلع على التفاصيل في فضائك.' } },
};
export const ALERT_TYPES = Object.keys(WA_ALERTS) as AlertType[];

/** Meta template name and language code for an alert. */
export const templateName = (t: AlertType) => `sankofa_${t}_v1`;
export const META_LANG: Record<UiLang, string> = { fr: 'fr', en: 'en', pt: 'pt_PT', es: 'es', ar: 'ar' };
export const PARAM_MAX = 60;

/** Template parameter cleanup: no line breaks/tabs (refused by Meta), bounded length, never empty. */
export function cleanParam(v: unknown): string {
  const s = String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{4,}/g, '   ').trim();
  return (s.length > PARAM_MAX ? `${s.slice(0, PARAM_MAX - 1)}…` : s) || '—';
}

export function alertParams(type: AlertType, raw: unknown[]): string[] {
  const n = WA_ALERTS[type].params;
  return Array.from({ length: n }, (_, i) => cleanParam(raw[i]));
}

/** Text preview of an alert in a language (used in the client settings and tests). */
export function renderAlert(type: AlertType, lang: UiLang, params: string[]): string {
  return WA_ALERTS[type].body[lang].replace(/\{\{(\d)\}\}/g, (_, i: string) => params[Number(i) - 1] ?? '—');
}

/** Is the module in use for this company? Créer while the company is not yet official; the others once formed and covered by the subscription. */
export function moduleInUse(module: AlertModule, formed: boolean, plan: PlanId | null): boolean {
  if (module === 'CREATE') return true;
  return moduleAccess(formed, plan, MODULE_ID[module]) === 'ok';
}

/** Default choice when the client never set one: on for every module in use. */
export function moduleEnabled(module: AlertModule, prefs: Partial<Record<AlertModule, boolean>>, formed: boolean, plan: PlanId | null): boolean {
  if (!moduleInUse(module, formed, plan)) return false;
  return prefs[module] ?? true;
}

export type Eligibility = { linked: boolean; optedOut: boolean; consent: boolean | null };
/** WhatsApp alerts need a linked number, no STOP, and a clear « oui » recorded by the client (owner's choice): no answer means no alert. */
export const canReceive = (e: Eligibility) => e.linked && !e.optedOut && e.consent === true;

/** Outbox expiry: an alert that could not be sent in time is dropped rather than sent late. */
export const expiresAt = (type: AlertType, from = Date.now()) => new Date(from + WA_ALERTS[type].ttlHours * 3600_000).toISOString();

/** Meta template payloads to submit for approval (category UTILITY, one per language). */
export function templateDefinitions() {
  return ALERT_TYPES.flatMap(t => (Object.keys(META_LANG) as UiLang[]).map(l => ({
    name: templateName(t), language: META_LANG[l], category: 'UTILITY' as const,
    components: [{ type: 'BODY', text: WA_ALERTS[t].body[l], example: { body_text: [alertParams(t, ['Exemple SARL', '12/12/2026'])] } }],
  })));
}
