// Devis et factures par WhatsApp, côté serveur. Tout passe par le moteur du site (rôle, abonnement, numérotation,
// journal) ; les écritures et les listes demandent le code secret WhatsApp, ou la confirmation dans le compte.
import { businessDay } from './businessDay';
import type { SupabaseClient } from '@supabase/supabase-js';
import { COUNTRIES } from './countries';
import type { BotState, BotTurn } from './whatsappBot';
import { nextWaStockPage } from './whatsappStock.server';
import { stockText } from './whatsappStock';
import type { StockArticle } from './carnetStock';
import { CARNET_SAID, t } from './whatsappCarnet';
import {
  SALES_SAID, WA_SALES_KEY, detailText, salesAnswer, salesDocument, salesHome, salesMenu, salesMoney, salesPicks, salesPrompt, startSalesData, toSalesRecord,
  type WaSales, type WaSalesBusiness,
} from './whatsappSales';
import { WA_FEATURES, waFeatureUrl, type WaLang } from './whatsappTransactionCatalog';
import { WA_DRAFT_KEY, WA_DRAFT_TTL, nativeFields, readWaDraft, waNativeMessage, type WaDraft } from './whatsappNative';
import type { RecordItem } from './types';

type Db = SupabaseClient<any>;
type CarnetLink = { stock?: StockArticle[]; stockWarning?: boolean; stockAfter?: number | null; linked: boolean; amount: number; canLink: boolean };
const fcfaZone = (country: string) => { const currency = COUNTRIES.find(c => c.code === country)?.currency; return currency === 'XOF' || currency === 'XAF'; };

export async function waSalesBusinesses(db: Db, userId: string, country: string | null): Promise<{ list: WaSalesBusiness[]; cashierOnly: boolean }> {
  const { data: members, error } = await db.from('memberships').select('business_id,role').eq('user_id', userId).limit(50);
  if (error) throw new Error(`whatsapp sales members ${error.code}`);
  const ids = (members ?? []).filter(m => m.role !== 'CASHIER').map(m => String(m.business_id));
  if (!ids.length) return { list: [], cashierOnly: Boolean(members?.length) };
  const { data: rows, error: readError } = await db.from('businesses').select('id,name,country,created_at').in('id', ids).order('created_at');
  if (readError) throw new Error(`whatsapp sales businesses ${readError.code}`);
  const all = (rows ?? []) as { id: string; name: string; country: string }[];
  const here = all.filter(b => b.country === country);
  return { list: (here.length ? here : all).slice(0, 9).map(b => ({ id: String(b.id), name: String(b.name), country: String(b.country), fcfa: fcfaZone(String(b.country)) })), cashierOnly: false };
}

async function actorFor(db: Db, userId: string) {
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data.user?.email) return null;
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta['first_name'], meta['last_name']].filter(v => typeof v === 'string' && v).join(' ') || String(meta['full_name'] ?? data.user.email);
  return { id: userId, name, email: data.user.email };
}
async function engineFor(db: Db, userId: string) {
  const actor = await actorFor(db, userId);
  if (!actor) return null;
  const { createEngine } = await import('./engine.server');
  return createEngine(db, actor);
}

/** A refusal decided by the server rules (role, subscription, already done…), as opposed to a technical failure. */
const refusal = (e: unknown) => e && typeof e === 'object' && typeof (e as { status?: unknown }).status === 'number' && (e as { status: number }).status < 500 ? String((e as { message?: unknown }).message ?? '') : null;

// While the conversation is open, its replies carry names and amounts: none is copied into the back-office history.
function turnOf(state: BotState, data: WaSales | null, reply: string): BotTurn {
  const answers = { ...state.answers };
  if (data) answers[WA_SALES_KEY] = JSON.stringify(data); else delete answers[WA_SALES_KEY];
  return { state: { ...state, step: 'menu', answers }, replies: [reply], action: 'none', ...(data ? { privateLog: true } : {}) };
}

const accountUrl = (feature: 'invoices' | 'security', base: string | null, country: string | null, lang: WaLang) => {
  const f = WA_FEATURES.find(x => x.id === feature);
  return f ? waFeatureUrl(f, base, country, lang) ?? '' : '';
};
const withUrl = (text: string, url: string) => [text, url].filter(Boolean).join('\n');

const openInAccount = (lang: WaLang) => t(lang, ['🔐 Sans code secret WhatsApp, fais-le dans ton compte : Gérer → Devis & factures. (Pour le faire ici : Paramètres → WhatsApp → code secret.)', '🔐 Without a WhatsApp secret code, do it in your account: Manage → Quotes & invoices. (To do it here: Settings → WhatsApp → secret code.)', '🔐 Sem código secreto, faz na tua conta: Gerir → Orçamentos e faturas. (Para fazer aqui: Definições → WhatsApp → código secreto.)', '🔐 Sin código secreto, hazlo en tu cuenta: Gestionar → Presupuestos y facturas. (Para hacerlo aquí: Ajustes → WhatsApp → código secreto.)', '🔐 دون رمز سري، قم بذلك في حسابك. (للقيام به هنا: الإعدادات ← واتساب ← الرمز السري.)']);
const notFcfa = (lang: WaLang) => t(lang, ['Ici, les devis et factures ne sont possibles que pour les entreprises des pays en franc CFA pour le moment. Ton carnet fonctionne : envoie CARNET.', 'Quotes and invoices are only available here for businesses in CFA franc countries for now. Your cash book works: send CARNET.', 'Por agora, orçamentos e faturas aqui só para empresas em países do franco CFA. O teu livro funciona: envia CARNET.', 'Por ahora, aquí los presupuestos y facturas solo son para empresas de países del franco CFA. Tu libro funciona: envía CARNET.', 'حاليا عروض الأسعار والفواتير هنا لشركات بلدان الفرنك الإفريقي فقط. دفترك يعمل: أرسل CARNET.']);

/** Access check without showing anything: the same rules as the Web (role and subscription), list discarded. */
async function openBusiness(db: Db, userId: string, data: WaSales, lang: WaLang): Promise<string | null> {
  if (!fcfaZone(data.country)) return notFcfa(lang);
  const engine = await engineFor(db, userId);
  if (!engine) return 'Ton compte n’a pas pu être vérifié.';
  try { await engine.handle('GET', `/v2/businesses/${data.businessId}/invoices`, {}); return null; }
  catch (e) { const why = refusal(e); if (why === null) throw e; return why; }
}

export async function beginWaSales(db: Db, userId: string | null, state: BotState, lang: WaLang, base: string | null, now = Date.now()): Promise<BotTurn> {
  if (!userId) return turnOf(state, null, withUrl(waNativeMessage('link', lang), accountUrl('security', base, state.country, lang)));
  const { list, cashierOnly } = await waSalesBusinesses(db, userId, state.country);
  if (cashierOnly) return turnOf(state, null, t(lang, ['En tant que caissier, tu as accès au carnet seulement. Envoie CARNET.', 'As a cashier you only have the cash book. Send CARNET.', 'Como caixa só tens o livro de caixa. Envia CARNET.', 'Como cajero solo tienes el libro de caja. Envía CARNET.', 'بصفتك أمين صندوق لديك الدفتر فقط. أرسل CARNET.']));
  if (!list.length) return turnOf(state, null, waNativeMessage('none', lang));
  const { pinConfigured } = await import('./whatsappPin.server');
  const data = startSalesData(userId, crypto.randomUUID(), businessDay(state.country), now, await pinConfigured(db, userId), list);
  if (data.businessId) { const why = await openBusiness(db, userId, data, lang); if (why !== null) return turnOf(state, null, `🧾 ${data.name}\n${why}\nMENU`); }
  return turnOf(state, data, salesPrompt(data, lang, list));
}

export async function continueWaSales(db: Db, userId: string, state: BotState, current: WaSales, input: string | null, lang: WaLang, messageId: string, base: string | null, now = Date.now()): Promise<BotTurn> {
  const businesses = current.step === 'business' ? (await waSalesBusinesses(db, userId, state.country)).list : [];
  if (input === null) return turnOf(state, current, `${t(lang, ['Réponds par écrit ou avec un chiffre : je ne lis pas les vocaux ni les images ici.', 'Reply in writing or with a number: voice and pictures are not read here.', 'Responde por escrito ou com um número: aqui não leio áudios nem imagens.', 'Responde por escrito o con un número: aquí no leo audios ni imágenes.', 'أجب كتابة أو برقم: لا أقرأ الرسائل الصوتية أو الصور هنا.'])}\n${salesPrompt(current, lang, businesses)}`);
  // Six digits where no amount is expected may be the secret code (even sent twice): masked in the stored conversation first.
  if (/^\s*\d{6}\s*$/.test(input) && !['quantity', 'price', 'cash', 'mobile'].includes(current.step)) {
    const { error } = await db.from('whatsapp_messages').update({ body: '[code secret masqué]' }).eq('meta_message_id', messageId).eq('direction', 'in');
    if (error) throw new Error(`whatsapp pin mask failed: ${error.code}`);
  }
  const data = current.step === 'code' ? current : { ...current, today: businessDay(current.country || state.country) };
  if (current.step === 'stock' && input.trim() === '9' && (current.stockMore || (current.stockPage ?? 0)>0)) {
    const engine=await engineFor(db,userId); if (engine) { const next=await nextWaStockPage(engine,current.businessId!,current,true); return turnOf(state,next,salesPrompt(next,lang)); }
  }
  const result = salesAnswer(data, input, lang, businesses, now, crypto.randomUUID());
  if (current.step === 'business' && result.data?.businessId) {
    const why = await openBusiness(db, userId, result.data, lang);
    if (why !== null) return turnOf(state, null, `🧾 ${result.data.name}\n${why}\nMENU`);
  }
  if (result.data && result.open) return openRecord(db, userId, state, result.data, result.open, lang, now);
  if (result.data && result.account) return stageInAccount(state, result.data, lang, base, now);
  if (result.data && result.pin) return runWithCode(db, userId, state, result.data, result.pin, lang, base, now);
  return turnOf(state, result.data, result.reply);
}

/** Detail of one line of the list the person has just unlocked with the code; read again, never from the stored state. */
async function openRecord(db: Db, userId: string, state: BotState, data: WaSales, id: string, lang: WaLang, now: number): Promise<BotTurn> {
  const home = salesHome(data, crypto.randomUUID(), now);
  const engine = await engineFor(db, userId);
  if (!engine) return turnOf(state, null, 'Ton compte n’a pas pu être vérifié.');
  const path = `/v2/businesses/${data.businessId}/invoices`;
  try {
    const found = (await engine.handle('GET', path, {}) as RecordItem[]).find(r => r.id === id);
    if (!found) return turnOf(state, home, salesMenu(home, lang));
    let record = toSalesRecord(found);
    if (!record.quote && !record.credit && (record.status === 'APPROVED' || record.status === 'PAID')) {
      const link = await engine.handle('GET', `${path}/${id}/carnet`, {}) as CarnetLink;
      record = { ...record, inCarnet: link.linked, canCash: link.canLink, amount: link.canLink ? link.amount : record.amount };
    }
    const next: WaSales = { ...data, step: 'detail', record, picks: [] };
    return turnOf(state, next, detailText(next, lang));
  } catch (e) {
    const why = refusal(e);
    if (why === null) throw e;
    return turnOf(state, home, `⚠️ ${why}\n${salesMenu(home, lang)}`);
  }
}

/** « COMPTE » : the new quote or invoice waits in the account (« Démarches WhatsApp à confirmer ») ; nothing is written yet. */
function stageInAccount(state: BotState, data: WaSales, lang: WaLang, base: string | null, now: number): BotTurn {
  const pending = readWaDraft(state.answers, now);
  // One entry at a time: whatever is already waiting is never erased by this one.
  if (pending && pending.id !== data.id) return turnOf(state, data, pending.phase === 'ready'
    ? t(lang, ['⏸️ Une autre démarche attend déjà ta confirmation. Confirme-la ou ferme-la dans ton compte, puis renvoie COMPTE.', '⏸️ Another request is already waiting. Confirm or close it in your account, then send ACCOUNT again.', '⏸️ Já há outro pedido à espera. Confirma-o ou fecha-o na conta e envia CONTA outra vez.', '⏸️ Ya hay otro trámite esperando. Confírmalo o ciérralo en tu cuenta y vuelve a enviar CUENTA.', '⏸️ هناك طلب آخر في الانتظار. أكده أو أغلقه في حسابك ثم أرسل COMPTE.'])
    : t(lang, ['⏸️ Tu avais commencé une autre saisie. Envoie MENU puis CONTINUER pour la finir, ou MENU puis ANNULER pour l’effacer. Refais ensuite ce document.', '⏸️ You had started another entry. Send MENU then CONTINUE to finish it, or MENU then CANCEL to erase it. Then redo this document.', '⏸️ Tinhas outro preenchimento. Envia MENU e CONTINUAR para o terminar, ou MENU e CANCELAR para apagar. Depois refaz este documento.', '⏸️ Tenías otra entrada. Envía MENU y CONTINUAR para terminarla, o MENU y CANCELAR para borrarla. Luego rehaz este documento.', '⏸️ كان لديك إدخال آخر. أرسل MENU ثم CONTINUER لإكماله، أو MENU ثم ANNULER لحذفه. ثم أعد هذا المستند.']));
  const doc = salesDocument(data);
  const draft: WaDraft = { version: 1, id: data.id, userId: data.userId, feature: 'invoices', country: data.country, businessId: data.businessId, businessName: data.name, phase: 'ready', index: 0, values: { title: doc.title, ...doc.data }, paused: true, expiresAt: now + WA_DRAFT_TTL };
  draft.index = nativeFields(draft).length;
  // The conversation ends here: the person continues in the account.
  const turn = turnOf(state, null, withUrl(t(lang, SALES_SAID.staged), accountUrl('security', base, data.country, lang)));
  turn.state.answers[WA_DRAFT_KEY] = JSON.stringify(draft);
  return turn;
}

async function runWithCode(db: Db, userId: string, state: BotState, data: WaSales, pin: string, lang: WaLang, base: string | null, now: number): Promise<BotTurn> {
  const home = salesHome(data, crypto.randomUUID(), now);
  const creating = data.action === 'QUOTE' || data.action === 'INVOICE';
  const { verifyWaPin } = await import('./whatsappPin.server');
  const check = await verifyWaPin(db, userId, pin, now);
  const inAccount = () => withUrl(openInAccount(lang), accountUrl('invoices', base, data.country, lang));
  if (check === 'none') return creating ? turnOf(state, { ...data, pin: false }, salesPrompt({ ...data, pin: false }, lang)) : turnOf(state, null, inAccount());
  if (check === 'locked') {
    const locked = t(lang, CARNET_SAID.locked);
    return creating ? turnOf(state, { ...data, pin: false }, `${locked}\n${salesPrompt({ ...data, pin: false }, lang)}`) : turnOf(state, null, `${locked}\n${inAccount()}`);
  }
  if (check === 'wrong') return turnOf(state, data, t(lang, CARNET_SAID.wrong));
  const engine = await engineFor(db, userId);
  if (!engine) return turnOf(state, null, 'Ton compte n’a pas pu être vérifié. Rien n’a été fait.');
  const path = `/v2/businesses/${data.businessId}/invoices`;
  const forget = t(lang, CARNET_SAID.forget);
  const done = (...lines: string[]) => turnOf(state, home, [...lines, '', forget, salesMenu(home, lang)].join('\n'));
  try {
    if (data.action === 'QUOTES' || data.action === 'INVOICES') {
      const records = await engine.handle('GET', path, {}) as RecordItem[];
      const { picks, more } = salesPicks(records, data.action, lang, data.today);
      if (!picks.length) return done(data.action === 'QUOTES' ? t(lang, SALES_SAID.noQuote) : t(lang, SALES_SAID.noInvoice));
      const next: WaSales = { ...data, step: 'pick', picks };
      return turnOf(state, next, [forget, salesPrompt(next, lang), ...(more ? [`… +${more} ${t(lang, ['dans ton compte', 'in your account', 'na tua conta', 'en tu cuenta', 'في حسابك'])}`] : [])].join('\n'));
    }
    if (creating) {
      // The engine entry point first (desk restriction, role, subscription), then the creation with its stable id:
      // sending the code again after a lost answer never creates a second document.
      await engine.handle('GET', path, {});
      const actor = (await actorFor(db, userId))!;
      const { makeEngineContext } = await import('./engineContext.server');
      const ctx = makeEngineContext(db, actor);
      const business = await ctx.businessFor(data.businessId!);
      const { recordRoutes } = await import('./engineRecords.server');
      const record = await recordRoutes(ctx, 'POST', ['businesses', business.id, 'invoices'], salesDocument(data), business, data.id) as RecordItem;
      const reference = String(record.data['reference'] ?? '');
      return done(data.action === 'QUOTE'
        ? `✅ ${t(lang, SALES_SAID.quoteCreated)} : ${reference}`
        : `✅ ${t(lang, SALES_SAID.invoiceCreated)} : ${reference}`,
        data.action === 'QUOTE'
          ? t(lang, SALES_SAID.quoteNext)
          : t(lang, SALES_SAID.invoiceNext));
    }
    const record = data.record!;
    if (data.action === 'CONVERT') {
      const out = await engine.handle('POST', `${path}/${record.id}/convert`, {}) as { invoice: RecordItem };
      return done(`✅ ${t(lang, SALES_SAID.invoiceCreated)} : ${String(out.invoice.data['reference'] ?? '')}`, t(lang, SALES_SAID.invoiceNext));
    }
    if (data.action === 'SUBMIT') {
      const out = await engine.handle('PATCH', `${path}/${record.id}`, { status: 'IN_REVIEW', expectedRevision: record.revision }) as RecordItem;
      return done(out.status === 'APPROVED'
        ? `✅ ${record.reference} : ${t(lang, SALES_SAID.validated)}`
        : `✅ ${record.reference} : ${t(lang, SALES_SAID.inCheck)}`);
    }
    if (!data.stockPicked) {
      const picked = await nextWaStockPage(engine,data.businessId!,data,false);
      if (picked.stockArticles?.length) { const next: WaSales = { ...picked, step:'stock' }; return turnOf(state, next, salesPrompt(next, lang)); }
    }
    const out = await engine.handle('POST', `${path}/${record.id}/carnet`, { ...(data.stockId ? { stockId:data.stockId, stockQuantity:data.stockQuantity ?? 0 } : {}), received: { CASH: data.cash, MOBILE: data.mobile, BANK: data.bank }, ...(data.dueDate && record.amount > data.cash + data.mobile + data.bank ? { dueDate: data.dueDate } : {}) }) as CarnetLink;
    return done(`✅ ${t(lang, SALES_SAID.written)} : ${record.reference} · ${salesMoney(out.amount)}`, ...(out.stockWarning ? [stockText('warning',lang)] : out.stockAfter != null ? [stockText('updated',lang)] : []));
  } catch (e) {
    const why = refusal(e);
    if (why !== null) return turnOf(state, home, `⚠️ ${why}\n${salesMenu(home, lang)}`);
    // Result unknown: the same entry is kept; the server refuses to do it a second time.
    console.error('whatsapp sales', e instanceof Error ? e.message : 'error');
    return turnOf(state, data, t(lang, SALES_SAID.unsure));
  }
}
