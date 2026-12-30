// Carnet par WhatsApp, côté serveur. Une opération n'est écrite et un chiffre n'est montré qu'après le code secret
// WhatsApp choisi dans le compte ; tout passe ensuite par le moteur du site (rôle, abonnement, caissier, rejeu).
import { nextWaStockPage } from './whatsappStock.server';
import { stockText } from './whatsappStock';
import type { SupabaseClient } from '@supabase/supabase-js';
import { COUNTRIES } from './countries';
import type { BotState, BotTurn } from './whatsappBot';
import {
  ACCOUNT_WORDS, CARNET_SAID, KIND_WORDS, WA_CARNET_KEY, accountsFor, applyStart, carnetAnswer, carnetHome, carnetInput, carnetPhotoAnswer, menuText, money, prompt, startCarnetData, t,
  type WaCarnet, type WaCarnetBusiness,
} from './whatsappCarnet';
import { daySummary } from './carnet';
import { MAX_PHOTO_BYTES } from './carnetPhoto';
import type { CarnetStart } from './whatsappBot';
import type { InboundMediaRef } from './whatsappMedia';
import type { WaLang } from './whatsappTransactionCatalog';
import type { CarnetView } from './carnetOffline';
import type { CarnetOp } from './carnet';
import { businessDay } from './businessDay';

type Db = SupabaseClient<any>;

export async function waCarnetBusinesses(db: Db, userId: string, country: string | null): Promise<WaCarnetBusiness[]> {
  const { data: members, error } = await db.from('memberships').select('business_id,role').eq('user_id', userId).in('role', ['OWNER', 'CASHIER']).limit(50);
  if (error) throw new Error(`whatsapp carnet members ${error.code}`);
  const roles = new Map((members ?? []).map(m => [String(m.business_id), String(m.role)]));
  if (!roles.size) return [];
  const { data: rows, error: readError } = await db.from('businesses').select('id,name,country,created_at').in('id', [...roles.keys()]).order('created_at');
  if (readError) throw new Error(`whatsapp carnet businesses ${readError.code}`);
  const all = (rows ?? []) as { id: string; name: string; country: string }[];
  const here = all.filter(b => b.country === country);
  return (here.length ? here : all).slice(0, 9).map(b => ({ id: String(b.id), name: String(b.name), currency: COUNTRIES.find(c => c.code === b.country)?.currency ?? 'XOF', cashier: roles.get(String(b.id)) === 'CASHIER', country: String(b.country) }));
}

async function engineFor(db: Db, userId: string) {
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data.user?.email) return null;
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta['first_name'], meta['last_name']].filter(v => typeof v === 'string' && v).join(' ') || String(meta['full_name'] ?? data.user.email);
  const { createEngine } = await import('./engine.server');
  return createEngine(db, { id: userId, name, email: data.user.email });
}

/** A refusal decided by the server rules (role, subscription, closed day…), as opposed to a technical failure. */
const refusal = (e: unknown) => e && typeof e === 'object' && typeof (e as { status?: unknown }).status === 'number' && (e as { status: number }).status < 500 ? String((e as { message?: unknown }).message ?? '') : null;

// While the conversation is open, its replies carry names and amounts: none is copied into the back-office history.
function turnOf(state: BotState, data: WaCarnet | null, reply: string): BotTurn {
  const answers = { ...state.answers };
  if (data) answers[WA_CARNET_KEY] = JSON.stringify(data); else delete answers[WA_CARNET_KEY];
  return { state: { ...state, step: 'menu', answers }, replies: [reply], action: 'none', ...(data ? { privateLog: true } : {}) };
}

const SETUP: Record<WaLang, string> = {
  fr: '🔐 Pour tenir ton carnet ici, choisis d’abord ton code secret WhatsApp : ouvre ton compte → Paramètres → WhatsApp. Puis reviens et envoie CARNET.',
  en: '🔐 To use your cash book here, first choose your WhatsApp secret code: your account → Settings → WhatsApp. Then send CARNET.',
  pt: '🔐 Para usares o livro aqui, escolhe primeiro o teu código secreto: a tua conta → Definições → WhatsApp. Depois envia CARNET.',
  es: '🔐 Para usar tu libro aquí, elige primero tu código secreto: tu cuenta → Ajustes → WhatsApp. Luego envía CARNET.',
  ar: '🔐 لاستعمال دفترك هنا، اختر أولا رمزك السري: حسابك ← الإعدادات ← واتساب. ثم أرسل CARNET.',
};

/** Access check without showing anything: the same read as the Web, its figures discarded. */
async function openBusiness(db: Db, userId: string, data: WaCarnet): Promise<string | null> {
  const engine = await engineFor(db, userId);
  if (!engine) return 'Ton compte n’a pas pu être vérifié.';
  try { await engine.handle('GET', `/v2/businesses/${data.businessId}/carnet`, {}); return null; }
  catch (e) { const why = refusal(e); if (why === null) throw e; return why; }
}

export async function beginWaCarnet(db: Db, userId: string | null, state: BotState, lang: WaLang, now = Date.now(), start?: CarnetStart): Promise<BotTurn> {
  const { waNativeMessage } = await import('./whatsappNative');
  if (!userId) return turnOf(state, null, waNativeMessage('link', lang));
  const businesses = await waCarnetBusinesses(db, userId, state.country);
  if (!businesses.length) return turnOf(state, null, waNativeMessage('none', lang));
  const { pinConfigured } = await import('./whatsappPin.server');
  if (!(await pinConfigured(db, userId))) return turnOf(state, null, SETUP[lang]);
  const started = applyStart(startCarnetData(userId, crypto.randomUUID(), businessDay(state.country), now, businesses), start);
  // La date est celle du pays du carnet choisi.
  const data = started.country ? { ...started, today: businessDay(started.country) } : started;
  if (data.businessId) { const why = await openBusiness(db, userId, data); if (why !== null) return turnOf(state, null, `📒 ${data.name}\n${why}\nMENU`); }
  return turnOf(state, data, prompt(data, lang, businesses));
}

export async function continueWaCarnet(db: Db, userId: string, state: BotState, current: WaCarnet, input: string | null, lang: WaLang, messageId: string, now = Date.now(), media: InboundMediaRef | null = null): Promise<BotTurn> {
  const businesses = current.step === 'business' ? await waCarnetBusinesses(db, userId, state.country) : [];
  if (input === null && media?.kind === 'image') { const r = carnetPhotoAnswer(current, media, lang, now); return turnOf(state, r.data, r.reply); }
  if (input === null) return turnOf(state, current, `${t(lang, ['Réponds avec un chiffre : je ne lis pas les vocaux ni les images ici.', 'Reply with a number: voice and pictures are not read here.', 'Responde com um número: aqui não leio áudios nem imagens.', 'Responde con un número: aquí no leo audios ni imágenes.', 'أجب برقم: لا أقرأ الرسائل الصوتية أو الصور هنا.'])}\n${prompt(current, lang, businesses)}`);
  // Six digits where no amount is expected may be the secret code (even sent twice): masked in the stored conversation first.
  if (/^\s*\d{6}\s*$/.test(input) && !['amount', 'cash', 'mobile'].includes(current.step)) {
    const { error } = await db.from('whatsapp_messages').update({ body: '[code secret masqué]' }).eq('meta_message_id', messageId).eq('direction', 'in');
    if (error) throw new Error(`whatsapp pin mask failed: ${error.code}`);
  }
  // The day changes while a conversation stays open: what is not yet at the code step takes today's date.
  const data = current.step === 'code' ? current : { ...current, today: businessDay(current.country ?? state.country) };
  if (data.step === 'stock' && input.trim() === '9' && (data.stockMore || (data.stockPage ?? 0)>0)) {
    const engine=await engineFor(db,userId); if (engine) { const next=await nextWaStockPage(engine,data.businessId!,data,true); return turnOf(state,next,prompt(next,lang)); }
  }
  const result = carnetAnswer(data, input, lang, businesses, now, crypto.randomUUID());
  if (current.step === 'business' && result.data?.businessId) {
    const why = await openBusiness(db, userId, result.data);
    if (why !== null) return turnOf(state, null, `📒 ${result.data.name}\n${why}\nMENU`);
  }
  if (!result.pin || !result.data) return turnOf(state, result.data, result.reply);
  return runWithCode(db, userId, state, result.data, result.pin, lang, now);
}

async function runWithCode(db: Db, userId: string, state: BotState, data: WaCarnet, pin: string, lang: WaLang, now: number): Promise<BotTurn> {
  const { verifyWaPin } = await import('./whatsappPin.server');
  const check = await verifyWaPin(db, userId, pin, now);
  if (check === 'none') return turnOf(state, null, SETUP[lang]);
  if (check === 'locked') return turnOf(state, null, t(lang, CARNET_SAID.locked));
  if (check === 'wrong') return turnOf(state, data, t(lang, CARNET_SAID.wrong));
  const engine = await engineFor(db, userId);
  if (!engine) return turnOf(state, null, 'Ton compte n’a pas pu être vérifié. Rien n’a été fait.');
  const path = `/v2/businesses/${data.businessId}/carnet`;
  const home = carnetHome(data, crypto.randomUUID(), businessDay(data.country ?? state.country), now);
  const cur = data.currency;
  const forget = t(lang, CARNET_SAID.forget);
  const balances = (v: CarnetView) => accountsFor(data).map(a => `${t(lang, ACCOUNT_WORDS[a])} : ${money(v.state.balances[a], cur)}`);
  try {
    if (data.action === 'VIEW') {
      const v = await engine.handle('GET', path, {}) as CarnetView;
      if (data.bilan) return turnOf(state, home, [bilanText(data, v, lang), '', forget, menuText(home, lang)].join('\n'));
      const debtors = v.state.receivables.filter(r => r.due > 0).sort((a, b) => b.due - a.due);
      const reply = [
        `👀 ${data.name}`, ...balances(v), '',
        `${t(lang, ['Vendu aujourd’hui', 'Sold today', 'Vendido hoje', 'Vendido hoy', 'مبيعات اليوم'])} : ${money(v.day.sold, cur)}`,
        `${t(lang, ['Reçu aujourd’hui', 'Received today', 'Recebido hoje', 'Recibido hoy', 'المقبوض اليوم'])} : ${money(v.day.received, cur)}`,
        `${t(lang, ['Dépensé aujourd’hui', 'Spent today', 'Gasto hoje', 'Gastado hoy', 'مصروف اليوم'])} : ${money(v.day.spent, cur)}`,
        `⏳ ${t(lang, ['Reste à recevoir', 'Still to receive', 'Falta receber', 'Falta cobrar', 'الباقي'])} : ${money(v.state.totalDue, cur)}`,
        ...debtors.slice(0, 8).map(r => `• ${r.customer} : ${money(r.due, cur)}`),
        ...(debtors.length > 8 ? [`… +${debtors.length - 8}`] : []),
        '', forget, menuText(home, lang),
      ].join('\n');
      return turnOf(state, home, reply);
    }
    if (data.action === 'LIST') {
      const v = await engine.handle('GET', path, {}) as CarnetView;
      const cancelled = new Set(v.ops.filter(o => o.kind === 'CANCEL').map(o => o.cancelsId));
      const open = (o: CarnetOp) => o.kind !== 'CANCEL' && !cancelled.has(o.id) && (o.kind === 'CLOSE' ? v.state.lastClose?.id === o.id : !(v.state.closedThrough && o.opDate <= v.state.closedThrough));
      const picks = v.ops.filter(open).slice(0, 5).map(o => ({ id: o.id, text: `${o.opDate.slice(8, 10)}/${o.opDate.slice(5, 7)} ${t(lang, KIND_WORDS[o.kind])} ${money(o.amount, cur)}${o.customer ? ` ${o.customer.slice(0, 30)}` : ''}` }));
      if (!picks.length) return turnOf(state, home, `${t(lang, ['Aucune ligne à annuler.', 'No line to cancel.', 'Nenhuma linha para anular.', 'Ninguna línea para anular.', 'لا يوجد سطر للإلغاء.'])}\n${menuText(home, lang)}`);
      const next: WaCarnet = { ...home, action: 'CANCEL', step: 'pick', picks };
      const older = v.ops.filter(open).length > picks.length ? `\n${t(lang, ['Les lignes plus anciennes s’annulent dans ton compte → Carnet.', 'Older lines are cancelled in your account → Cash book.', 'As linhas mais antigas anulam-se na tua conta → Carnet.', 'Las líneas más antiguas se anulan en tu cuenta → Carnet.', 'تُلغى السطور الأقدم من حسابك ← الدفتر.'])}` : '';
      return turnOf(state, next, `${forget}\n${prompt(next, lang)}${older}`);
    }
    if (data.action === 'SALE' && !data.stockPicked) {
      const picked = await nextWaStockPage(engine,data.businessId!,data,false);
      if (picked.stockArticles?.length) { const next: WaCarnet = { ...picked, step: 'stock' }; return turnOf(state, next, prompt(next, lang)); }
    }
    const res = await engine.handle('POST', path, carnetInput(data)) as CarnetView & { op?: CarnetOp };
    const gap = data.action === 'CLOSE' && res.op ? res.op.amount - (res.op.expected ?? 0) : 0;
    const receipt = data.receipt && res.op ? await attachReceipt(engine, path, data, res.op.id, lang) : null;
    const reply = [
      `✅ ${t(lang, CARNET_SAID.saved)}`,
      ...(receipt ? [receipt] : []),
      ...(res.op?.stockWarning ? [stockText('warning',lang)] : res.op?.stockBefore != null ? [stockText('updated',lang)] : []),
      ...(data.action === 'CLOSE' && res.op ? [`${t(lang, ['Attendu', 'Expected', 'Esperado', 'Esperado', 'المتوقع'])} : ${money(res.op.expected ?? 0, cur)}`, gap === 0 ? t(lang, CARNET_SAID.good) : `⚠️ ${gap < 0 ? t(lang, ['Il manque', 'Missing', 'Faltam', 'Faltan', 'ينقص']) : t(lang, ['Il y a en plus', 'Extra', 'A mais', 'Sobran', 'يزيد'])} ${money(Math.abs(gap), cur)}`] : []),
      ...balances(res),
      '', forget, menuText(home, lang),
    ].join('\n');
    return turnOf(state, home, reply);
  } catch (e) {
    const why = refusal(e);
    if (why !== null) return turnOf(state, home, `⚠️ ${why}\n${menuText(home, lang)}`);
    // Result unknown: the same reference is kept, so sending the code again never writes twice.
    console.error('whatsapp carnet', e instanceof Error ? e.message : 'error');
    return turnOf(state, data, t(lang, CARNET_SAID.unsure));
  }
}

/** Hier et aujourd'hui en trois chiffres ; la différence n'est ni un bénéfice ni le solde de la caisse (cahier, page 10). */
export function bilanText(data: WaCarnet, v: Pick<CarnetView, 'ops'>, lang: WaLang): string {
  const yesterday = new Date(Date.parse(`${data.today}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const block = (day: string, label: string) => {
    const s = daySummary(v.ops, day);
    const title = `📅 ${label} (${day.slice(8, 10)}/${day.slice(5, 7)})`;
    if (!s.count) return `${title}\n${t(lang, ['Aucune opération enregistrée.', 'No entry recorded.', 'Nenhuma operação registada.', 'No hay operaciones registradas.', 'لا توجد عمليات مسجلة.'])}`;
    return [title,
      `${t(lang, ['Reçu', 'Received', 'Recebido', 'Recibido', 'المقبوض'])} : ${money(s.received, data.currency)}`,
      `${t(lang, ['Versé', 'Paid out', 'Pago', 'Pagado', 'المدفوع'])} : ${money(s.spent, data.currency)}`,
      `${t(lang, ['Différence', 'Difference', 'Diferença', 'Diferencia', 'الفرق'])} : ${s.net > 0 ? '+' : ''}${money(s.net, data.currency)}`,
      ...(s.credit ? [`${t(lang, ['Vendu à crédit', 'Sold on credit', 'Vendido fiado', 'Vendido fiado', 'بيع بالدين'])} : ${money(s.credit, data.currency)}`] : [])].join('\n');
  };
  return [`📊 ${data.name}`, block(yesterday, t(lang, ['Hier', 'Yesterday', 'Ontem', 'Ayer', 'أمس'])), block(data.today, t(lang, ['Aujourd’hui', 'Today', 'Hoje', 'Hoy', 'اليوم'])),
    t(lang, ['La différence n’est ni ton bénéfice ni le solde de ta caisse. Pour le détail : 4 · Voir ma caisse.', 'The difference is neither profit nor your balance. For details: 4 · See my money.', 'A diferença não é lucro nem o saldo. Detalhes: 4 · Ver a minha caixa.', 'La diferencia no es beneficio ni el saldo. Detalle: 4 · Ver mi caja.', 'الفرق ليس ربحك ولا رصيدك. للتفاصيل: 4 · عرض صندوقي.'])].join('\n');
}

/** La ligne est déjà écrite : une photo qui échoue ne la bloque jamais, la personne l'ajoute dans son compte. */
async function attachReceipt(engine: { handle: (method: string, path: string, body: unknown) => Promise<unknown> }, path: string, data: WaCarnet, opId: string, lang: WaLang): Promise<string> {
  try {
    const { downloadWhatsAppMedia } = await import('./whatsappVoice.server');
    const file = await downloadWhatsAppMedia(data.receipt!, MAX_PHOTO_BYTES);
    if (!file || file === 'too_long') throw new Error('unavailable');
    const contentBase64 = Buffer.from(file.bytes).toString('base64');
    await engine.handle('POST', `${path}/photos`, { clientRef: `wp-${data.id}`, opId, docType: 'RECEIPT', mimeType: file.mime, contentBase64 });
    return t(lang, ['📎 Photo du reçu jointe à la ligne.', '📎 Receipt photo attached to the line.', '📎 Foto do recibo junta à linha.', '📎 Foto del recibo adjunta a la línea.', '📎 أُرفقت صورة الإيصال بالسطر.']);
  } catch (e) {
    console.error('whatsapp receipt', e instanceof Error ? e.message : 'error');
    return t(lang, ['⚠️ La photo n’a pas pu être jointe : ajoute-la dans ton compte → Carnet.', '⚠️ The photo could not be attached: add it in your account → Cash book.', '⚠️ A foto não foi junta: adiciona-a na conta → Carnet.', '⚠️ No se pudo adjuntar la foto: añádela en tu cuenta → Carnet.', '⚠️ تعذر إرفاق الصورة: أضفها من حسابك ← الدفتر.']);
  }
}
