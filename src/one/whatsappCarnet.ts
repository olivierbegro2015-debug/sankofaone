// Carnet de la journée par WhatsApp : règles pures de la conversation (aucun réseau, aucune base).
// La conversation ne fait que préparer une opération ; rien n'est écrit ni montré sans le code secret WhatsApp
// de la personne, et le serveur applique ensuite les mêmes règles que sur le site (carnet.server.ts).
import { stockAnswer, stockPrompt, stockSummary, type WaStock } from './whatsappStock';
import { ACCOUNTS, inputError, type Account, type OpInput, type OpKind } from './carnet';
import { CASHIER_ACCOUNTS } from './cashier';
import { GREETING, LIGHT_OFF, LIGHT_ON, PRIVACY } from './whatsappPremium';
import { normalizeWaCommand, resolveWaIntent, WA_GLOBAL_COMMAND } from './whatsappIntent';
import type { CarnetStart } from './whatsappBot';
import type { WaLang } from './whatsappTransactionCatalog';

export const WA_CARNET_KEY = '_waCarnet';
export const WA_CARNET_TTL = 30 * 60_000;
export type CarnetWaAction = OpKind | 'VIEW' | 'LIST';
export type CarnetWaStep = 'stock' | 'stockQuantity' | 'business' | 'menu' | 'other' | 'amount' | 'paid' | 'cash' | 'mobile' | 'customer' | 'due' | 'account' | 'to' | 'pick' | 'reason' | 'code';
export type WaCarnet = WaStock & {
  v: 1; userId: string; id: string; step: CarnetWaStep; action: CarnetWaAction | null;
  businessId: string | null; name: string; currency: string; cashier: boolean; today: string; country?: string;
  amount: number; cash: number; mobile: number; bank: number; account: Account | null; to: Account | null;
  customer: string; dueDate: string; reason: string; cancelsId: string; picks: { id: string; text: string }[]; expiresAt: number;
  /** Entrée demandée par un raccourci, gardée le temps de choisir le carnet ; libellé dicté ; photo de reçu jointe ; bilan demandé. */
  start?: CarnetStart; label?: string; receipt?: string; bilan?: boolean;
  /** Mis en pause par MENU, une salutation ou une préférence : CONTINUER la reprend. */
  paused?: boolean;
};
export type WaCarnetBusiness = { id: string; name: string; currency: string; cashier: boolean; country?: string };
export type CarnetWaResult = { data: WaCarnet | null; reply: string; pin?: string };

type T5 = readonly [string, string, string, string, string];
export const t = (lang: WaLang, labels: T5) => labels[(['fr', 'en', 'pt', 'es', 'ar'] as const).indexOf(lang)] ?? labels[0];

/** Sentences said after the secret code (also prepared in the traditional languages). */
export const CARNET_SAID = {
  saved: ['Enregistré dans ton carnet.', 'Saved in your cash book.', 'Guardado no teu livro.', 'Guardado en tu libro.', 'سُجّل في دفترك.'],
  forget: ['🔐 Tu peux supprimer ton message avec le code.', '🔐 You can delete your message with the code.', '🔐 Podes apagar a mensagem com o código.', '🔐 Puedes borrar tu mensaje con el código.', '🔐 يمكنك حذف رسالتك التي فيها الرمز.'],
  wrong: ['Code incorrect. Rien n’a été fait. Réessaie, ou envoie ANNULER.', 'Wrong code. Nothing was done. Try again or send CANCEL.', 'Código errado. Nada foi feito. Tenta de novo ou envia CANCELAR.', 'Código incorrecto. No se hizo nada. Inténtalo o envía CANCELAR.', 'رمز خاطئ. لم يحدث شيء. أعد المحاولة أو أرسل ANNULER.'],
  locked: ['Trop d’essais : le code est bloqué 30 minutes. Rien n’a été fait.', 'Too many tries: the code is blocked for 30 minutes. Nothing was done.', 'Demasiadas tentativas: código bloqueado 30 minutos. Nada foi feito.', 'Demasiados intentos: código bloqueado 30 minutos. No se hizo nada.', 'محاولات كثيرة: الرمز محظور 30 دقيقة. لم يحدث شيء.'],
  unsure: ['La réponse n’est pas arrivée : c’est peut-être déjà enregistré. Renvoie ton code, rien ne sera compté deux fois.', 'No answer: it may already be saved. Send your code again; nothing is counted twice.', 'Sem resposta: talvez já esteja guardado. Reenvia o código; nada conta duas vezes.', 'Sin respuesta: quizá ya está guardado. Reenvía tu código; nada se cuenta dos veces.', 'لم يصل الرد: ربما سُجّل. أعد إرسال رمزك، لن يُحسب مرتين.'],
  good: ['👌 Le compte est bon.', '👌 It matches.', '👌 Confere.', '👌 Cuadra.', '👌 الحساب مطابق.'],
} satisfies Record<string, readonly [string, string, string, string, string]>;

export const ACCOUNT_WORDS: Record<Account, T5> = {
  CASH: ['💵 Espèces', '💵 Cash', '💵 Dinheiro', '💵 Efectivo', '💵 نقدا'],
  MOBILE: ['📱 Mobile Money', '📱 Mobile Money', '📱 Mobile Money', '📱 Mobile Money', '📱 المال عبر الهاتف'],
  BANK: ['🏦 Banque', '🏦 Bank', '🏦 Banco', '🏦 Banco', '🏦 البنك'],
};
export const KIND_WORDS: Record<OpKind, T5> = {
  SALE: ['Vente', 'Sale', 'Venda', 'Venta', 'بيع'],
  EXPENSE: ['Dépense', 'Expense', 'Despesa', 'Gasto', 'مصروف'],
  SETTLEMENT: ['Client qui paie', 'Customer payment', 'Pagamento de cliente', 'Pago de cliente', 'دفعة من عميل'],
  CLOSE: ['Clôture', 'Day closing', 'Fecho', 'Cierre', 'إغلاق اليوم'],
  CANCEL: ['Annulation', 'Cancellation', 'Anulação', 'Anulación', 'إلغاء'],
  OPENING: ['Argent de départ', 'Opening money', 'Dinheiro inicial', 'Dinero inicial', 'رصيد البداية'],
  OWNER_IN: ['Versement personnel', 'Money I add', 'Entrada pessoal', 'Aporte personal', 'إيداع شخصي'],
  OWNER_OUT: ['Retrait personnel', 'Money I take', 'Retirada pessoal', 'Retiro personal', 'سحب شخصي'],
  TRANSFER: ['Transfert', 'Transfer', 'Transferência', 'Transferencia', 'تحويل'],
};
const BACK: T5 = ['0 · Retour au carnet · ANNULER · MENU', '0 · Back to cash book · CANCEL · MENU', '0 · Voltar ao livro · CANCELAR · MENU', '0 · Volver al libro · CANCELAR · MENU', '0 · رجوع · ANNULER · MENU'];

export function money(n: number, currency: string): string {
  const digits = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${n < 0 ? '−' : ''}${digits} ${currency === 'XOF' || currency === 'XAF' ? 'FCFA' : currency}`;
}

/** « 5000 », « 5 000 », « 5.000 F » ; jamais de décimales ni de montant ambigu. */
export function parseAmount(input: string): number | null {
  const raw = input.trim().toUpperCase().replace(/\s*(F\s?CFA|FCFA|XOF|XAF|F)$/, '').trim().replace(/[\u00a0\u202f]/g, ' ');
  if (!/^\d{1,3}([ .]\d{3})+$/.test(raw) && !/^\d{1,13}$/.test(raw)) return null;
  const n = Number(raw.replace(/[ .]/g, ''));
  return Number.isSafeInteger(n) && n <= 1e12 ? n : null;
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** « 15/01 » ou « 2027-01-15 » ; une date déjà passée dans l'année vise l'année suivante. */
export function parseDue(input: string, today: string): string | null {
  const text = input.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text), short = /^(\d{1,2})[/.-](\d{1,2})$/.exec(text);
  const build = (y: number, m: number, d: number) => { const v = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const date = new Date(`${v}T12:00:00Z`); return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v ? v : null; };
  if (iso) { const v = build(Number(iso[1]), Number(iso[2]), Number(iso[3])); return v && v >= today ? v : null; }
  if (!short) return null;
  const year = Number(today.slice(0, 4));
  const v = build(year, Number(short[2]), Number(short[1]));
  return v && v >= today ? v : build(year + 1, Number(short[2]), Number(short[1]));
}

export const accountsFor = (d: Pick<WaCarnet, 'cashier'>): readonly Account[] => d.cashier ? CASHIER_ACCOUNTS : ACCOUNTS;

const fresh = (userId: string, id: string, today: string, now: number): WaCarnet => ({
  v: 1, userId, id, step: 'business', action: null, businessId: null, name: '', currency: 'XOF', cashier: false, today,
  amount: 0, cash: 0, mobile: 0, bank: 0, account: null, to: null, customer: '', dueDate: '', reason: '', cancelsId: '', picks: [], expiresAt: now + WA_CARNET_TTL,
});

/** Retour au menu du carnet : la saisie précédente est effacée, la prochaine a sa propre référence. */
export function carnetHome(d: WaCarnet, id: string, today: string, now: number): WaCarnet {
  return { ...fresh(d.userId, id, today, now), step: 'menu', businessId: d.businessId, name: d.name, currency: d.currency, cashier: d.cashier, ...(d.country ? { country: d.country } : {}) };
}
export const pickBusiness = (d: WaCarnet, b: WaCarnetBusiness): WaCarnet => ({ ...d, step: 'menu', businessId: b.id, name: b.name, currency: b.currency, cashier: b.cashier, ...(b.country ? { country: b.country } : {}) });

/** VENTE 85 000, DÉPENSE, CAISSE ou BILAN : ouvre directement la bonne question ; le code secret reste demandé avant d'écrire. */
export function applyStart(d: WaCarnet, start: CarnetStart | undefined): WaCarnet {
  if (!start) return d;
  if (!d.businessId) return { ...d, start };
  const base: WaCarnet = { ...d };
  delete base.start;
  if (start.label) base.label = start.label;
  if (start.op === 'BILAN' || start.op === 'VIEW') return { ...base, action: 'VIEW', step: 'code', ...(start.op === 'BILAN' ? { bilan: true } : {}) };
  const amount = start.amount ?? 0;
  if (!amount) return { ...base, action: start.op, step: 'amount' };
  return start.op === 'SALE' ? { ...base, action: 'SALE', amount, step: 'paid' } : { ...base, action: 'EXPENSE', amount, step: 'account' };
}

const RECEIPT_KINDS: readonly CarnetWaAction[] = ['SALE', 'EXPENSE', 'SETTLEMENT', 'OWNER_IN', 'OWNER_OUT', 'OPENING', 'TRANSFER'];
/** Une photo reçue devant le code secret est gardée avec le brouillon ; elle n'est jointe qu'à l'enregistrement confirmé. */
export function carnetPhotoAnswer(data: WaCarnet, media: { kind: string; mediaId: string; mime: string | null }, lang: WaLang, now: number): CarnetWaResult {
  const d: WaCarnet = { ...data, expiresAt: now + WA_CARNET_TTL };
  const ok = d.step === 'code' && d.action !== null && RECEIPT_KINDS.includes(d.action) && media.kind === 'image' && (media.mime === 'image/jpeg' || media.mime === 'image/png');
  if (!ok) return { data: d, reply: `${t(lang, ['📎 La photo d’un reçu se joint au moment du code secret (image JPG ou PNG). Tu peux continuer sans photo.', '📎 A receipt photo is attached at the secret code step (JPG or PNG). You can continue without it.', '📎 A foto do recibo junta-se no momento do código (JPG ou PNG). Podes continuar sem foto.', '📎 La foto del recibo se adjunta al pedir el código (JPG o PNG). Puedes seguir sin foto.', '📎 تُرفق صورة الإيصال عند طلب الرمز (JPG أو PNG). يمكنك المتابعة دونها.'])}\n${prompt(d, lang)}` };
  const next = { ...d, receipt: media.mediaId };
  return { data: next, reply: `${t(lang, ['📎 Reçu ajouté au brouillon.', '📎 Receipt added to the draft.', '📎 Recibo juntado ao rascunho.', '📎 Recibo añadido al borrador.', '📎 أُضيف الإيصال إلى المسودة.'])}\n${prompt(next, lang)}` };
}

export function startCarnetData(userId: string, id: string, today: string, now: number, businesses: WaCarnetBusiness[]): WaCarnet {
  const d = fresh(userId, id, today, now);
  return businesses.length === 1 ? pickBusiness(d, businesses[0]!) : d;
}

export function readWaCarnet(answers: Record<string, string>, userId: string, now = Date.now()): WaCarnet | null {
  try {
    const d = JSON.parse(answers[WA_CARNET_KEY] ?? 'null') as WaCarnet | null;
    return d && d.v === 1 && d.userId === userId && d.expiresAt > now && typeof d.step === 'string' && Array.isArray(d.picks) ? d : null;
  } catch { return null; }
}

/** Une autre demande (MENU, STOP, un autre service…) quitte le carnet ; dans un nom ou un motif, seuls les mots de sortie comptent. */
export function leavesCarnet(input: string, d: Pick<WaCarnet, 'step'>): boolean {
  const word = normalizeWaCommand(input);
  // Linking the number to another account always leaves the conversation.
  if (/^(MENU|STOP|ARRET|DESABONNER|START|BONJOUR|SALUT|HELLO)$/.test(word) || /^(LIER|LINK) [A-Z0-9-]{6,}$/.test(word) || (word.startsWith('WA:') && !/^WA:(ANSWER:\d+|BACK)$/.test(word))) return true;
  if (WA_GLOBAL_COMMAND.test(word)) return true;
  // Salutations et préférences des cinq langues : jamais enregistrées comme nom ou motif.
  if (GREETING.test(word) || LIGHT_ON.test(word) || LIGHT_OFF.test(word) || PRIVACY.test(word)) return true;
  if (d.step === 'customer' || d.step === 'reason') return false;
  if (d.step === 'menu' && /^(VENTE|DEPENSE|SOLDE)$/.test(word)) return false;
  return /^(AIDE|LANGUE|LANGUAGE|IDIOMA|PAYS|COUNTRY|PAIS|DJELI|ASSISTANCE|CONSEILLER|SUPPORT|FONCTIONS|SIMULATEUR|CREER|SECURISER|GERER|DEVELOPPER)\b|^RECHERCHE /.test(word) || Boolean(resolveWaIntent(input));
}

export function menuText(d: WaCarnet, lang: WaLang): string {
  const items: T5[] = [
    ['1 · 💰 J’ai vendu', '1 · 💰 I sold', '1 · 💰 Vendi', '1 · 💰 He vendido', '1 · 💰 بعت'],
    ['2 · 🧾 J’ai dépensé', '2 · 🧾 I spent', '2 · 🧾 Gastei', '2 · 🧾 He gastado', '2 · 🧾 صرفت'],
    ['3 · 🤝 Un client m’a payé', '3 · 🤝 A customer paid me', '3 · 🤝 Um cliente pagou-me', '3 · 🤝 Un cliente me pagó', '3 · 🤝 دفع لي عميل'],
    ['4 · 👀 Voir ma caisse', '4 · 👀 See my money', '4 · 👀 Ver a minha caixa', '4 · 👀 Ver mi caja', '4 · 👀 عرض صندوقي'],
    ['5 · 🔒 Fermer ma journée', '5 · 🔒 Close my day', '5 · 🔒 Fechar o dia', '5 · 🔒 Cerrar mi día', '5 · 🔒 إغلاق يومي'],
    ...(d.cashier ? [] : [
      ['6 · 🔁 Autre mouvement', '6 · 🔁 Other movement', '6 · 🔁 Outro movimento', '6 · 🔁 Otro movimiento', '6 · 🔁 حركة أخرى'] as T5,
      ['7 · ↩️ Annuler une erreur', '7 · ↩️ Undo a mistake', '7 · ↩️ Anular um erro', '7 · ↩️ Anular un error', '7 · ↩️ إلغاء خطأ'] as T5,
    ]),
  ];
  return [`📒 *${t(lang, ['Mon carnet', 'My cash book', 'O meu livro de caixa', 'Mi libro de caja', 'دفتري'])}* — ${d.name}`, ...items.map(x => t(lang, x)), t(lang, ['Envoie le chiffre. MENU pour quitter.', 'Send the number. MENU to leave.', 'Envia o número. MENU para sair.', 'Envía el número. MENU para salir.', 'أرسل الرقم. MENU للخروج.'])].join('\n');
}

const numbered = (lang: WaLang, labels: readonly T5[]) => labels.map((x, i) => `${i + 1} · ${t(lang, x)}`);
const OTHER: readonly OpKind[] = ['OPENING', 'OWNER_IN', 'OWNER_OUT', 'TRANSFER'];
const PAID: readonly T5[] = [
  ['Tout en espèces 💵', 'All in cash 💵', 'Tudo em dinheiro 💵', 'Todo en efectivo 💵', 'كله نقدا 💵'],
  ['Tout par Mobile Money 📱', 'All by Mobile Money 📱', 'Tudo por Mobile Money 📱', 'Todo por Mobile Money 📱', 'كله عبر الهاتف 📱'],
  ['Une partie, ou les deux ✂️', 'Part of it, or both ✂️', 'Uma parte, ou os dois ✂️', 'Una parte, o ambos ✂️', 'جزء منه أو الاثنان ✂️'],
  ['Rien pour le moment (crédit) ⏳', 'Nothing yet (credit) ⏳', 'Nada por agora (fiado) ⏳', 'Nada por ahora (fiado) ⏳', 'لا شيء الآن (دين) ⏳'],
  ['Tout à la banque 🏦', 'All to the bank 🏦', 'Tudo no banco 🏦', 'Todo al banco 🏦', 'كله في البنك 🏦'],
];
const DUE: readonly T5[] = [
  ['Dans 7 jours', 'In 7 days', 'Daqui a 7 dias', 'En 7 días', 'بعد 7 أيام'],
  ['Dans 30 jours', 'In 30 days', 'Daqui a 30 dias', 'En 30 días', 'بعد 30 يوما'],
  ['Je ne sais pas', 'I don’t know', 'Não sei', 'No lo sé', 'لا أعرف'],
];

function lines(d: WaCarnet, lang: WaLang): string[] {
  const cur = d.currency;
  const received = d.cash + d.mobile + d.bank;
  if (d.action === 'SALE') return [
    ...stockSummary(d),
    `💰 ${t(lang, KIND_WORDS.SALE)} : ${money(d.amount, cur)}`,
    ...ACCOUNTS.flatMap(a => { const v = a === 'CASH' ? d.cash : a === 'MOBILE' ? d.mobile : d.bank; return v ? [`${t(lang, ACCOUNT_WORDS[a])} : ${money(v, cur)}`] : []; }),
    ...(d.amount > received ? [`⏳ ${t(lang, ['Reste à recevoir', 'Still to receive', 'Falta receber', 'Falta cobrar', 'الباقي'])} : ${money(d.amount - received, cur)} — ${d.customer}`] : []),
    ...(d.dueDate ? [`📅 ${t(lang, ['À payer le', 'Due on', 'A pagar em', 'A pagar el', 'يستحق في'])} ${d.dueDate.split('-').reverse().join('/')}`] : []),
  ];
  if (d.action === 'CANCEL') return [`↩️ ${t(lang, KIND_WORDS.CANCEL)} : ${d.picks.find(p => p.id === d.cancelsId)?.text ?? ''}`, `📝 ${d.reason}`];
  if (d.action === 'CLOSE') return [`🔒 ${t(lang, ['Argent compté dans la caisse', 'Money counted in the till', 'Dinheiro contado na caixa', 'Dinero contado en la caja', 'المال المعدود في الصندوق'])} : ${money(d.amount, cur)}`];
  if (d.action === 'TRANSFER') return [`🔁 ${t(lang, KIND_WORDS.TRANSFER)} : ${money(d.amount, cur)}`, `${t(lang, ACCOUNT_WORDS[d.account ?? 'CASH'])} → ${t(lang, ACCOUNT_WORDS[d.to ?? 'MOBILE'])}`];
  if (d.action && d.action !== 'VIEW' && d.action !== 'LIST') return [`🧾 ${t(lang, KIND_WORDS[d.action])} : ${money(d.amount, cur)}`, ...(d.account ? [t(lang, ACCOUNT_WORDS[d.account])] : []), ...(d.customer ? [`👤 ${d.customer}`] : []), ...(d.label ? [`📝 ${d.label}`] : [])];
  return [];
}

export function prompt(d: WaCarnet, lang: WaLang, businesses: WaCarnetBusiness[] = []): string {
  // Where « 0 » is an amount (cash, Mobile Money, counted till), going back is written RETOUR.
  const zeroIsValue = d.step === 'cash' || d.step === 'mobile' || (d.step === 'amount' && d.action === 'CLOSE');
  const back = zeroIsValue ? t(lang, ['RETOUR · ANNULER · MENU', 'BACK · CANCEL · MENU', 'VOLTAR · CANCELAR · MENU', 'VOLVER · CANCELAR · MENU', 'RETOUR · ANNULER · MENU']) : t(lang, BACK);
  const join = (...x: string[]) => [...x, back].join('\n');
  switch (d.step) {
    case 'stock': return stockPrompt(d, false, lang);
    case 'stockQuantity': return stockPrompt(d, true, lang);
    case 'business': return [`🏢 ${t(lang, ['Quel carnet ? Envoie le numéro.', 'Which cash book? Send the number.', 'Que livro? Envia o número.', '¿Qué libro? Envía el número.', 'أي دفتر؟ أرسل الرقم.'])}`, ...businesses.map((b, i) => `${i + 1} · ${b.name}`), 'MENU'].join('\n');
    case 'menu': return menuText(d, lang);
    case 'other': return join(...numbered(lang, OTHER.map(k => KIND_WORDS[k])));
    case 'amount': return join(d.action === 'CLOSE'
      ? t(lang, ['🔢 Compte l’argent de ta caisse. Combien ? (ex. 25000)', '🔢 Count the till. How much? (e.g. 25000)', '🔢 Conta a caixa. Quanto? (ex. 25000)', '🔢 Cuenta la caja. ¿Cuánto? (ej. 25000)', '🔢 عدّ الصندوق. كم؟ (مثال 25000)'])
      : t(lang, ['🔢 Quel montant ? (ex. 5000)', '🔢 How much? (e.g. 5000)', '🔢 Que montante? (ex. 5000)', '🔢 ¿Qué importe? (ej. 5000)', '🔢 كم المبلغ؟ (مثال 5000)']));
    case 'paid': return join(`💰 ${t(lang, KIND_WORDS.SALE)} : ${money(d.amount, d.currency)}`, t(lang, ['Combien as-tu reçu maintenant ?', 'How much did you receive now?', 'Quanto recebeste agora?', '¿Cuánto has recibido ahora?', 'كم قبضت الآن؟']), ...numbered(lang, d.cashier ? PAID.slice(0, 4) : PAID));
    case 'cash': return join(t(lang, ['💵 Combien en espèces ? (0 si rien)', '💵 How much in cash? (0 if none)', '💵 Quanto em dinheiro? (0 se nada)', '💵 ¿Cuánto en efectivo? (0 si nada)', '💵 كم نقدا؟ (0 إن لا شيء)']));
    case 'mobile': return join(t(lang, ['📱 Combien par Mobile Money ? (0 si rien)', '📱 How much by Mobile Money? (0 if none)', '📱 Quanto por Mobile Money? (0 se nada)', '📱 ¿Cuánto por Mobile Money? (0 si nada)', '📱 كم عبر الهاتف؟ (0 إن لا شيء)']));
    case 'customer': return join(d.action === 'SETTLEMENT'
      ? t(lang, ['👤 Quel client te paie ? (nom ou téléphone)', '👤 Which customer is paying? (name or phone)', '👤 Que cliente paga? (nome ou telefone)', '👤 ¿Qué cliente paga? (nombre o teléfono)', '👤 أي عميل يدفع؟ (الاسم أو الهاتف)'])
      : t(lang, ['👤 Qui te doit cet argent ? (nom ou téléphone)', '👤 Who owes you this? (name or phone)', '👤 Quem te deve? (nome ou telefone)', '👤 ¿Quién te debe? (nombre o teléfono)', '👤 من عليه هذا المال؟ (الاسم أو الهاتف)']));
    case 'due': return join(t(lang, ['📅 Quand doit-il te payer ? Choisis ou écris la date (ex. 15/01).', '📅 When should they pay? Choose or type the date (e.g. 15/01).', '📅 Quando deve pagar? Escolhe ou escreve a data (ex. 15/01).', '📅 ¿Cuándo debe pagar? Elige o escribe la fecha (ej. 15/01).', '📅 متى يدفع؟ اختر أو اكتب التاريخ (مثال 15/01).']), ...numbered(lang, DUE));
    case 'account': {
      const q: T5 = d.action === 'EXPENSE' ? ['Payé avec quoi ?', 'Paid with?', 'Pago com quê?', '¿Pagado con?', 'بماذا دفعت؟']
        : d.action === 'TRANSFER' ? ['D’où vient l’argent ?', 'From where?', 'De onde?', '¿Desde dónde?', 'من أين؟']
        : d.action === 'OWNER_OUT' ? ['Pris dans quoi ?', 'Taken from?', 'Retirado de?', '¿Sacado de?', 'أُخذ من؟']
        : ['Reçu où ?', 'Received where?', 'Recebido onde?', '¿Recibido dónde?', 'أين استلمته؟'];
      return join(t(lang, q), ...numbered(lang, accountsFor(d).map(a => ACCOUNT_WORDS[a])));
    }
    case 'to': return join(t(lang, ['Vers où ?', 'To where?', 'Para onde?', '¿Hacia dónde?', 'إلى أين؟']), ...numbered(lang, accountsFor(d).filter(a => a !== d.account).map(a => ACCOUNT_WORDS[a])));
    case 'pick': return join(t(lang, ['Quelle ligne est fausse ?', 'Which line is wrong?', 'Que linha está errada?', '¿Qué línea está mal?', 'أي سطر خاطئ؟']), ...d.picks.map((p, i) => `${i + 1} · ${p.text}`));
    case 'reason': return join(t(lang, ['📝 Pourquoi l’annuler ? (quelques mots)', '📝 Why cancel it? (a few words)', '📝 Porquê anular? (poucas palavras)', '📝 ¿Por qué anularla? (pocas palabras)', '📝 لماذا الإلغاء؟ (كلمات قليلة)']));
    case 'code': {
      const head = lines(d, lang);
      const ask = d.action === 'VIEW' || d.action === 'LIST'
        ? t(lang, ['🔐 Envoie ton code secret WhatsApp (6 chiffres) pour voir. ANNULER pour arrêter.', '🔐 Send your WhatsApp secret code (6 digits) to view. CANCEL to stop.', '🔐 Envia o teu código secreto (6 dígitos) para ver. CANCELAR para parar.', '🔐 Envía tu código secreto (6 cifras) para ver. CANCELAR para parar.', '🔐 أرسل رمزك السري (6 أرقام) للعرض. ANNULER للإيقاف.'])
        : t(lang, ['🔐 Tout est bon ? Envoie ton code secret WhatsApp (6 chiffres) pour enregistrer. 0 pour recommencer, ANNULER pour arrêter.', '🔐 All good? Send your WhatsApp secret code (6 digits) to save. 0 to start again, CANCEL to stop.', '🔐 Tudo certo? Envia o teu código secreto (6 dígitos) para guardar. 0 para recomeçar, CANCELAR para parar.', '🔐 ¿Todo bien? Envía tu código secreto (6 cifras) para guardar. 0 para empezar de nuevo, CANCELAR para parar.', '🔐 كل شيء صحيح؟ أرسل رمزك السري (6 أرقام) للحفظ. 0 للبدء من جديد، ANNULER للإيقاف.']);
      const photo = d.action && RECEIPT_KINDS.includes(d.action) ? [d.receipt
        ? t(lang, ['📎 Photo du reçu jointe.', '📎 Receipt photo attached.', '📎 Foto do recibo junta.', '📎 Foto del recibo adjunta.', '📎 صورة الإيصال مرفقة.'])
        : t(lang, ['📎 Facultatif : envoie d’abord la photo du reçu.', '📎 Optional: send the receipt photo first.', '📎 Opcional: envia primeiro a foto do recibo.', '📎 Opcional: envía antes la foto del recibo.', '📎 اختياري: أرسل صورة الإيصال أولا.'])] : [];
      return [...head, ...(head.length ? [''] : []), ...photo, ask].join('\n');
    }
  }
}

/** L'opération envoyée au serveur : mêmes champs et mêmes contrôles que sur le site. */
export function carnetInput(d: WaCarnet): OpInput {
  const kind = d.action as OpKind;
  const head = { clientRef: `wa-${d.id}`, kind, opDate: d.today, amount: d.amount, label: d.label ?? '' };
  if (kind === 'SALE') return { ...head, ...(d.stockId ? { stockId: d.stockId, stockQuantity: d.stockQuantity ?? 0 } : {}), received: { CASH: d.cash, MOBILE: d.mobile, BANK: d.bank }, customer: d.customer, ...(d.dueDate && d.amount > d.cash + d.mobile + d.bank ? { dueDate: d.dueDate } : {}) };
  if (kind === 'TRANSFER') return { ...head, account: d.account, toAccount: d.to };
  if (kind === 'SETTLEMENT') return { ...head, account: d.account, customer: d.customer };
  if (kind === 'CLOSE') return { ...head, reason: '' };
  if (kind === 'CANCEL') return { ...head, amount: 0, cancelsId: d.cancelsId, reason: d.reason };
  return { ...head, account: d.account };
}

const choice = <T,>(list: readonly T[], input: string): T | undefined => /^\d{1,2}$/.test(input) ? list[Number(input) - 1] : undefined;

/** Une réponse dans la conversation. `ids` fournit la référence de la prochaine opération. */
export function carnetAnswer(data: WaCarnet, input: string, lang: WaLang, businesses: WaCarnetBusiness[], now: number, newId: string): CarnetWaResult {
  const raw = input.trim().slice(0, 300);
  const word = normalizeWaCommand(raw);
  const answer = /^WA:ANSWER:(\d+)$/.exec(word)?.[1] ?? raw;
  const d: WaCarnet = { ...data, expiresAt: now + WA_CARNET_TTL };
  const say = (next: WaCarnet, note = ''): CarnetWaResult => ({ data: next, reply: [note, prompt(next, lang, businesses)].filter(Boolean).join('\n') });
  const bad = (note?: T5) => say(d, `🤔 ${t(lang, note ?? ['Je n’ai pas compris. Réponds à la question.', 'I didn’t understand. Please answer the question.', 'Não percebi. Responde à pergunta.', 'No entendí. Responde a la pregunta.', 'لم أفهم. أجب عن السؤال.'])}`);
  if (/^(ANNULER|CANCEL|CANCELAR)$/.test(word)) return { data: null, reply: t(lang, ['👍 C’est annulé, rien n’a été écrit. Envoie CARNET ou MENU.', '👍 Cancelled, nothing was saved. Send CARNET or MENU.', '👍 Anulado, nada foi guardado. Envia CARNET ou MENU.', '👍 Anulado, no se guardó nada. Envía CARNET o MENU.', '👍 أُلغي، لم يُحفظ شيء. أرسل CARNET أو MENU.']) };
  if (d.step === 'stock' || d.step === 'stockQuantity') { const next = stockAnswer(d, answer); return next ? say(next) : bad(); }
  if (d.step !== 'business' && d.step !== 'menu' && (answer === '0' || /^(RETOUR|BACK|VOLTAR|VOLVER)$/.test(word) || word === 'WA:BACK') && !((d.step === 'cash' || d.step === 'mobile') && answer === '0') && !(d.step === 'amount' && d.action === 'CLOSE' && answer === '0')) return say(carnetHome(d, newId, d.today, now));

  if (d.step === 'business') { const b = choice(businesses, answer); return b ? say(applyStart(pickBusiness(d, b), d.start)) : bad(); }
  if (d.step === 'menu') {
    const actions: CarnetWaAction[] = ['SALE', 'EXPENSE', 'SETTLEMENT', 'VIEW', 'CLOSE'];
    const action = choice(actions, answer) ?? (word === 'VENTE' ? 'SALE' : word === 'DEPENSE' ? 'EXPENSE' : word === 'SOLDE' ? 'VIEW' : undefined);
    if (action === 'VIEW') return say({ ...d, action, step: 'code' });
    if (action) return say({ ...d, action, step: action === 'SETTLEMENT' ? 'customer' : 'amount' });
    if (!d.cashier && answer === '6') return say({ ...d, step: 'other' });
    if (!d.cashier && answer === '7') return say({ ...d, action: 'LIST', step: 'code' });
    return bad();
  }
  if (d.step === 'other') { const action = choice(OTHER, answer); return action ? say({ ...d, action, step: 'amount' }) : bad(); }
  const amountProblem: T5 = ['Écris le montant en chiffres, sans virgule (ex. 5000).', 'Type the amount in digits, no decimals (e.g. 5000).', 'Escreve o montante em algarismos, sem vírgula (ex. 5000).', 'Escribe el importe en cifras, sin decimales (ej. 5000).', 'اكتب المبلغ بالأرقام دون فواصل (مثال 5000).'];
  if (d.step === 'amount') {
    const n = parseAmount(answer);
    if (n === null || (n === 0 && d.action !== 'CLOSE')) return bad(amountProblem);
    const next = { ...d, amount: n };
    if (d.action === 'SALE') return say({ ...next, step: 'paid' });
    if (d.action === 'CLOSE') return say({ ...next, step: 'code' });
    return say({ ...next, step: 'account' });
  }
  const afterPaid = (next: WaCarnet) => next.amount > next.cash + next.mobile + next.bank ? say({ ...next, step: 'customer' }) : say({ ...next, step: 'code', customer: '', dueDate: '' });
  if (d.step === 'paid') {
    const pick = choice(d.cashier ? [1, 2, 3, 4] : [1, 2, 3, 4, 5], answer);
    const zero = { ...d, cash: 0, mobile: 0, bank: 0 };
    if (pick === 1) return afterPaid({ ...zero, cash: d.amount });
    if (pick === 2) return afterPaid({ ...zero, mobile: d.amount });
    if (pick === 3) return say({ ...zero, step: 'cash' });
    if (pick === 4) return afterPaid(zero);
    if (pick === 5) return afterPaid({ ...zero, bank: d.amount });
    return bad();
  }
  const tooMuch: T5 = ['Tu ne peux pas avoir reçu plus que la vente.', 'You cannot receive more than the sale.', 'Não podes receber mais do que a venda.', 'No puedes recibir más que la venta.', 'لا يمكن أن تقبض أكثر من قيمة البيع.'];
  if (d.step === 'cash' || d.step === 'mobile') {
    const n = parseAmount(answer);
    if (n === null) return bad(amountProblem);
    if (d.step === 'cash') return n > d.amount ? bad(tooMuch) : say({ ...d, cash: n, step: 'mobile' });
    return d.cash + n > d.amount ? bad(tooMuch) : afterPaid({ ...d, mobile: n });
  }
  if (d.step === 'customer') {
    if (raw.replace(/\s+/g, ' ').length < 2 || raw.length > 120 || /^\d{1,3}$/.test(raw)) return bad();
    const next = { ...d, customer: raw.replace(/\s+/g, ' ') };
    return say({ ...next, step: d.action === 'SETTLEMENT' ? 'amount' : 'due' });
  }
  if (d.step === 'due') {
    const dueDate = answer === '1' ? addDays(d.today, 7) : answer === '2' ? addDays(d.today, 30) : answer === '3' ? '' : parseDue(answer, d.today);
    return dueDate === null ? bad() : say({ ...d, dueDate, step: 'code' });
  }
  if (d.step === 'account') {
    const account = choice(accountsFor(d), answer);
    if (!account) return bad();
    return say({ ...d, account, step: d.action === 'TRANSFER' ? 'to' : 'code' });
  }
  if (d.step === 'to') { const to = choice(accountsFor(d).filter(a => a !== d.account), answer); return to ? say({ ...d, to, step: 'code' }) : bad(); }
  if (d.step === 'pick') { const p = choice(d.picks, answer); return p ? say({ ...d, action: 'CANCEL', cancelsId: p.id, step: 'reason' }) : bad(); }
  if (d.step === 'reason') return raw.length < 3 ? bad() : say({ ...d, reason: raw, step: 'code' });
  // Code step: only the six digits run anything; the server verifies them.
  if (/^\d{6}$/.test(raw)) {
    if (d.action !== 'VIEW' && d.action !== 'LIST') { const problem = inputError(carnetInput(d), d.today); if (problem) return say(carnetHome(d, newId, d.today, now), `🤔 ${problem.message}`); }
    return { data: d, reply: '', pin: raw };
  }
  return say(d);
}
