import { localizeCallbackText } from './censusCallbackMessages';
import { needsWaPin } from './whatsappPin';
// Deterministic adapter over the existing simulator. Only navigation metadata is stored here.
import { botTurn, simulatorPrompt, normalizeState, parseCountry, type BotState, type BotTurn } from './whatsappBot';
import { languageName, officialLang } from './simulator';
import { resolveTradLang, tradChoiceLines, tradHint, waTradLangs } from './whatsappTrad';
import { WA_FEATURES, WA_LANGS, WA_SECTIONS, WA_SECTION_LABELS, WA_MENU_PAGE_SIZE, availableWaFeatures, searchWaFeatures, resolveWaSection, sectionFeatures, waFeatureUrl, waLabel, type WaFeature, type WaLang, type WaSection } from './whatsappTransactionCatalog';
import { WA_DRAFT_KEY, readWaDraft, startNative, nativeAnswer, nativePrompt, waNativeMessage, NATIVE_FEATURES, type WaNativeContext } from './whatsappNative';
import { taxPortalLinks } from './taxPortals';
import { normalizeWaCommand, resolveWaIntent } from './whatsappIntent';
import { GREETING, LIGHT_OFF, LIGHT_ON, PRIVACY, backHere, expiredDraft, helpLine, lightText, offersScreen, pendingLine, privacyText, publicPage, resumeScreen, stuckScreen, webWhy } from './whatsappPremium';
export const SELF_CENSUS_KEY = '_selfcensus';
import { PNRI_KEY, readPnri, resumePnri, pnriTurn, type PnriTurn } from './whatsappPnri';

export const TX_KEY = '_tx';
export const TX_VERSION = 1;
export const TX_AI_TTL_MS = 23 * 3600_000;
type Screen = 'resume' | 'stuck' | 'offers';
type Tx = { version: 1; workflowId: string; lang: WaLang; trad: string | null; mode: 'transaction' | 'djeli'; expiresAt: number; section: WaSection | null; resume: BotState['step'] | null; page: number;
  /** Mode léger (texte court, sans image) ; `open` : mode privé coupé à la demande, sinon prénom et détails restent masqués. */
  light?: boolean; open?: boolean; miss?: number; screen?: Screen | null };
const WORDS: Record<WaLang, { menu: string; choose: string; web: string; country: string; ai: string; off: string; voice: string }> = {
  fr: { menu: 'SANKOFA ONE', choose: 'Réponds avec un chiffre. MENU · RETOUR · CONTINUER · LANGUE · PAYS', web: 'Ouvre ton espace sécurisé. Connecte-toi si nécessaire ; choisis ton entreprise. Les règles et validations habituelles restent obligatoires.', country: 'Écris PAYS suivi du pays choisi (ex. PAYS SN).', ai: 'Djeli IA est activé à ta demande. Écris ta question. STOP IA revient aux démarches sans IA.', off: 'Djeli IA est arrêté. Tes démarches restent disponibles.', voice: 'Pour les démarches sans IA, réponds par écrit. Écris Djeli IA si tu veux demander la transcription de tes vocaux.' },
  en: { menu: 'SANKOFA ONE', choose: 'Reply with a number. MENU · BACK · CONTINUE · LANGUAGE · COUNTRY', web: 'Open your secure space. Sign in if needed and choose your business. The usual rules and checks still apply.', country: 'Write COUNTRY followed by your chosen country (e.g. COUNTRY SN).', ai: 'Djeli IA is enabled at your request. Write your question. STOP IA returns to transactions without AI.', off: 'Djeli IA is off. Your applications remain available.', voice: 'For transactions without AI, reply in writing. Write Djeli IA to request voice transcription.' },
  pt: { menu: 'SANKOFA ONE', choose: 'Responde com um número. MENU · VOLTAR · CONTINUAR · IDIOMA · PAIS', web: 'Abre o teu espaço seguro. Entra se necessário e escolhe a tua empresa. As regras e verificações habituais continuam obrigatórias.', country: 'Escreve PAIS seguido do país escolhido (ex. PAIS SN).', ai: 'Djeli IA foi ativado a teu pedido. Escreve a tua pergunta. STOP IA volta aos processos sem IA.', off: 'Djeli IA está desligado. Os teus processos continuam disponíveis.', voice: 'Para processos sem IA, responde por escrito. Escreve Djeli IA para pedir a transcrição de áudio.' },
  es: { menu: 'SANKOFA ONE', choose: 'Responde con un número. MENU · VOLVER · CONTINUAR · IDIOMA · PAIS', web: 'Abre tu espacio seguro. Inicia sesión si hace falta y elige tu empresa. Las reglas y verificaciones habituales siguen siendo obligatorias.', country: 'Escribe PAIS seguido del país elegido (ej. PAIS SN).', ai: 'Djeli IA está activado a petición tuya. Escribe tu pregunta. STOP IA vuelve a los trámites sin IA.', off: 'Djeli IA está desactivado. Tus trámites siguen disponibles.', voice: 'Para trámites sin IA, responde por escrito. Escribe Djeli IA para pedir la transcripción de audio.' },
  ar: { menu: 'SANKOFA ONE', choose: 'أرسل رقما. MENU · RETOUR · CONTINUER · LANGUE · PAYS', web: 'افتح مساحتك الآمنة. سجل الدخول عند الحاجة واختر شركتك. تظل القواعد والتحققات المعتادة إلزامية.', country: 'أرسل PAYS ثم رمز البلد الذي اخترته مثل PAYS SN.', ai: 'تم تفعيل جيلي IA بطلبك. اكتب سؤالك. STOP IA يعود إلى الإجراءات دون ذكاء اصطناعي.', off: 'تم إيقاف جيلي IA. تظل إجراءاتك متاحة.', voice: 'للإجراءات دون ذكاء اصطناعي، أجب كتابة. أرسل Djeli IA لطلب تفريغ الرسائل الصوتية.' },
};
export function readTransaction(state: BotState, now = Date.now(), workflowId = ''): Tx {
  const fallback: Tx = { version: 1, workflowId, lang: (WA_LANGS.find(l => l === officialLang(state.country ?? 'CI')) ?? 'fr'), trad: null, mode: 'transaction', expiresAt: 0, section: null, resume: null, page: 0 };
  try {
    const raw = JSON.parse(state.answers[TX_KEY] ?? 'null') as Partial<Tx> | null;
    if (!raw || raw.version !== TX_VERSION || !WA_LANGS.includes(raw.lang as WaLang)) return fallback;
    return { ...fallback, lang: raw.lang as WaLang, trad: typeof raw.trad === 'string' && waTradLangs(state.country).includes(raw.trad) ? raw.trad : null, workflowId: typeof raw.workflowId === 'string' ? raw.workflowId.slice(0, 200) : workflowId,
      mode: raw.mode === 'djeli' && typeof raw.expiresAt === 'number' && raw.expiresAt > now && raw.expiresAt <= now + TX_AI_TTL_MS ? 'djeli' : 'transaction',
      expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : 0,
      section: resolveWaSection(raw.section),
      page: typeof raw.page === 'number' && Number.isInteger(raw.page) && raw.page >= 0 && raw.page <= 100 ? raw.page : 0,
      resume: typeof raw.resume === 'string' && normalizeState({ step: raw.resume }).step === raw.resume ? raw.resume as BotState['step'] : null,
      light: raw.light === true, open: raw.open === true, miss: raw.miss === 1 ? 1 : 0,
      screen: raw.screen === 'resume' || raw.screen === 'stuck' || raw.screen === 'offers' ? raw.screen : null };
  } catch { return fallback; }
}
export const transactionAiEnabled = (state: BotState, now = Date.now()) => readTransaction(state, now).mode === 'djeli';
export const transactionVoiceReply = (state: BotState) => WORDS[readTransaction(state).lang].voice;
const HINT: Record<string, Record<WaLang, string>> = {
  simulator: { fr: 'je découvre quelle entreprise me va, en 2 minutes', en: 'find the right business type in 2 minutes', pt: 'descubro a empresa certa em 2 minutos', es: 'descubro qué empresa me conviene en 2 minutos', ar: 'أكتشف الشكل المناسب في دقيقتين' },
  formalization: { fr: 'je crée ou je modifie mon entreprise', en: 'create or change my business', pt: 'crio ou altero a minha empresa', es: 'creo o modifico mi empresa', ar: 'أنشئ أو أعدّل شركتي' },
  legal: { fr: 'contrats, signatures, registres', en: 'contracts, signatures, registers', pt: 'contratos, assinaturas, registos', es: 'contratos, firmas, registros', ar: 'عقود، توقيعات، سجلات' },
  business: { fr: 'factures, ventes, impôts', en: 'invoices, sales, taxes', pt: 'faturas, vendas, impostos', es: 'facturas, ventas, impuestos', ar: 'فواتير، مبيعات، ضرائب' },
  funding: { fr: 'financement, marchés, partenaires', en: 'funding, markets, partners', pt: 'financiamento, mercados, parceiros', es: 'financiación, mercados, socios', ar: 'تمويل، أسواق، شركاء' },
  help: { fr: 'je parle à une vraie personne', en: 'talk to a real person', pt: 'falo com uma pessoa', es: 'hablo con una persona', ar: 'أتحدث مع شخص حقيقي' },
  djeli: { fr: 'je pose ma question à l’IA', en: 'ask the AI my question', pt: 'faço a minha pergunta à IA', es: 'hago mi pregunta a la IA', ar: 'أطرح سؤالي على الذكاء الاصطناعي' },
};
const HELLO: Record<WaLang, [string, string]> = {
  fr: ['👋 Bonjour ! *SANKOFA ONE* · Que veux-tu faire ?', '👉 Écris un chiffre ou le mot (ex. CRÉER).'],
  en: ['👋 Hello! *SANKOFA ONE* · What would you like to do?', '👉 Write a number or the word (e.g. CREATE).'],
  pt: ['👋 Olá! *SANKOFA ONE* · O que queres fazer?', '👉 Escreve um número ou a palavra (ex. CRIAR).'],
  es: ['👋 ¡Hola! *SANKOFA ONE* · ¿Qué quieres hacer?', '👉 Escribe un número o la palabra (ej. CREAR).'],
  ar: ['👋 مرحبا! *SANKOFA ONE* · ماذا تريد أن تفعل؟', '👉 أرسل الرقم أو اكتب الكلمة.'],
};
/** Raccourcis montrés dès l'accueil : ces mots ne sont dans aucun des chiffres du menu. */
const SHORTCUTS: Record<WaLang, string> = {
  fr: '🧾 Raccourcis : CARNET (ventes et dépenses) · DEVIS · FACTURE.',
  en: '🧾 Shortcuts: CARNET (sales and expenses) · QUOTE · INVOICE.',
  pt: '🧾 Atalhos: CARNET (vendas e despesas) · DEVIS (orçamento) · FACTURE (fatura).',
  es: '🧾 Atajos: CARNET (ventas y gastos) · DEVIS (presupuesto) · FACTURE (factura).',
  ar: '🧾 اختصارات: CARNET (المبيعات والمصاريف) · DEVIS (عرض سعر) · FACTURE (فاتورة).',
};
/** Raccourcis secondaires : offres, toutes les fonctions, une personne. */
const MORE: Record<WaLang, string> = {
  fr: '➕ OFFRES · FONCTIONS · SOS (une personne)',
  en: '➕ OFFRES (offers) · FEATURES · SOS (a person)',
  pt: '➕ OFFRES (ofertas) · FUNCOES · SOS (uma pessoa)',
  es: '➕ OFFRES (ofertas) · FUNCIONES · SOS (una persona)',
  ar: '➕ OFFRES · وظائف · SOS',
};
export function transactionMenu(lang: WaLang, light = false): string {
  const choices = WA_SECTIONS.map((s, i) => `${i + 1} · *${waLabel(WA_SECTION_LABELS[s], lang)}*`);
  return (light ? [HELLO[lang][0], ...choices, HELLO[lang][1]] : [HELLO[lang][0], ...choices, HELLO[lang][1], SHORTCUTS[lang], MORE[lang]]).join('\n');
}
const DISCOVERY: Record<WaLang, string> = {
  fr: '🔎 Pour trouver vite, écris RECHERCHE et un mot (ex. RECHERCHE stock). Tout voir : FONCTIONS.',
  en: '🔎 To find something fast, type SEARCH and a word (e.g. SEARCH stock). See all: FEATURES.',
  pt: '🔎 Para encontrar depressa, escreve PESQUISA e uma palavra (ex. PESQUISA stock). Ver tudo: FUNCOES.',
  es: '🔎 Para encontrar rápido, escribe BUSCAR y una palabra (ej. BUSCAR stock). Ver todo: FUNCIONES.',
  ar: '🔎 للبحث السريع أرسل بحث ثم كلمة (مثال: بحث المخزون). لعرض الكل: وظائف.',
};
const ADVISOR = ['👤 Parler à une personne : envoie assistance', '👤 Talk to a person: send support', '👤 Falar com uma pessoa: envia support', '👤 Hablar con una persona: envía support', '👤 للتحدث مع شخص أرسل support'] as const;
const discoveryText = (lang: WaLang) => DISCOVERY[lang];
export function waFeatureAccess(feature: WaFeature, lang: WaLang): 'chat' | 'guided' | 'web' {
  if (['transition', 'carnet', 'invoices', 'diagnostic', 'offers'].includes(feature.id)) return 'chat';
  return NATIVE_FEATURES.some(id => id === feature.id) ? 'guided' : 'web';
}
function accessLabel(feature: WaFeature, lang: WaLang): string {
  const labels = { chat: ['WhatsApp', 'WhatsApp', 'WhatsApp', 'WhatsApp', 'واتساب'], guided: ['Saisie WhatsApp', 'WhatsApp form', 'Formulário WhatsApp', 'Formulario WhatsApp', 'إدخال عبر واتساب'], web: ['Site sécurisé', 'Secure website', 'Site seguro', 'Sitio seguro', 'الموقع الآمن'] } as const;
  return waLabel(labels[waFeatureAccess(feature, lang)], lang);
}
export function transactionChoices(state: BotState): { command: string; label: string }[] {
  const tx = readTransaction(state);
  const draft = readWaDraft(state.answers);
  if (state.step !== 'menu' || (draft && !draft.paused) || (readPnri(state.answers[PNRI_KEY]) && !readPnri(state.answers[PNRI_KEY])?.paused)) return [];
  // The offers, resume and « not understood » screens have their own numbered choices.
  const shown = tx.screen === 'offers' ? offersScreen(tx.lang) : tx.screen === 'stuck' ? stuckScreen(tx.lang) : tx.screen === 'resume' ? resumeScreen(tx.lang, {}) : null;
  if (shown) return shown.split('\n').flatMap(line => { const m = /^([123]) · (.+)$/.exec(line); return m ? [{ command: m[1]!, label: m[2]! }] : []; });
  if (!tx.section) return WA_SECTIONS.map((section, i) => ({ command: String(i + 1), label: waLabel(WA_SECTION_LABELS[section], tx.lang) }));
  return sectionFeatures(tx.section, state.country).slice(tx.page * WA_MENU_PAGE_SIZE, (tx.page + 1) * WA_MENU_PAGE_SIZE).map((feature, i) => ({ command: String(i + 1), label: waLabel(feature.labels, tx.lang) }));
}
function sectionMenu(tx: Tx, country: string | null): string {
  if (!tx.section) return [transactionMenu(tx.lang, tx.light), tradHint(country, tx.lang)].filter(Boolean).join('\n');
  const features = sectionFeatures(tx.section, country);
  const pages = Math.max(1, Math.ceil(features.length / WA_MENU_PAGE_SIZE));
  const page = Math.min(tx.page, pages - 1);
  return [`*${waLabel(WA_SECTION_LABELS[tx.section], tx.lang)}*${pages > 1 ? ` · ${page + 1}/${pages}` : ''}`, ...features.slice(page * WA_MENU_PAGE_SIZE, (page + 1) * WA_MENU_PAGE_SIZE).map((f, i) => `${i + 1} · ${waLabel(f.labels, tx.lang)} — ${accessLabel(f, tx.lang)}`), ...((page + 1) * WA_MENU_PAGE_SIZE < features.length ? [`10 · ${waLabel(['Suite', 'Next', 'Seguinte', 'Siguiente', 'التالي'], tx.lang)} (${page + 2}/${pages})`] : []), ...(tx.section === 'help' ? [waLabel(ADVISOR, tx.lang)] : []), WORDS[tx.lang].choose].join('\n');
}

/** Every fixed screen of the menus, to prepare the traditional-language translations. */
export function transactionScreens(lang: WaLang): string[] {
  const tx: Tx = { version: 1, workflowId: '', lang, trad: null, mode: 'transaction', expiresAt: 0, section: null, resume: null, page: 0 };
  const pages = WA_SECTIONS.flatMap(section => Array.from({ length: Math.ceil(sectionFeatures(section, 'CI').length / WA_MENU_PAGE_SIZE) }, (_, page) => sectionMenu({ ...tx, section, page }, 'CI')));
  const words = WORDS[lang];
  return [transactionMenu(lang), ...pages, words.choose, words.web, words.country, words.ai, words.off, words.voice, PIN_PROMPT[lang] ?? ''];
}

/** Read the linked business projection only for a native form, not for ordinary navigation. */
const PIN_PROMPT: Record<string, string> = {
  fr: 'Pour finir ici, envoie ton code secret WhatsApp (6 chiffres), choisi dans ton compte → Paramètres → WhatsApp. Le message sera masqué. Sans code, confirme dans ton compte. ANNULER pour arrêter.',
  en: 'To finish here, send your WhatsApp secret code (6 digits), chosen in your account → Settings → WhatsApp. The message will be masked. Without a code, confirm in your account. CANCEL to stop.',
  pt: 'Para terminar aqui, envia o teu código secreto WhatsApp (6 dígitos), escolhido na tua conta → Definições → WhatsApp. A mensagem será ocultada. CANCELAR para parar.',
  es: 'Para terminar aquí, envía tu código secreto de WhatsApp (6 cifras), elegido en tu cuenta → Ajustes → WhatsApp. El mensaje se ocultará. CANCELAR para parar.',
  ar: 'للإنهاء هنا، أرسل رمزك السري لواتساب (6 أرقام) الذي اخترته في حسابك ← الإعدادات ← واتساب. ستُخفى الرسالة. ANNULER للإيقاف.',
};
export function transactionNeedsNative(state: BotState, input: string): boolean {
  if (readWaDraft(state.answers)) return true;
  const word = normalizeWaCommand(input);
  const tx = readTransaction(state);
  const id = resolveWaIntent(input)?.feature;
  const feature = id ? availableWaFeatures(state.country).find(f => f.id === id) : state.step === 'menu' && tx.section && Number(word) <= WA_MENU_PAGE_SIZE ? sectionFeatures(tx.section, state.country)[tx.page * WA_MENU_PAGE_SIZE + Number(word) - 1] : undefined;
  return Boolean(feature && NATIVE_FEATURES.some(f => f === feature.id));
}

function draftLabel(featureId: string, lang: WaLang): string {
  const f = WA_FEATURES.find(x => x.id === featureId);
  return f ? waLabel(f.labels, lang) : featureId;
}

export const RESUME_WORDS = /^(CONTINUER|REPRENDRE|RESUME|CONTINUE|CONTINUAR|WA:CONTINUE)$/;

/** Buttons/lists use their exact technical ID; never their translated title. */
export function transactionTurn(prev: BotState, input: string, base: string | null, opts: { now?: number; workflowId?: string; native?: WaNativeContext; firstName?: string | null; pendingWork?: 'carnet' | 'invoices'; expiredWork?: 'carnet' | 'invoices' } = {}): BotTurn {
  const now = opts.now ?? Date.now();
  const tx = readTransaction(prev, now, opts.workflowId);
  const state: BotState = { ...prev, answers: { ...prev.answers } };
  const draft = readWaDraft(state.answers, now);
  // A draft too old to resume is named once, so CONTINUER never fails silently (cahier, test R04).
  let expired: string | null = null;
  if (!draft && state.answers[WA_DRAFT_KEY]) {
    try { const old = JSON.parse(state.answers[WA_DRAFT_KEY]!) as { feature?: unknown; expiresAt?: unknown };
      if (typeof old.feature === 'string' && typeof old.expiresAt === 'number' && old.expiresAt <= now) expired = old.feature; } catch { expired = null; }
  }
  if (state.answers[WA_DRAFT_KEY] && (!draft || !opts.native || draft.userId !== opts.native.userId)) delete state.answers[WA_DRAFT_KEY];
  expired ??= opts.expiredWork ?? null;
  const word = input.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toUpperCase().slice(0, 500);
  const found = resolveWaIntent(input);
  // While a form awaits an answer, a lone « Vente », « Dépense » or « Caisse » is that answer (a label), not a new request.
  const bareWord = found?.feature === 'carnet' && found.values['op'] !== undefined && found.values['amount'] === undefined;
  const intent = bareWord && draft && !draft.paused && draft.phase === 'fields' ? null : found;
  // Words of the five languages accepted like their number (cahier, page 5).
  const moduleNames: Record<string, WaSection> = { CREER: 'formalization', CREATE: 'formalization', CRIAR: 'formalization', CREAR: 'formalization', SECURISER: 'legal', SECURE: 'legal', PROTEGER: 'legal', 'إنشاء': 'formalization', 'حماية': 'legal', GERER: 'business', MANAGE: 'business', GERIR: 'business', GESTIONAR: 'business', 'إدارة': 'business', DEVELOPPER: 'funding', GROW: 'funding', DESENVOLVER: 'funding', DESARROLLAR: 'funding', 'تطوير': 'funding', SIMULATEUR: 'simulator' };
  const explicitModule = /^WA:MODULE:/.test(word) ? resolveWaSection(word.slice(10).toLowerCase()) : moduleNames[word];
  // Navigation is never a form answer. Keep unfinished work paused, without committing it.
  const navigating = Boolean(intent || explicitModule || /^(DJELI|WA:AI:ON)(?:\s|$)/.test(word));
  if (navigating) {
    if (draft && opts.native && draft.userId === opts.native.userId) {
      draft.paused = true;
      state.answers[WA_DRAFT_KEY] = JSON.stringify(draft);
    }
    const pendingPnri = readPnri(state.answers[PNRI_KEY]);
    if (pendingPnri) state.answers[PNRI_KEY] = JSON.stringify({ ...pendingPnri, paused: true });
    if (explicitModule) state.step = 'menu';
  }
  const screen = tx.screen ?? null, missed = tx.miss ?? 0;
  tx.screen = null; tx.miss = 0;
  const menu = () => sectionMenu(tx, state.country);
  const emit = (replies: string[], action: BotTurn['action'] = 'none'): BotTurn => {
    state.answers[TX_KEY] = JSON.stringify(tx);
    const banner = !tx.screen && replies.includes(menu()) ? tx.section ?? 'welcome' : null;
    return { state, replies, action, ...(banner ? { banner } : {}) };
  };
  const startDiagnostic = (): BotTurn => {
    tx.section = 'simulator'; tx.mode = 'transaction'; tx.expiresAt = 0;
    const turn = botTurn({ ...state, step: 'menu' }, '1', base, tx.lang);
    turn.state.country = state.country;
    turn.state.answers[TX_KEY] = JSON.stringify(tx);
    return turn;
  };
  if (/^(STOP|ARRET|DESABONNER|START)$/.test(word) || /^(LIER|LINK)\b/.test(word)) {
    const turn = botTurn(state, input, base, tx.lang);
    if (turn.action === 'optout') return { ...turn, state: { ...turn.state, country: state.country, answers: { [TX_KEY]: JSON.stringify({ ...tx, mode: 'transaction', expiresAt: 0, section: null, resume: null, page: 0, trad: null }) } } };
    tx.mode = 'transaction'; tx.section = null;
    turn.state.answers[TX_KEY] = JSON.stringify(tx);
    return turn.action === 'optin' ? { ...turn, replies: [transactionMenu(tx.lang, tx.light)] } : turn;
  }
  // Numbers typed on the resume, « not understood » and offers screens belong to those screens only.
  if (screen === 'resume' && /^[123]$/.test(word)) {
    if (word === '3') return emit([], 'handoff');
    return transactionTurn({ ...state, answers: { ...prev.answers, [TX_KEY]: JSON.stringify(tx) } }, word === '1' ? 'CONTINUER' : 'MENU', base, opts);
  }
  if (screen === 'stuck' && /^[123]$/.test(word)) {
    if (word === '3') return emit([], 'handoff');
    if (word === '1' && state.step !== 'menu') return startDiagnostic();
    state.step = 'menu'; tx.section = null; tx.page = 0; tx.resume = null;
    return emit([menu()]);
  }
  if (screen === 'offers' && /^[123]$/.test(word)) {
    tx.screen = 'offers';
    const turn = emit([], 'offers'); turn.offer = Number(word) as 1 | 2 | 3; return turn;
  }
  // Une saisie du carnet ou des devis mise en pause (MENU, salutation…) se reprend avec CONTINUER, ou s'annule.
  if (opts.pendingWork && RESUME_WORDS.test(word)) { state.step = 'menu'; tx.section = null; return emit([], 'resume-work'); }
  if (opts.pendingWork && /^(ANNULER|CANCEL|CANCELAR|الغاء)$/.test(word) && !(draft && !draft.paused)) return emit([waLabel(['👍 C’est annulé, rien n’a été écrit.', '👍 Cancelled, nothing was saved.', '👍 Anulado, nada foi guardado.', '👍 Anulado, no se guardó nada.', '👍 أُلغي، لم يُحفظ شيء.'], tx.lang), menu()], 'drop-work');
  if (/^(STOP IA|STOP AI|wa:ai:off)$/i.test(word)) { tx.mode = 'transaction'; tx.expiresAt = 0; return emit([WORDS[tx.lang].off, menu()]); }
  const portalReply = () => {
    tx.mode = 'transaction'; tx.expiresAt = 0;
    const links = taxPortalLinks(state.country ?? '');
    return emit([links.length ? links.map(p => `${p.id === 'e-impots' ? 'e-Impôts' : p.id === 'fne' ? 'FNE — DGI' : '🏛️ Impôts'}\n${p.url}`).join('\n\n') + '\n\n' + waLabel(['Connecte-toi directement sur le portail officiel. Ne partage jamais ton mot de passe ou ta clé fiscale ici.', 'Sign in on the official portal. Never send your password or tax API key here.', 'Entra no portal oficial. Nunca envies a senha ou a chave fiscal aqui.', 'Accede al portal oficial. Nunca envíes tu contraseña ni tu clave fiscal aquí.', 'سجل الدخول على البوابة الرسمية. لا ترسل كلمة المرور أو المفتاح الضريبي هنا.'], tx.lang) : waLabel(['e-Impôts et FNE concernent la Côte d’Ivoire. Aucun portail ivoirien n’est appliqué à ton pays.', 'e-Impôts and FNE are for Côte d’Ivoire, not your selected country.', 'e-Impôts e FNE são da Costa do Marfim, não do país escolhido.', 'e-Impôts y FNE son de Costa de Marfil, no del país elegido.', 'e-Impôts وFNE خاصتان بساحل العاج وليستا للبلد المختار.'], tx.lang)]);
  };
  if (/^(E[- ]?IMPOTS|WA:FEATURE:TAX-PORTALS)$/.test(word)) return portalReply();
  const askAi = /^(DJELI(?:\s+IA(?=\s|$)|\s+AI$)?|wa:ai:on)(?:\s+(.+))?$/i.exec(input.trim());
  if (askAi) {
    if (draft && opts.native && draft.userId === opts.native.userId) state.answers[WA_DRAFT_KEY] = JSON.stringify({ ...draft, paused: true });
    tx.mode = 'djeli'; tx.expiresAt = now + TX_AI_TTL_MS; tx.resume = state.step; state.step = 'menu'; return emit([askAi[2]?.trim() ?? WORDS[tx.lang].ai], askAi[2]?.trim() ? 'ai' : 'none');
  }
  if (/^(LANGUE|LANGUAGE|IDIOMA)(\s+.+)?$/.test(word) || /^WA:LANG:/.test(word)) {
    const value = word.startsWith('WA:LANG:') ? word.slice(8) : word.replace(/^\S+\s*/, '');
    const lang = WA_LANGS.find(l => l === value.toLowerCase());
    const trad = lang ? null : resolveTradLang(value, state.country);
    if (lang) { tx.lang = lang; tx.trad = null; }
    // A traditional language is shown under the official one of the country, which keeps prevailing.
    if (trad) { tx.lang = WA_LANGS.find(l => l === officialLang(state.country ?? 'CI')) ?? 'fr'; tx.trad = trad; }
    const current = () => draft && opts.native && draft.userId === opts.native.userId && !draft.paused ? nativePrompt(draft, tx.lang, opts.native.businesses) : menu();
    if (trad) return emit([`🗣️ ${languageName(trad)} ✅`, current()]);
    if (lang) return emit([current()]);
    return emit([['LANGUE FR · LANGUAGE EN · IDIOMA PT · IDIOMA ES · LANGUE AR', ...tradChoiceLines(state.country, tx.lang)].join('\n')]);
  }
  if (/^(PAYS|COUNTRY|PAIS)(\s+.+)?$/.test(word) || /^WA:COUNTRY:/.test(word)) {
    const value = word.startsWith('WA:COUNTRY:') ? word.slice(11) : input.trim().replace(/^\S+\s*/, '');
    const country = parseCountry(value);
    if (country) { state.country = country; state.step = 'menu'; tx.section = null; tx.page = 0; tx.resume = null; tx.mode = 'transaction'; tx.trad = null; state.answers = {}; }
    return emit([country ? menu() : WORDS[tx.lang].country]);
  }
  if (LIGHT_ON.test(word) || LIGHT_OFF.test(word)) { tx.light = LIGHT_ON.test(word); tx.mode = 'transaction'; return emit([lightText(tx.lang, tx.light), ...(opts.pendingWork ? [pendingLine(tx.lang)] : state.step === 'menu' && !(draft && !draft.paused) ? [menu()] : [])]); }
  if (PRIVACY.test(word)) { tx.open = !tx.open; tx.mode = 'transaction'; return emit([privacyText(tx.lang, tx.open), ...(opts.pendingWork ? [pendingLine(tx.lang)] : [])]); }
  if (/^(PROMO|PROMOS|PROMOTION|PROMOTIONS)$/.test(word)) { tx.mode = 'transaction'; return emit([], 'promo'); }
  if (/^(WAVE|SUIVI PAIEMENT|VERIFIER PAIEMENT|VERIFIER)$/.test(word)) { tx.mode = 'transaction'; return emit([], 'paystatus'); }
  const greeting = GREETING.test(word);
  if ((greeting || /^(MENU|ACCUEIL|AIDE|HELP|AJUDA|AYUDA|0|WA:MENU)$/.test(word)) && !(word === '0' && draft && !draft.paused)) {
    // What waits is named before the menu resets the step: a paused entry, the PNRI journey or the simulator.
    const pendingFeature = opts.pendingWork ? opts.pendingWork
      : draft && opts.native && draft.userId === opts.native.userId ? draft.feature
      : readPnri(state.answers[PNRI_KEY]) && state.country === 'CI' ? 'transition'
      : state.step !== 'menu' || (tx.resume && tx.resume !== 'menu') ? 'diagnostic' : null;
    if (draft && opts.native && draft.userId === opts.native.userId) state.answers[WA_DRAFT_KEY] = JSON.stringify({ ...draft, paused: true });
    { const pn = readPnri(state.answers[PNRI_KEY]); if (pn) state.answers[PNRI_KEY] = JSON.stringify({ ...pn, paused: true }); }
    if (state.step !== 'menu') tx.resume = state.step;
    state.step = 'menu'; tx.section = null; tx.page = 0; tx.mode = 'transaction'; tx.expiresAt = 0;
    if (greeting && pendingFeature) {
      tx.screen = 'resume';
      // Shared phone: the first name and the type of request stay hidden unless the person turned private mode off.
      return emit([resumeScreen(tx.lang, { firstName: tx.open ? opts.firstName ?? null : null, label: tx.open ? draftLabel(pendingFeature, tx.lang) : null })]);
    }
    const before = expired ? [expiredDraft(tx.lang, draftLabel(expired, tx.lang))] : /^(AIDE|HELP|AJUDA|AYUDA)$/.test(word) ? [helpLine(tx.lang)] : [];
    return emit([...before, menu(), ...(pendingFeature ? [pendingLine(tx.lang)] : [])]);
  }
  if (expired && RESUME_WORDS.test(word)) { state.step = 'menu'; tx.section = null; return emit([expiredDraft(tx.lang, draftLabel(expired, tx.lang)), menu()]); }
  const search = /^(?:RECHERCHE|SEARCH|PESQUISA|BUSCAR|بحث)(?:\s+(.+))?$/.exec(word);
  if (/^(FONCTIONS|FEATURES|FUNCOES|FUNCIONES|وظائف)$/.test(word) || search) {
    if (draft && opts.native && draft.userId === opts.native.userId) state.answers[WA_DRAFT_KEY] = JSON.stringify({ ...draft, paused: true });
    const pn = readPnri(state.answers[PNRI_KEY]);
    if (pn) state.answers[PNRI_KEY] = JSON.stringify({ ...pn, paused: true });
    if (state.step !== 'menu') tx.resume = state.step;
    state.step = 'menu'; tx.section = null; tx.page = 0; tx.mode = 'transaction'; tx.expiresAt = 0;
    if (search) {
      const matches = searchWaFeatures(search[1] ?? '', state.country);
      const none = waLabel(['Aucun résultat. Essaie un autre mot.', 'No result. Try another word.', 'Sem resultado. Tenta outra palavra.', 'Sin resultados. Prueba otra palabra.', 'لا توجد نتائج. جرب كلمة أخرى.'], tx.lang);
      const open = waLabel(['OUVRIR', 'OPEN', 'ABRIR', 'ABRIR', 'افتح'], tx.lang);
      return emit([...(matches.length ? matches.slice(0, WA_MENU_PAGE_SIZE).map(f => `${waLabel(f.labels, tx.lang)} — ${accessLabel(f, tx.lang)}\n${open} ${f.id}`) : [none]), ...(matches.length > WA_MENU_PAGE_SIZE ? [waLabel(['Précise ta recherche pour voir les autres résultats.', 'Narrow your search to see other results.', 'Especifica a pesquisa para ver outros resultados.', 'Precisa tu búsqueda para ver otros resultados.', 'حدد بحثك لعرض نتائج أخرى.'], tx.lang)] : []), discoveryText(tx.lang)]);
    }
    return emit([transactionMenu(tx.lang), ...WA_SECTIONS.filter(s => s !== 'djeli').map((s, i) => `${i + 1} · ${waLabel(WA_SECTION_LABELS[s], tx.lang)} · ${sectionFeatures(s, state.country).length}`)]);
  }
  if (/^(SOS|ASSISTANCE|CONSEILLER|SUPPORT|WA:HELP)$/.test(word)) { tx.mode = 'transaction'; return emit([], 'handoff'); }
  if (/^(ANNULER|CANCEL|CANCELAR)$/.test(word)) { delete state.answers[WA_DRAFT_KEY]; delete state.answers[PNRI_KEY]; state.step = 'menu'; tx.mode = 'transaction'; tx.section = null; tx.page = 0; tx.resume = null; return emit([waNativeMessage('cancelled', tx.lang), menu()]); }
  if (draft && opts.native && draft.userId === opts.native.userId && /^(CONTINUER|REPRENDRE|RESUME|CONTINUE|CONTINUAR|WA:CONTINUE)$/.test(word)) {
    state.answers[WA_DRAFT_KEY] = JSON.stringify({ ...draft, paused: false }); tx.mode = 'transaction'; tx.expiresAt = 0;
    return emit([`▶️ ${draftLabel(draft.feature, tx.lang)}\n${nativePrompt(draft, tx.lang, opts.native.businesses)}`]);
  }
  const pnriEmit = (t: PnriTurn): BotTurn => {
    t = { ...t, replies: t.replies.map(text => localizeCallbackText(text, tx.lang)) };
    if (t.data) state.answers[PNRI_KEY] = JSON.stringify(t.data); else delete state.answers[PNRI_KEY];
    if (t.exit === 'create') {
      delete state.answers[PNRI_KEY];
      const next = transactionTurn({ ...state, answers: { ...state.answers, [TX_KEY]: JSON.stringify(tx) } }, 'wa:feature:create', base, opts);
      return { ...next, replies: [...t.replies, ...next.replies] };
    }
    tx.mode = 'transaction'; tx.expiresAt = 0;
    if (t.census) { state.answers[SELF_CENSUS_KEY] = JSON.stringify(t.census); return emit(t.replies, 'census'); }
    return emit(t.replies);
  };
  const pnri = state.country === 'CI' ? readPnri(state.answers[PNRI_KEY]) : null;
  if (pnri?.paused && /^(CONTINUER|REPRENDRE|RESUME|CONTINUE|CONTINUAR|WA:CONTINUE)$/.test(word)) return pnriEmit(resumePnri(pnri));
  if (pnri && !pnri.paused && !(draft && !draft.paused) && !/^(DJELI|WA:AI:ON)\b/.test(word)) return pnriEmit(pnriTurn(pnri, input));
  if (state.country === 'CI' && /^(PNRI|INFORMEL|TRANSITION|ETAPES|SUIVI)$/.test(word)) return pnriEmit(resumePnri(pnri));
  // A ready signature or tax transmission waits for the personal secret code; the server verifies it and masks the message.
  if (draft && opts.native && draft.userId === opts.native.userId && !draft.paused && draft.phase === 'ready' && needsWaPin(draft.feature, draft.values) && /^\d{6}$/.test(input.trim())) {
    tx.mode = 'transaction'; tx.expiresAt = 0;
    const turn = emit([], 'pin'); turn.pin = input.trim(); return turn;
  }
  if (draft && opts.native && draft.userId === opts.native.userId && !draft.paused && (!word.startsWith('WA:') || word === 'WA:BACK' || /^WA:ANSWER:[0-9]+$/.test(word)) && !intent) {
    tx.mode = 'transaction'; tx.expiresAt = 0;
    const nativeInput = word === 'WA:BACK' ? 'RETOUR' : /^WA:ANSWER:([0-9]+)$/.exec(word)?.[1] ?? input;
    const result = nativeAnswer(draft, nativeInput, tx.lang, opts.native);
    state.answers[WA_DRAFT_KEY] = JSON.stringify(result.draft);
    const secure = WA_FEATURES.find(f => f.id === 'security');
    // Payment opens the provider's checkout here: the operator's PIN authorizes it, the amount stays server-owned.
    if (result.draft.phase === 'ready' && result.draft.feature === 'payments') return emit([result.reply], 'pay');
    if (result.draft.phase === 'ready' && needsWaPin(result.draft.feature, result.draft.values)) return emit([result.reply, PIN_PROMPT[tx.lang] ?? PIN_PROMPT['fr'] ?? '']);
    const url = result.draft.phase === 'ready' && secure ? waFeatureUrl(secure, base, state.country, tx.lang) : null;
    return emit([result.reply, ...(url ? [url] : [])]);
  }
  if (/^(RETOUR|BACK|VOLTAR|VOLVER|WA:BACK)$/.test(word)) {
    tx.mode = 'transaction';
    if (state.step === 'menu' && tx.section && tx.page > 0) { tx.page--; return emit([menu()]); }
    const previous: Partial<Record<BotState['step'], BotState['step']>> = { q_country: 'q_intent', q_activity: 'q_country', q_team: 'q_activity', q_budget: 'q_team', q_goal: 'q_budget' };
    const step = previous[state.step];
    if (step) {
      state.step = step;
      const fields = ['intent', 'country', 'activity', 'team', 'budget', 'goal'];
      const stages = ['q_intent', 'q_country', 'q_activity', 'q_team', 'q_budget', 'q_goal'];
      for (const field of fields.slice(stages.indexOf(step))) delete state.answers[field];
      return emit([simulatorPrompt(step, tx.lang) ?? menu()]);
    }
    state.step = 'menu'; tx.section = null;
    return emit([menu()]);
  }
  if (state.step === 'menu' && tx.section && (!draft || draft.paused) && /^(SUITE|NEXT|SEGUINTE|SIGUIENTE|WA:NEXT|10)$/.test(word)) {
    const pages = Math.ceil(sectionFeatures(tx.section, state.country).length / WA_MENU_PAGE_SIZE);
    tx.page = Math.min(tx.page + 1, Math.max(0, pages - 1)); return emit([menu()]);
  }
  if (/^(CONTINUER|REPRENDRE|RESUME|CONTINUE|CONTINUAR|WA:CONTINUE)$/.test(word)) {
    tx.mode = 'transaction';
    if (tx.resume && tx.resume !== 'menu') { state.step = tx.resume; return emit([simulatorPrompt(tx.resume, tx.lang) ?? menu()]); }
    return emit([menu()]);
  }
  const featureId = intent?.feature;
  const feature = featureId ? availableWaFeatures(state.country).find(f => f.id === featureId) : state.step === 'menu' && tx.section && Number(word) <= WA_MENU_PAGE_SIZE ? sectionFeatures(tx.section, state.country)[tx.page * WA_MENU_PAGE_SIZE + Number(word) - 1] : undefined;
  if (feature && !(['osc', 'entreprenant', 'transition'].includes(feature.id) && state.country !== 'CI')) {
    tx.mode = 'transaction';
    if (feature.id === 'tax-portals') return portalReply();
    if (feature.id === 'transition') return pnriEmit(resumePnri(readPnri(state.answers[PNRI_KEY])));
    if (feature.id === 'diagnostic') return startDiagnostic();
    // The cash book is kept entirely in the conversation; the server checks the account and asks for the secret code.
    if (feature.id === 'carnet') {
      tx.expiresAt = 0; state.step = 'menu';
      const turn = emit([], 'carnet');
      const op = intent?.values['op'];
      if (op === 'SALE' || op === 'EXPENSE' || op === 'BILAN' || op === 'VIEW') turn.carnetStart = { op, ...(typeof intent?.values['amount'] === 'number' ? { amount: intent.values['amount'] } : {}), ...(typeof intent?.values['label'] === 'string' ? { label: intent.values['label'] } : {}) };
      return turn;
    }
    // Prices are answered in the conversation, in the country's currency (server side).
    if (feature.id === 'offers') { tx.screen = 'offers'; state.step = 'menu'; return emit([offersScreen(tx.lang)]); }
    // Quotes and invoices too: created, listed and followed in the conversation, confirmed by the code or in the account.
    if (feature.id === 'invoices') { tx.expiresAt = 0; state.step = 'menu'; return emit([], 'sales'); }
    if (NATIVE_FEATURES.some(id => id === feature.id)) {
      tx.expiresAt = 0;
      if (!opts.native) {
        const security = WA_FEATURES.find(f => f.id === 'security');
        const accountUrl = security ? waFeatureUrl(security, base, state.country, tx.lang) : null;
        return emit([waNativeMessage('link', tx.lang), ...(accountUrl ? [accountUrl] : [])]);
      }
      if (draft && draft.userId === opts.native.userId) {
        if (draft.feature === feature.id) return emit([waLabel([`⏸️ Tu avais déjà commencé « ${draftLabel(draft.feature, 'fr')} ». Envoie CONTINUER pour la reprendre, ou ANNULER pour repartir de zéro.`, `⏸️ You already started « ${draftLabel(draft.feature, 'en')} ». Send CONTINUE to resume it, or CANCEL to start over.`, `⏸️ Já começaste « ${draftLabel(draft.feature, 'pt')} ». Envia CONTINUAR para retomar, ou CANCELAR para recomeçar.`, `⏸️ Ya empezaste « ${draftLabel(draft.feature, 'es')} ». Envía CONTINUAR para retomarla, o CANCELAR para empezar de nuevo.`, `⏸️ لقد بدأت « ${draftLabel(draft.feature, 'ar')} ». أرسل CONTINUER للمتابعة أو ANNULER للبدء من جديد.`], tx.lang)]);
        // One unsent entry at a time: name the paused one so CONTINUER is never mistaken for the new choice.
        const started = draftLabel(draft.feature, tx.lang);
        const wanted = waLabel(feature.labels, tx.lang);
        return emit([waLabel([`⏸️ Tu avais commencé « ${started} ». Envoie CONTINUER pour la reprendre, ou ANNULER pour l’effacer puis choisis à nouveau « ${wanted} ».`, `⏸️ You started « ${started} ». Send CONTINUE to resume it, or CANCEL to erase it and then choose « ${wanted} » again.`, `⏸️ Começaste « ${started} ». Envia CONTINUAR para retomar, ou CANCELAR para apagar e depois escolhe de novo « ${wanted} ».`, `⏸️ Empezaste « ${started} ». Envía CONTINUAR para retomarla, o CANCELAR para borrarla y luego elige otra vez « ${wanted} ».`, `⏸️ بدأت « ${started} ». أرسل CONTINUER للمتابعة، أو ANNULER لحذفها ثم اختر « ${wanted} » من جديد.`], tx.lang)]);
      }
      if (!state.country) return emit([WORDS[tx.lang].country]);
      const next = startNative(feature.id, state.country, opts.native, now);
      if (!next) return emit([waNativeMessage('none', tx.lang)]);
      next.values = { ...next.values, ...intent?.values };
      state.step = 'menu'; state.answers[WA_DRAFT_KEY] = JSON.stringify(next);
      return emit([nativePrompt(next, tx.lang, opts.native.businesses)]);
    }
    const url = waFeatureUrl(feature, base, state.country, tx.lang);
    const why = webWhy(feature.id, tx.lang);
    return emit([url ? [waLabel(feature.labels, tx.lang), why, feature.public ? publicPage(tx.lang) : WORDS[tx.lang].web, url, backHere(tx.lang)].filter(Boolean).join('\n') : WORDS[tx.lang].country]);
  }
  if (state.step !== 'menu') {
    if (word.startsWith('WA:') && !/^WA:ANSWER:[1-9]$/.test(word)) return emit([menu()]);
    const answer = /^WA:ANSWER:([1-9])$/.exec(word)?.[1] ?? input;
    const turn = botTurn(state, answer, base, tx.lang);
    turn.state.country = turn.state.country ?? state.country;
    if (turn.state.step === 'menu') {
      tx.resume = null; tx.section = null;
      turn.replies.push(transactionMenu(tx.lang, tx.light));
    } else if (turn.state.step === state.step && turn.action === 'none') {
      // Twice the same question without an answer: offer a way out instead of repeating it (cahier, page 17).
      if (missed >= 1) { tx.screen = 'stuck'; turn.replies = [stuckScreen(tx.lang)]; } else tx.miss = 1;
    }
    turn.state.answers[TX_KEY] = JSON.stringify(tx); return turn;
  }
  if (/^(SIMULATEUR|SIMULER|SIMULATE|SIMULAR|SIMULADOR)$/.test(word) || (!tx.section && word === '1')) return startDiagnostic();
  const section = explicitModule ?? (!tx.section ? WA_SECTIONS[Number(word) - 1] : undefined);
  if (section === 'djeli') {
    tx.section = null; tx.mode = 'djeli'; tx.expiresAt = now + TX_AI_TTL_MS; tx.resume = state.step;
    return emit([WORDS[tx.lang].ai]);
  }
  if (section) { tx.section = section; tx.page = 0; tx.mode = 'transaction'; tx.expiresAt = 0; return emit([menu()]); }
  if (word.startsWith('WA:')) return emit([menu()]);
  if (tx.mode === 'djeli') return emit([input], 'ai');
  if (missed >= 1) { tx.screen = 'stuck'; return emit([stuckScreen(tx.lang)]); }
  tx.miss = 1;
  return emit([menu()]);
}