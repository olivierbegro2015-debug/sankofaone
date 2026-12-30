// Devis et factures par WhatsApp : règles pures de la conversation (aucun réseau, aucune base).
// Rien n’est écrit et aucune liste n’est montrée sans le code secret WhatsApp ; sans code (ou avec « COMPTE »), un nouveau
// devis ou une nouvelle facture attend la confirmation dans le compte. Le serveur applique les mêmes règles que sur le site.
import { GREETING, LIGHT_OFF, LIGHT_ON, PRIVACY } from './whatsappPremium';
import { stockAnswer, stockPrompt, stockSummary, type WaStock } from './whatsappStock';
import { isQuote, quoteConverted, quoteExpired } from './salesChain';
import { invoiceAmount } from './insights';
import { money, parseAmount, parseDue, t } from './whatsappCarnet';
import { normalizeWaCommand, resolveWaIntent, WA_GLOBAL_COMMAND } from './whatsappIntent';
import type { WaLang } from './whatsappTransactionCatalog';
import type { RecordItem } from './types';

export const WA_SALES_KEY = '_waSales';
export const WA_SALES_TTL = 30 * 60_000;
export const WA_SALES_PICKS = 9;
export type SalesAction = 'QUOTE' | 'INVOICE' | 'QUOTES' | 'INVOICES' | 'CONVERT' | 'SUBMIT' | 'CASH';
export type SalesStep = 'stock' | 'stockQuantity' | 'business' | 'menu' | 'client' | 'description' | 'quantity' | 'price' | 'validity' | 'code' | 'pick' | 'detail' | 'paid' | 'cash' | 'mobile' | 'due';
export type SalesRecord = { id: string; revision: number; quote: boolean; credit: boolean; reference: string; client: string; description: string; amount: number; status: string; converted: string; validUntil: string; canCash: boolean; inCarnet: boolean };
export type WaSalesBusiness = { id: string; name: string; country: string; fcfa: boolean };
export type WaSales = WaStock & {
  v: 1; userId: string; id: string; step: SalesStep; action: SalesAction | null; businessId: string | null; name: string; country: string; pin: boolean; today: string;
  client: string; description: string; quantity: number; price: number; validUntil: string;
  picks: { id: string; text: string }[]; record: SalesRecord | null; cash: number; mobile: number; bank: number; dueDate: string; expiresAt: number; /** Mis en pause : CONTINUER la reprend. */ paused?: boolean;
};
export type SalesResult = { data: WaSales | null; reply: string; pin?: string; account?: boolean; open?: string };
type T5 = readonly [string, string, string, string, string];

/** Sentences said after the secret code (also prepared in the traditional languages). */
export const SALES_SAID = {
  quoteCreated: ['Devis créé', 'Quote created', 'Orçamento criado', 'Presupuesto creado', 'أُنشئ عرض السعر'],
  invoiceCreated: ['Facture créée en brouillon', 'Draft invoice created', 'Fatura criada em rascunho', 'Factura creada en borrador', 'أُنشئت الفاتورة كمسودة'],
  quoteNext: ['Quand ton client accepte : 3 · Mes devis.', 'When your client accepts: 3 · My quotes.', 'Quando o cliente aceitar: 3 · Os meus orçamentos.', 'Cuando tu cliente acepte: 3 · Mis presupuestos.', 'عند موافقة العميل: 3 · عروض أسعاري.'],
  invoiceNext: ['Pour la valider : 4 · Mes factures.', 'To validate it: 4 · My invoices.', 'Para a validar: 4 · As minhas faturas.', 'Para validarla: 4 · Mis facturas.', 'لاعتمادها: 4 · فواتيري.'],
  validated: ['validée par le contrôle automatique. Ce n’est pas une certification fiscale.', 'validated by the automatic check. This is not a tax certification.', 'validada pela verificação automática. Não é uma certificação fiscal.', 'validada por el control automático. No es una certificación fiscal.', 'اعتُمدت بالمراجعة الآلية. ليست شهادة ضريبية.'],
  inCheck: ['envoyée en contrôle.', 'sent for checking.', 'enviada para verificação.', 'enviada a revisión.', 'أُرسلت للمراجعة.'],
  written: ['Vente notée dans ton carnet', 'Sale written in your cash book', 'Venda registada no teu livro', 'Venta anotada en tu libro', 'سُجّل البيع في دفترك'],
  noQuote: ['Aucun devis en attente.', 'No open quote.', 'Nenhum orçamento em aberto.', 'Ningún presupuesto pendiente.', 'لا توجد عروض أسعار مفتوحة.'],
  noInvoice: ['Aucune facture pour le moment.', 'No invoice yet.', 'Ainda sem faturas.', 'Todavía no hay facturas.', 'لا توجد فواتير بعد.'],
  unsure: ['La réponse n’est pas arrivée : c’est peut-être déjà fait. Renvoie ton code, rien ne sera fait deux fois.', 'No answer: it may already be done. Send your code again; nothing is done twice.', 'Sem resposta: talvez já esteja feito. Reenvia o código; nada é feito duas vezes.', 'Sin respuesta: quizá ya está hecho. Reenvía tu código; nada se hace dos veces.', 'لم يصل الرد: ربما تم. أعد إرسال رمزك، لن يتكرر شيء.'],
  staged: ['📥 C’est prêt. Ouvre ton compte → Paramètres → WhatsApp → Démarches à confirmer. Tant que tu n’as pas confirmé, rien n’est créé.', '📥 Ready. Open your account → Settings → WhatsApp → Requests to confirm. Nothing is created until you confirm.', '📥 Pronto. Abre a conta → Definições → WhatsApp → Processos a confirmar. Nada é criado antes de confirmares.', '📥 Listo. Abre tu cuenta → Ajustes → WhatsApp → Trámites por confirmar. Nada se crea hasta que confirmes.', '📥 جاهز. افتح حسابك ← الإعدادات ← واتساب ← الطلبات للتأكيد. لا يُنشأ شيء قبل تأكيدك.'],
} satisfies Record<string, T5>;

const MAX_TOTAL = 1e12;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const frDay = (iso: string) => iso.split('-').reverse().join('/');
export const salesMoney = (n: number) => money(n, 'XOF');
export const salesTotal = (d: Pick<WaSales, 'quantity' | 'price'>) => d.quantity * d.price;

const fresh = (userId: string, id: string, today: string, now: number, pin: boolean): WaSales => ({
  v: 1, userId, id, step: 'business', action: null, businessId: null, name: '', country: '', pin, today,
  client: '', description: '', quantity: 0, price: 0, validUntil: '', picks: [], record: null, cash: 0, mobile: 0, bank: 0, dueDate: '', expiresAt: now + WA_SALES_TTL,
});
/** Retour au menu : la saisie précédente est effacée ; la prochaine a sa propre référence. */
export function salesHome(d: WaSales, id: string, now: number): WaSales {
  return { ...fresh(d.userId, id, d.today, now, d.pin), step: 'menu', businessId: d.businessId, name: d.name, country: d.country };
}
export const pickSalesBusiness = (d: WaSales, b: WaSalesBusiness): WaSales => ({ ...d, step: 'menu', businessId: b.id, name: b.name, country: b.country });
export function startSalesData(userId: string, id: string, today: string, now: number, pin: boolean, businesses: WaSalesBusiness[]): WaSales {
  const d = fresh(userId, id, today, now, pin);
  return businesses.length === 1 ? pickSalesBusiness(d, businesses[0]!) : d;
}
export function readWaSales(answers: Record<string, string>, userId: string, now = Date.now()): WaSales | null {
  try {
    const d = JSON.parse(answers[WA_SALES_KEY] ?? 'null') as WaSales | null;
    return d && d.v === 1 && d.userId === userId && d.expiresAt > now && typeof d.step === 'string' && Array.isArray(d.picks) ? d : null;
  } catch { return null; }
}

/** Une autre demande quitte la conversation ; dans un nom ou une description, seuls les mots de sortie comptent. */
export function leavesSales(input: string, d: Pick<WaSales, 'step'>): boolean {
  const word = normalizeWaCommand(input);
  // Linking the number to another account always leaves the conversation.
  if (/^(MENU|STOP|ARRET|DESABONNER|START|BONJOUR|SALUT|HELLO)$/.test(word) || /^(LIER|LINK) [A-Z0-9-]{6,}$/.test(word) || (word.startsWith('WA:') && !/^WA:(ANSWER:\d+|BACK)$/.test(word))) return true;
  if (WA_GLOBAL_COMMAND.test(word)) return true;
  if (GREETING.test(word) || LIGHT_ON.test(word) || LIGHT_OFF.test(word) || PRIVACY.test(word)) return true;
  if (d.step === 'client' || d.step === 'description') return false;
  return /^(AIDE|LANGUE|LANGUAGE|IDIOMA|PAYS|COUNTRY|PAIS|DJELI|ASSISTANCE|CONSEILLER|SUPPORT|FONCTIONS|SIMULATEUR|CREER|SECURISER|GERER|DEVELOPPER)\b|^RECHERCHE /.test(word) || Boolean(resolveWaIntent(input));
}

export function salesMenu(d: WaSales, lang: WaLang): string {
  const items: T5[] = [
    ['1 · 📝 Nouveau devis', '1 · 📝 New quote', '1 · 📝 Novo orçamento', '1 · 📝 Nuevo presupuesto', '1 · 📝 عرض سعر جديد'],
    ['2 · 🧾 Nouvelle facture', '2 · 🧾 New invoice', '2 · 🧾 Nova fatura', '2 · 🧾 Nueva factura', '2 · 🧾 فاتورة جديدة'],
    ['3 · 📂 Mes devis', '3 · 📂 My quotes', '3 · 📂 Os meus orçamentos', '3 · 📂 Mis presupuestos', '3 · 📂 عروض أسعاري'],
    ['4 · 📂 Mes factures', '4 · 📂 My invoices', '4 · 📂 As minhas faturas', '4 · 📂 Mis facturas', '4 · 📂 فواتيري'],
  ];
  return [`🧾 *${t(lang, ['Devis et factures', 'Quotes and invoices', 'Orçamentos e faturas', 'Presupuestos y facturas', 'عروض الأسعار والفواتير'])}* — ${d.name}`, ...items.map(x => t(lang, x)), t(lang, ['Envoie le chiffre. MENU pour quitter.', 'Send the number. MENU to leave.', 'Envia o número. MENU para sair.', 'Envía el número. MENU para salir.', 'أرسل الرقم. MENU للخروج.'])].join('\n');
}

const STATUS: Record<string, T5> = {
  DRAFT: ['brouillon', 'draft', 'rascunho', 'borrador', 'مسودة'],
  IN_REVIEW: ['en contrôle', 'being checked', 'em verificação', 'en revisión', 'قيد المراجعة'],
  APPROVED: ['validée (contrôle interne)', 'validated (internal check)', 'validada (verificação interna)', 'validada (control interno)', 'مقبولة (مراجعة داخلية)'],
  PAID: ['payée', 'paid', 'paga', 'pagada', 'مدفوعة'],
};
export const salesStatus = (r: Pick<SalesRecord, 'quote' | 'status' | 'converted' | 'validUntil' | 'credit'>, lang: WaLang, today: string): string => {
  if (r.quote) return r.converted ? t(lang, ['accepté, devenu facture', 'accepted, now an invoice', 'aceite, já é fatura', 'aceptado, ya es factura', 'مقبول وصار فاتورة'])
    : r.validUntil && r.validUntil < today ? t(lang, ['date dépassée', 'date passed', 'data ultrapassada', 'fecha vencida', 'انتهت صلاحيته'])
    : t(lang, ['pas encore accepté', 'not accepted yet', 'ainda não aceite', 'aún sin aceptar', 'لم يُقبل بعد']);
  const status = STATUS[r.status] ? t(lang, STATUS[r.status]!) : r.status;
  return r.credit ? `${t(lang, ['avoir', 'credit note', 'nota de crédito', 'nota de crédito', 'إشعار دائن'])}, ${status}` : status;
};

/** Ce que la conversation garde d’un devis ou d’une facture lu sur le serveur. */
export function toSalesRecord(r: RecordItem): SalesRecord {
  const d = r.data;
  return {
    id: r.id, revision: r.revision ?? 0, quote: isQuote(d), credit: typeof d['creditFor'] === 'string', reference: String(d['reference'] ?? ''),
    client: String(d['client'] ?? '').slice(0, 120), description: String(d['description'] ?? r.title).slice(0, 200), amount: invoiceAmount(r), status: r.status,
    converted: quoteConverted(d) ? String(d['convertedReference'] ?? '—') : '', validUntil: typeof d['validUntil'] === 'string' ? d['validUntil'] : '', canCash: false, inCarnet: false,
  };
}
/** Les plus récents d’abord : devis encore ouverts, ou factures et avoirs. */
export function salesPicks(records: readonly RecordItem[], action: 'QUOTES' | 'INVOICES', lang: WaLang, today: string): { picks: WaSales['picks']; more: number } {
  const list = records.filter(r => action === 'QUOTES' ? isQuote(r.data) && !quoteConverted(r.data) : !isQuote(r.data));
  const picks = list.slice(0, WA_SALES_PICKS).map(r => ({ id: r.id, text: `${String(r.data['client'] ?? '').slice(0, 30)} · ${salesMoney(invoiceAmount(r))}${action === 'QUOTES' ? (quoteExpired(r.data, today) ? ' ⏰' : '') : ` · ${salesStatus(toSalesRecord(r), lang, today)}`}` }));
  return { picks, more: Math.max(0, list.length - picks.length) };
}

export type DetailChoice = 'CONVERT' | 'SUBMIT' | 'CASH';
export function detailChoice(r: SalesRecord): DetailChoice | null {
  if (r.quote) return r.converted || r.status !== 'DRAFT' ? null : 'CONVERT';
  if (r.status === 'DRAFT') return 'SUBMIT';
  return r.canCash ? 'CASH' : null;
}
const CHOICE_WORDS: Record<DetailChoice, T5> = {
  CONVERT: ['1 · ✅ Mon client accepte : en faire une facture', '1 · ✅ My client accepts: make it an invoice', '1 · ✅ O cliente aceita: fazer a fatura', '1 · ✅ Mi cliente acepta: hacer la factura', '1 · ✅ العميل موافق: حوّله إلى فاتورة'],
  SUBMIT: ['1 · ✅ Valider cette facture', '1 · ✅ Validate this invoice', '1 · ✅ Validar esta fatura', '1 · ✅ Validar esta factura', '1 · ✅ اعتماد هذه الفاتورة'],
  CASH: ['1 · 💰 Noter la vente dans mon carnet (payée ou à crédit)', '1 · 💰 Write the sale in my cash book (paid or on credit)', '1 · 💰 Registar a venda no meu livro (paga ou fiado)', '1 · 💰 Anotar la venta en mi libro (pagada o fiado)', '1 · 💰 سجّل البيع في دفتري (مدفوع أو دين)'],
};

export function detailText(d: WaSales, lang: WaLang): string {
  const r = d.record!;
  const choice = detailChoice(r);
  return [
    `${r.quote ? '📝' : '🧾'} ${r.reference}`, `👤 ${r.client}`, r.description, `💵 ${salesMoney(r.amount)}`,
    `ℹ️ ${salesStatus(r, lang, d.today)}`,
    ...(r.validUntil ? [`📅 ${t(lang, ['Valable jusqu’au', 'Valid until', 'Válido até', 'Válido hasta', 'صالح حتى'])} ${frDay(r.validUntil)}`] : []),
    ...(r.inCarnet ? [`📒 ${t(lang, ['Déjà notée dans ton carnet.', 'Already in your cash book.', 'Já está no teu livro.', 'Ya está en tu libro.', 'مسجلة في دفترك.'])}`] : []),
    ...(!r.quote && !r.credit && r.status === 'APPROVED' ? [t(lang, ['Pour faire un avoir : ouvre ton compte.', 'For a credit note: open your account.', 'Para uma nota de crédito: abre a tua conta.', 'Para una nota de crédito: abre tu cuenta.', 'لإشعار دائن: افتح حسابك.']), ...(d.country === 'CI' ? [t(lang, ['Certification FNE : envoie FNE.', 'FNE certification: send FNE.', 'Certificação FNE: envia FNE.', 'Certificación FNE: envía FNE.', 'شهادة FNE: أرسل FNE.'])] : [])] : []),
    '', ...(choice ? [t(lang, CHOICE_WORDS[choice])] : []), t(lang, BACK), 
  ].join('\n');
}

const BACK: T5 = ['0 · Retour · ANNULER · MENU', '0 · Back · CANCEL · MENU', '0 · Voltar · CANCELAR · MENU', '0 · Volver · CANCELAR · MENU', '0 · رجوع · ANNULER · MENU'];
const PAID: readonly T5[] = [
  ['Tout en espèces 💵', 'All in cash 💵', 'Tudo em dinheiro 💵', 'Todo en efectivo 💵', 'كله نقدا 💵'],
  ['Tout par Mobile Money 📱', 'All by Mobile Money 📱', 'Tudo por Mobile Money 📱', 'Todo por Mobile Money 📱', 'كله عبر الهاتف 📱'],
  ['Une partie, ou les deux ✂️', 'Part of it, or both ✂️', 'Uma parte, ou os dois ✂️', 'Una parte, o ambos ✂️', 'جزء منه أو الاثنان ✂️'],
  ['Rien pour le moment (crédit) ⏳', 'Nothing yet (credit) ⏳', 'Nada por agora (fiado) ⏳', 'Nada por ahora (fiado) ⏳', 'لا شيء الآن (دين) ⏳'],
  ['Tout à la banque 🏦', 'All to the bank 🏦', 'Tudo no banco 🏦', 'Todo al banco 🏦', 'كله في البنك 🏦'],
];
const VALIDITY: readonly T5[] = [
  ['15 jours', '15 days', '15 dias', '15 días', '15 يوما'],
  ['30 jours', '30 days', '30 dias', '30 días', '30 يوما'],
  ['Sans date limite', 'No end date', 'Sem data limite', 'Sin fecha límite', 'دون تاريخ انتهاء'],
];
const DUE: readonly T5[] = [
  ['Dans 7 jours', 'In 7 days', 'Daqui a 7 dias', 'En 7 días', 'بعد 7 أيام'],
  ['Dans 30 jours', 'In 30 days', 'Daqui a 30 dias', 'En 30 días', 'بعد 30 يوما'],
  ['Je ne sais pas', 'I don’t know', 'Não sei', 'No lo sé', 'لا أعرف'],
];
const numbered = (lang: WaLang, labels: readonly T5[]) => labels.map((x, i) => `${i + 1} · ${t(lang, x)}`);

function summary(d: WaSales, lang: WaLang): string[] {
  if (d.action === 'QUOTE' || d.action === 'INVOICE') return [
    d.action === 'QUOTE' ? `📝 ${t(lang, ['Devis', 'Quote', 'Orçamento', 'Presupuesto', 'عرض سعر'])}` : `🧾 ${t(lang, ['Facture', 'Invoice', 'Fatura', 'Factura', 'فاتورة'])}`,
    `👤 ${d.client}`, `${d.description} — ${d.quantity} × ${salesMoney(d.price)}`, `💵 ${t(lang, ['Total', 'Total', 'Total', 'Total', 'المجموع'])} : ${salesMoney(salesTotal(d))}`,
    ...(d.validUntil ? [`📅 ${t(lang, ['Valable jusqu’au', 'Valid until', 'Válido até', 'Válido hasta', 'صالح حتى'])} ${frDay(d.validUntil)}`] : []),
  ];
  const r = d.record;
  if (!r) return [];
  if (d.action === 'CONVERT') return [`✅ ${r.reference} → ${t(lang, ['facture', 'invoice', 'fatura', 'factura', 'فاتورة'])}`, `👤 ${r.client} · ${salesMoney(r.amount)}`];
  if (d.action === 'SUBMIT') return [`✅ ${t(lang, ['Valider', 'Validate', 'Validar', 'Validar', 'اعتماد'])} ${r.reference}`, `👤 ${r.client} · ${salesMoney(r.amount)}`];
  const got = d.cash + d.mobile + d.bank;
  return [
    ...stockSummary(d),
    `📒 ${r.reference} · ${r.client}`, `💵 ${salesMoney(r.amount)}`,
    ...(d.cash ? [`💵 ${salesMoney(d.cash)}`] : []), ...(d.mobile ? [`📱 ${salesMoney(d.mobile)}`] : []), ...(d.bank ? [`🏦 ${salesMoney(d.bank)}`] : []),
    ...(r.amount > got ? [`⏳ ${t(lang, ['Reste à recevoir', 'Still to receive', 'Falta receber', 'Falta cobrar', 'الباقي'])} : ${salesMoney(r.amount - got)}`] : []),
    ...(d.dueDate ? [`📅 ${t(lang, ['À payer le', 'Due on', 'A pagar em', 'A pagar el', 'يستحق في'])} ${frDay(d.dueDate)}`] : []),
  ];
}

function codeAsk(d: WaSales, lang: WaLang): string {
  if (d.action === 'QUOTES' || d.action === 'INVOICES') return t(lang, ['🔐 Envoie ton code secret WhatsApp (6 chiffres) pour voir la liste. ANNULER pour arrêter.', '🔐 Send your WhatsApp secret code (6 digits) to see the list. CANCEL to stop.', '🔐 Envia o teu código secreto (6 dígitos) para ver a lista. CANCELAR para parar.', '🔐 Envía tu código secreto (6 cifras) para ver la lista. CANCELAR para parar.', '🔐 أرسل رمزك السري (6 أرقام) لعرض القائمة. ANNULER للإيقاف.']);
  const creating = d.action === 'QUOTE' || d.action === 'INVOICE';
  if (creating && !d.pin) return t(lang, ['Tout est bon ? Envoie COMPTE pour confirmer dans ton compte. 0 pour recommencer, ANNULER pour arrêter.', 'All good? Send ACCOUNT to confirm in your account. 0 to start again, CANCEL to stop.', 'Tudo certo? Envia CONTA para confirmar na tua conta. 0 para recomeçar, CANCELAR para parar.', '¿Todo bien? Envía CUENTA para confirmar en tu cuenta. 0 para empezar de nuevo, CANCELAR para parar.', 'كل شيء صحيح؟ أرسل COMPTE للتأكيد في حسابك. 0 للبدء من جديد، ANNULER للإيقاف.']);
  const code = t(lang, ['🔐 Tout est bon ? Envoie ton code secret WhatsApp (6 chiffres).', '🔐 All good? Send your WhatsApp secret code (6 digits).', '🔐 Tudo certo? Envia o teu código secreto (6 dígitos).', '🔐 ¿Todo bien? Envía tu código secreto (6 cifras).', '🔐 كل شيء صحيح؟ أرسل رمزك السري (6 أرقام).']);
  const other = creating ? t(lang, ['Ou envoie COMPTE pour confirmer dans ton compte. 0 pour recommencer, ANNULER pour arrêter.', 'Or send ACCOUNT to confirm in your account. 0 to start again, CANCEL to stop.', 'Ou envia CONTA para confirmar na conta. 0 para recomeçar, CANCELAR para parar.', 'O envía CUENTA para confirmar en tu cuenta. 0 para empezar de nuevo, CANCELAR para parar.', 'أو أرسل COMPTE للتأكيد في حسابك. 0 للبدء من جديد، ANNULER للإيقاف.'])
    : t(lang, ['0 pour revenir, ANNULER pour arrêter.', '0 to go back, CANCEL to stop.', '0 para voltar, CANCELAR para parar.', '0 para volver, CANCELAR para parar.', '0 للرجوع، ANNULER للإيقاف.']);
  return `${code}\n${other}`;
}

export function salesPrompt(d: WaSales, lang: WaLang, businesses: WaSalesBusiness[] = []): string {
  const zeroIsValue = d.step === 'cash' || d.step === 'mobile';
  const join = (...x: string[]) => [...x, zeroIsValue ? t(lang, ['RETOUR · ANNULER · MENU', 'BACK · CANCEL · MENU', 'VOLTAR · CANCELAR · MENU', 'VOLVER · CANCELAR · MENU', 'RETOUR · ANNULER · MENU']) : t(lang, BACK)].join('\n');
  switch (d.step) {
    case 'stock': return stockPrompt(d, false, lang);
    case 'stockQuantity': return stockPrompt(d, true, lang);
    case 'business': return [`🏢 ${t(lang, ['Quelle entreprise ? Envoie le numéro.', 'Which business? Send the number.', 'Que empresa? Envia o número.', '¿Qué empresa? Envía el número.', 'أي شركة؟ أرسل الرقم.'])}`, ...businesses.map((b, i) => `${i + 1} · ${b.name}`), 'MENU'].join('\n');
    case 'menu': return salesMenu(d, lang);
    case 'client': return join(t(lang, ['👤 Nom du client ?', '👤 Customer name?', '👤 Nome do cliente?', '👤 ¿Nombre del cliente?', '👤 اسم العميل؟']));
    case 'description': return join(t(lang, ['📦 Que vends-tu ? (quelques mots)', '📦 What are you selling? (a few words)', '📦 O que vendes? (poucas palavras)', '📦 ¿Qué vendes? (pocas palabras)', '📦 ماذا تبيع؟ (كلمات قليلة)']));
    case 'quantity': return join(t(lang, ['🔢 Combien ? (quantité, ex. 1)', '🔢 How many? (quantity, e.g. 1)', '🔢 Quantos? (quantidade, ex. 1)', '🔢 ¿Cuántos? (cantidad, ej. 1)', '🔢 كم؟ (الكمية، مثال 1)']));
    case 'price': return join(t(lang, ['💵 Prix d’un seul, en FCFA ? (ex. 5000)', '💵 Price of one, in FCFA? (e.g. 5000)', '💵 Preço de um, em FCFA? (ex. 5000)', '💵 ¿Precio de uno, en FCFA? (ej. 5000)', '💵 سعر الواحد بالفرنك؟ (مثال 5000)']));
    case 'validity': return join(t(lang, ['📅 Le prix est valable combien de temps ? Choisis ou écris la date (ex. 15/01).', '📅 How long is the price valid? Choose or type the date (e.g. 15/01).', '📅 Quanto tempo vale o preço? Escolhe ou escreve a data (ex. 15/01).', '📅 ¿Cuánto tiempo vale el precio? Elige o escribe la fecha (ej. 15/01).', '📅 ما مدة صلاحية السعر؟ اختر أو اكتب التاريخ (مثال 15/01).']), ...numbered(lang, VALIDITY));
    case 'pick': return join(t(lang, ['Lequel ? Envoie le numéro.', 'Which one? Send the number.', 'Qual? Envia o número.', '¿Cuál? Envía el número.', 'أيها؟ أرسل الرقم.']), ...d.picks.map((p, i) => `${i + 1} · ${p.text}`));
    case 'detail': return d.record ? detailText(d, lang) : salesMenu(d, lang);
    case 'paid': return join(t(lang, ['Combien as-tu reçu maintenant ?', 'How much did you receive now?', 'Quanto recebeste agora?', '¿Cuánto has recibido ahora?', 'كم قبضت الآن؟']), ...numbered(lang, PAID));
    case 'cash': return join(t(lang, ['💵 Combien en espèces ? (0 si rien)', '💵 How much in cash? (0 if none)', '💵 Quanto em dinheiro? (0 se nada)', '💵 ¿Cuánto en efectivo? (0 si nada)', '💵 كم نقدا؟ (0 إن لا شيء)']));
    case 'mobile': return join(t(lang, ['📱 Combien par Mobile Money ? (0 si rien)', '📱 How much by Mobile Money? (0 if none)', '📱 Quanto por Mobile Money? (0 se nada)', '📱 ¿Cuánto por Mobile Money? (0 si nada)', '📱 كم عبر الهاتف؟ (0 إن لا شيء)']));
    case 'due': return join(t(lang, ['📅 Quand doit-il te payer le reste ? Choisis ou écris la date (ex. 15/01).', '📅 When should they pay the rest? Choose or type the date (e.g. 15/01).', '📅 Quando paga o resto? Escolhe ou escreve a data (ex. 15/01).', '📅 ¿Cuándo pagará el resto? Elige o escribe la fecha (ej. 15/01).', '📅 متى يدفع الباقي؟ اختر أو اكتب التاريخ (مثال 15/01).']), ...numbered(lang, DUE));
    case 'code': { const head = summary(d, lang); return [...head, ...(head.length ? [''] : []), codeAsk(d, lang)].join('\n'); }
  }
}

const choice = <T,>(list: readonly T[], input: string): T | undefined => /^\d{1,2}$/.test(input) ? list[Number(input) - 1] : undefined;
const clean = (raw: string) => raw.replace(/\s+/g, ' ').trim();

/** Une réponse dans la conversation. `newId` devient la référence de la prochaine saisie. */
export function salesAnswer(data: WaSales, input: string, lang: WaLang, businesses: WaSalesBusiness[], now: number, newId: string): SalesResult {
  const raw = input.trim().slice(0, 300);
  const word = normalizeWaCommand(raw);
  const answer = /^WA:ANSWER:(\d+)$/.exec(word)?.[1] ?? raw;
  const d: WaSales = { ...data, expiresAt: now + WA_SALES_TTL };
  const say = (next: WaSales, note = ''): SalesResult => ({ data: next, reply: [note, salesPrompt(next, lang, businesses)].filter(Boolean).join('\n') });
  const bad = (note?: T5) => say(d, `🤔 ${t(lang, note ?? ['Je n’ai pas compris. Réponds à la question.', 'I didn’t understand. Please answer the question.', 'Não percebi. Responde à pergunta.', 'No entendí. Responde a la pregunta.', 'لم أفهم. أجب عن السؤال.'])}`);
  if (/^(ANNULER|CANCEL|CANCELAR)$/.test(word)) return { data: null, reply: t(lang, ['👍 C’est annulé, rien n’a été écrit. Envoie FACTURE ou MENU.', '👍 Cancelled, nothing was saved. Send FACTURE or MENU.', '👍 Anulado, nada foi guardado. Envia FACTURE ou MENU.', '👍 Anulado, no se guardó nada. Envía FACTURE o MENU.', '👍 أُلغي، لم يُحفظ شيء. أرسل FACTURE أو MENU.']) };
  const goBack = answer === '0' || /^(RETOUR|BACK|VOLTAR|VOLVER)$/.test(word) || word === 'WA:BACK';
  if (d.step === 'stock' || d.step === 'stockQuantity') { const next = stockAnswer(d, answer); return next ? say(next) : bad(); }
  if (d.step !== 'business' && d.step !== 'menu' && goBack && !((d.step === 'cash' || d.step === 'mobile') && answer === '0')) return say(salesHome(d, newId, now));

  if (d.step === 'business') { const b = choice(businesses, answer); return b ? say(pickSalesBusiness(d, b)) : bad(); }
  if (d.step === 'menu') {
    if (answer === '1') return say({ ...d, action: 'QUOTE', step: 'client' });
    if (answer === '2') return say({ ...d, action: 'INVOICE', step: 'client' });
    if (answer === '3') return say({ ...d, action: 'QUOTES', step: 'code' });
    if (answer === '4') return say({ ...d, action: 'INVOICES', step: 'code' });
    return bad();
  }
  if (d.step === 'client') { const v = clean(raw); return v.length < 2 || v.length > 120 || /^\d{1,3}$/.test(v) ? bad() : say({ ...d, client: v, step: 'description' }); }
  if (d.step === 'description') { const v = clean(raw); return v.length < 2 || v.length > 200 || /^\d{1,3}$/.test(v) ? bad() : say({ ...d, description: v, step: 'quantity' }); }
  const amountProblem: T5 = ['Écris un nombre entier, sans virgule (ex. 5000).', 'Type a whole number, no decimals (e.g. 5000).', 'Escreve um número inteiro (ex. 5000).', 'Escribe un número entero (ej. 5000).', 'اكتب عددا صحيحا دون فواصل (مثال 5000).'];
  if (d.step === 'quantity') { const n = parseAmount(answer); return !n || n > 1_000_000 ? bad(amountProblem) : say({ ...d, quantity: n, step: 'price' }); }
  if (d.step === 'price') {
    const n = parseAmount(answer);
    if (!n) return bad(amountProblem);
    if (d.quantity * n > MAX_TOTAL) return bad(['Ce montant est trop élevé.', 'This amount is too high.', 'Montante demasiado alto.', 'Importe demasiado alto.', 'المبلغ كبير جدا.']);
    return say({ ...d, price: n, step: d.action === 'QUOTE' ? 'validity' : 'code' });
  }
  if (d.step === 'validity') {
    const until = answer === '1' ? addDays(d.today, 15) : answer === '2' ? addDays(d.today, 30) : answer === '3' ? '' : parseDue(answer, d.today);
    return until === null ? bad() : say({ ...d, validUntil: until, step: 'code' });
  }
  if (d.step === 'pick') { const p = choice(d.picks, answer); return p ? { data: d, reply: '', open: p.id } : bad(); }
  if (d.step === 'detail') {
    const next = d.record ? detailChoice(d.record) : null;
    if (answer !== '1' || !next) return bad();
    return say({ ...d, action: next, step: next === 'CASH' ? 'paid' : 'code' });
  }
  const total = d.record?.amount ?? 0;
  const afterPaid = (next: WaSales) => total > next.cash + next.mobile + next.bank ? say({ ...next, step: 'due' }) : say({ ...next, step: 'code', dueDate: '' });
  if (d.step === 'paid') {
    const zero = { ...d, cash: 0, mobile: 0, bank: 0 };
    if (answer === '1') return afterPaid({ ...zero, cash: total });
    if (answer === '2') return afterPaid({ ...zero, mobile: total });
    if (answer === '3') return say({ ...zero, step: 'cash' });
    if (answer === '4') return afterPaid(zero);
    if (answer === '5') return afterPaid({ ...zero, bank: total });
    return bad();
  }
  const tooMuch: T5 = ['Tu ne peux pas avoir reçu plus que la vente.', 'You cannot receive more than the sale.', 'Não podes receber mais do que a venda.', 'No puedes recibir más que la venta.', 'لا يمكن أن تقبض أكثر من قيمة البيع.'];
  if (d.step === 'cash' || d.step === 'mobile') {
    const n = parseAmount(answer);
    if (n === null) return bad(amountProblem);
    if (d.step === 'cash') return n > total ? bad(tooMuch) : say({ ...d, cash: n, step: 'mobile' });
    return d.cash + n > total ? bad(tooMuch) : afterPaid({ ...d, mobile: n });
  }
  if (d.step === 'due') {
    const dueDate = answer === '1' ? addDays(d.today, 7) : answer === '2' ? addDays(d.today, 30) : answer === '3' ? '' : parseDue(answer, d.today);
    return dueDate === null ? bad() : say({ ...d, dueDate, step: 'code' });
  }
  // Code step: six digits run the action (the server verifies them) ; « COMPTE » leaves the confirmation to the account.
  if (/^(COMPTE|ACCOUNT|CONTA|CUENTA)$/.test(word) && (d.action === 'QUOTE' || d.action === 'INVOICE')) return { data: d, reply: '', account: true };
  if (/^\d{6}$/.test(raw) && (d.pin || (d.action !== 'QUOTE' && d.action !== 'INVOICE'))) return { data: d, reply: '', pin: raw };
  return say(d);
}

/** Valeurs d’un nouveau devis ou d’une nouvelle facture : mêmes champs que sur le site. */
export function salesDocument(d: WaSales): { title: string; data: Record<string, string | number> } {
  return {
    title: d.description.slice(0, 160),
    data: { client: d.client, description: d.description, quantity: d.quantity, unitPrice: d.price, ...(d.action === 'QUOTE' ? { docType: 'QUOTE', ...(d.validUntil ? { validUntil: d.validUntil } : {}) } : {}) },
  };
}
