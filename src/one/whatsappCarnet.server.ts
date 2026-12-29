// Carnet par WhatsApp, côté serveur. Une opération n'est écrite et un chiffre n'est montré qu'après le code secret
// WhatsApp choisi dans le compte ; tout passe ensuite par le moteur du site (rôle, abonnement, caissier, rejeu).
import type { SupabaseClient } from '@supabase/supabase-js';
import { COUNTRIES } from './countries';
import type { BotState, BotTurn } from './whatsappBot';
import {
  ACCOUNT_WORDS, KIND_WORDS, WA_CARNET_KEY, accountsFor, carnetAnswer, carnetHome, carnetInput, menuText, money, prompt, startCarnetData, t,
  type WaCarnet, type WaCarnetBusiness,
} from './whatsappCarnet';
import type { WaLang } from './whatsappTransactionCatalog';
import type { CarnetView } from './carnetOffline';
import type { CarnetOp } from './carnet';

type Db = SupabaseClient<any>;
const today = () => new Date().toISOString().slice(0, 10);

export async function waCarnetBusinesses(db: Db, userId: string, country: string | null): Promise<WaCarnetBusiness[]> {
  const { data: members, error } = await db.from('memberships').select('business_id,role').eq('user_id', userId).in('role', ['OWNER', 'CASHIER']).limit(50);
  if (error) throw new Error(`whatsapp carnet members ${error.code}`);
  const roles = new Map((members ?? []).map(m => [String(m.business_id), String(m.role)]));
  if (!roles.size) return [];
  const { data: rows, error: readError } = await db.from('businesses').select('id,name,country,created_at').in('id', [...roles.keys()]).order('created_at');
  if (readError) throw new Error(`whatsapp carnet businesses ${readError.code}`);
  const all = (rows ?? []) as { id: string; name: string; country: string }[];
  const here = all.filter(b => b.country === country);
  return (here.length ? here : all).slice(0, 9).map(b => ({ id: String(b.id), name: String(b.name), currency: COUNTRIES.find(c => c.code === b.country)?.currency ?? 'XOF', cashier: roles.get(String(b.id)) === 'CASHIER' }));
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

export async function beginWaCarnet(db: Db, userId: string | null, state: BotState, lang: WaLang, now = Date.now()): Promise<BotTurn> {
  const { waNativeMessage } = await import('./whatsappNative');
  if (!userId) return turnOf(state, null, waNativeMessage('link', lang));
  const businesses = await waCarnetBusinesses(db, userId, state.country);
  if (!businesses.length) return turnOf(state, null, waNativeMessage('none', lang));
  const { pinConfigured } = await import('./whatsappPin.server');
  if (!(await pinConfigured(db, userId))) return turnOf(state, null, SETUP[lang]);
  const data = startCarnetData(userId, crypto.randomUUID(), today(), now, businesses);
  if (data.businessId) { const why = await openBusiness(db, userId, data); if (why !== null) return turnOf(state, null, `📒 ${data.name}\n${why}\nMENU`); }
  return turnOf(state, data, prompt(data, lang, businesses));
}

export async function continueWaCarnet(db: Db, userId: string, state: BotState, current: WaCarnet, input: string | null, lang: WaLang, messageId: string, now = Date.now()): Promise<BotTurn> {
  const businesses = current.step === 'business' ? await waCarnetBusinesses(db, userId, state.country) : [];
  if (input === null) return turnOf(state, current, `${t(lang, ['Réponds avec un chiffre : je ne lis pas les vocaux ni les images ici.', 'Reply with a number: voice and pictures are not read here.', 'Responde com um número: aqui não leio áudios nem imagens.', 'Responde con un número: aquí no leo audios ni imágenes.', 'أجب برقم: لا أقرأ الرسائل الصوتية أو الصور هنا.'])}\n${prompt(current, lang, businesses)}`);
  // Six digits where no amount is expected may be the secret code (even sent twice): masked in the stored conversation first.
  if (/^\s*\d{6}\s*$/.test(input) && !['amount', 'cash', 'mobile'].includes(current.step)) {
    const { error } = await db.from('whatsapp_messages').update({ body: '[code secret masqué]' }).eq('meta_message_id', messageId).eq('direction', 'in');
    if (error) throw new Error(`whatsapp pin mask failed: ${error.code}`);
  }
  // The day changes while a conversation stays open: what is not yet at the code step takes today's date.
  const data = current.step === 'code' ? current : { ...current, today: today() };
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
  if (check === 'locked') return turnOf(state, null, t(lang, ['Trop d’essais : le code est bloqué 30 minutes. Rien n’a été fait.', 'Too many tries: the code is blocked for 30 minutes. Nothing was done.', 'Demasiadas tentativas: código bloqueado 30 minutos. Nada foi feito.', 'Demasiados intentos: código bloqueado 30 minutos. No se hizo nada.', 'محاولات كثيرة: الرمز محظور 30 دقيقة. لم يحدث شيء.']));
  if (check === 'wrong') return turnOf(state, data, t(lang, ['Code incorrect. Rien n’a été fait. Réessaie, ou envoie ANNULER.', 'Wrong code. Nothing was done. Try again or send CANCEL.', 'Código errado. Nada foi feito. Tenta de novo ou envia CANCELAR.', 'Código incorrecto. No se hizo nada. Inténtalo o envía CANCELAR.', 'رمز خاطئ. لم يحدث شيء. أعد المحاولة أو أرسل ANNULER.']));
  const engine = await engineFor(db, userId);
  if (!engine) return turnOf(state, null, 'Ton compte n’a pas pu être vérifié. Rien n’a été fait.');
  const path = `/v2/businesses/${data.businessId}/carnet`;
  const home = carnetHome(data, crypto.randomUUID(), today(), now);
  const cur = data.currency;
  const forget = t(lang, ['🔐 Tu peux supprimer ton message avec le code.', '🔐 You can delete your message with the code.', '🔐 Podes apagar a mensagem com o código.', '🔐 Puedes borrar tu mensaje con el código.', '🔐 يمكنك حذف رسالتك التي فيها الرمز.']);
  const balances = (v: CarnetView) => accountsFor(data).map(a => `${t(lang, ACCOUNT_WORDS[a])} : ${money(v.state.balances[a], cur)}`);
  try {
    if (data.action === 'VIEW') {
      const v = await engine.handle('GET', path, {}) as CarnetView;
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
      return turnOf(state, next, `${forget}\n${prompt(next, lang)}`);
    }
    const res = await engine.handle('POST', path, carnetInput(data)) as CarnetView & { op?: CarnetOp };
    const gap = data.action === 'CLOSE' && res.op ? res.op.amount - (res.op.expected ?? 0) : 0;
    const reply = [
      `✅ ${t(lang, ['Enregistré dans ton carnet.', 'Saved in your cash book.', 'Guardado no teu livro.', 'Guardado en tu libro.', 'سُجّل في دفترك.'])}`,
      ...(data.action === 'CLOSE' && res.op ? [`${t(lang, ['Attendu', 'Expected', 'Esperado', 'Esperado', 'المتوقع'])} : ${money(res.op.expected ?? 0, cur)}`, gap === 0 ? t(lang, ['👌 Le compte est bon.', '👌 It matches.', '👌 Confere.', '👌 Cuadra.', '👌 الحساب مطابق.']) : `⚠️ ${gap < 0 ? t(lang, ['Il manque', 'Missing', 'Faltam', 'Faltan', 'ينقص']) : t(lang, ['Il y a en plus', 'Extra', 'A mais', 'Sobran', 'يزيد'])} ${money(Math.abs(gap), cur)}`] : []),
      ...balances(res),
      '', forget, menuText(home, lang),
    ].join('\n');
    return turnOf(state, home, reply);
  } catch (e) {
    const why = refusal(e);
    if (why !== null) return turnOf(state, home, `⚠️ ${why}\n${menuText(home, lang)}`);
    // Result unknown: the same reference is kept, so sending the code again never writes twice.
    console.error('whatsapp carnet', e instanceof Error ? e.message : 'error');
    return turnOf(state, data, t(lang, ['La réponse n’est pas arrivée : c’est peut-être déjà enregistré. Renvoie ton code, rien ne sera compté deux fois.', 'No answer: it may already be saved. Send your code again; nothing is counted twice.', 'Sem resposta: talvez já esteja guardado. Reenvia o código; nada conta duas vezes.', 'Sin respuesta: quizá ya está guardado. Reenvía tu código; nada se cuenta dos veces.', 'لم يصل الرد: ربما سُجّل. أعد إرسال رمزك، لن يُحسب مرتين.']));
  }
}
