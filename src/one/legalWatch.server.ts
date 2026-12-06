// Server-only automatic legal & tax watch. Runs from the scheduled job (and the back-office « run now » button) with
// the admin client. Each run is bounded (scopes, items, recipients, time), single-flight (lease row), idempotent
// (unique url_hash, per-item status, deduplicated notifications) and stops on AI/credit failures (persisted pause).
import type { SupabaseClient } from '@supabase/supabase-js';
import { LEGAL_FORMS } from './simulator';
import { COUNTRIES } from './countries';
import { WATCH_NOTICE, WATCH_RULES_VERSION, concerns, hostName, isOfficialUrl, nextScope, normalizeUrl, parseDecision, parseTriage, scopeLang, scopeName, searchQueries, sendDecision, watchScopes, type WatchScope } from './legalWatch';
import { languageName } from './simulator';
import { sha256Hex as sha256 } from './hash';

type Db = SupabaseClient<any>;
type Row = any;
export const WATCH_MODEL = 'openai/gpt-6-astra';
const GATEWAY = 'https://connector-gateway.lovable.dev/firecrawl/v2';
const LIMITS = { scopes: 1, classify: 3, dispatch: 2, perSearch: 10, attempts: 3, recipients: 3000, budgetMs: 25_000, leaseMs: 120_000, pageChars: 12_000 };
const FORM_CODES = LEGAL_FORMS.map(f => f.code);

class Pause extends Error { constructor(public reason: string) { super(reason); } }

async function firecrawl(path: string, body: unknown): Promise<Row> {
  if (!(await import('./aiAvailability.server')).aiAllowed('legal_watch')) throw new Pause('Aide IA désactivée : collecte automatique différée');
  const lovable = process.env['LOVABLE_API_KEY']; const key = process.env['FIRECRAWL_API_KEY'];
  if (!lovable || !key) throw new Pause('Connexion de collecte absente');
  const res = await fetch(`${GATEWAY}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${lovable}`, 'X-Connection-Api-Key': key }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
  if (res.status === 402 || res.status === 403) throw new Pause(`Collecte arrêtée (crédits ou accès, ${res.status})`);
  if (res.status === 429) throw new Pause('Collecte ralentie (trop de demandes)');
  if (!res.ok) throw new Error(`firecrawl ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Runs Sankofa One IA once; GatewayError 402/403/429 pause the watch. */
async function ai(instructions: string, input: string, maxTokens: number): Promise<string> {
  if (!(await import('./aiAvailability.server')).aiAllowed('legal_watch')) throw new Pause('Aide IA désactivée : analyse différée');
  const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
  try {
    const res = await generateResponse({ model: WATCH_MODEL, instructions, input: [{ role: 'user' as const, content: input }], max_output_tokens: maxTokens }, { signal: AbortSignal.timeout(30_000), maxRetries: 1 });
    return res.output.flatMap(o => o.type === 'message' ? o.content : []).map(c => c.type === 'output_text' ? c.text : '').join('').trim();
  } catch (e) {
    const status = e instanceof GatewayError ? e.httpStatus : null;
    if (status === 402 || status === 403) throw new Pause(`IA arrêtée (crédits ou accès, ${status})`);
    if (status === 429) throw new Pause('IA ralentie (trop de demandes)');
    throw Object.assign(new Error(`AI_${status ?? 'ERR'}`), { code: `AI_${status ?? 'ERR'}` });
  }
}

const TRIAGE = (scope: WatchScope) => `Tu es Sankofa One IA, veille juridique et fiscale pour les entreprises (${scopeName(scope)}). Voici des résultats trouvés sur des sites officiels.
Garde seulement ceux qui annoncent probablement une information NOUVELLE qui change quelque chose pour les entreprises (impôt, taxe, taux, échéance, prorogation, formalité, loi, décret, arrêté, acte uniforme OHADA, douane, droit du travail).
Écarte : actualité institutionnelle, nomination, visite, séminaire, concours, formation de fonctionnaires, statistiques, pages d'accueil génériques.
Réponds avec UN objet JSON : {"keep":[indices]}`;

/** Collects new official publications for one scope (search restricted to official sites, past week), then the AI triages them. */
async function collect(db: Db, scope: WatchScope): Promise<number> {
  let lastError: string | null = null;
  const fresh: Row[] = [];
  for (const query of searchQueries(scope)) {
    try {
      const r = await firecrawl('/search', { query, limit: LIMITS.perSearch, tbs: 'qdr:w' });
      for (const w of (r?.data?.web ?? []) as Row[]) {
        const url = String(w.url ?? '');
        if (!isOfficialUrl(scope, url)) continue;
        const hash = await sha256(normalizeUrl(url));
        if (fresh.some(f => f.url_hash === hash)) continue;
        fresh.push({ country: scope, url: url.slice(0, 1000), url_hash: hash, host: hostName(url), found_title: String(w.title ?? '').slice(0, 300), found_snippet: String(w.description ?? '').slice(0, 600) });
      }
    } catch (e) { if (e instanceof Pause) throw e; lastError = (e as Error).message.slice(0, 300); }
  }
  let found = 0;
  if (fresh.length) {
    const { data: known, error: knownErr } = await db.from('legal_watch_items').select('url_hash').in('url_hash', fresh.map(f => f.url_hash));
    if (knownErr) throw new Error(`watch known ${knownErr.code}`);
    const seen = new Set(((known ?? []) as Row[]).map(k => k.url_hash));
    const todo = fresh.filter(f => !seen.has(f.url_hash));
    if (todo.length) {
      let keep: number[] = todo.map((_, i) => i);
      try { keep = parseTriage(await ai(TRIAGE(scope), todo.map((t, i) => `${i}. ${t.found_title} — ${t.found_snippet} (${t.host})`).join('\n'), 400), todo.length); }
      catch (e) { if (e instanceof Pause) throw e; lastError = (e as Error).message; }
      // Same columns on every row: PostgREST fills a column missing from one row with NULL.
      const rows = todo.map((t, i) => keep.includes(i) ? { ...t, status: 'COLLECTED', decision_reason: null, ai_model: null, rules_version: null } : { ...t, status: 'IGNORED', decision_reason: 'Tri de l’IA : sans effet direct pour les entreprises', ai_model: WATCH_MODEL, rules_version: WATCH_RULES_VERSION });
      const { data, error } = await db.from('legal_watch_items').upsert(rows, { onConflict: 'url_hash', ignoreDuplicates: true }).select('id, status');
      if (error) throw new Error(`watch insert ${error.code}`);
      found = ((data ?? []) as Row[]).filter(r => r.status === 'COLLECTED').length;
    }
  }
  await db.from('legal_watch_countries').upsert({ country: scope, last_collected_at: new Date().toISOString(), last_found: found, last_error: lastError, updated_at: new Date().toISOString() });
  return found;
}

const PROMPT = (scope: WatchScope, lang: string) => `Tu es Sankofa One IA, chargée de la veille juridique et fiscale pour des entrepreneurs (${scopeName(scope)}).
On te donne une page d'un site officiel. Décide seule, en t'appuyant UNIQUEMENT sur le texte fourni, si elle annonce une information juridique, fiscale, sociale ou douanière NOUVELLE qui change quelque chose pour les entreprises (nouvelle taxe, taux, échéance, prorogation, formalité, loi, décret, arrêté, acte uniforme OHADA…).
Ce qui n'est PAS pertinent : actualité institutionnelle, nomination, visite, séminaire, statistique de recettes, page d'accueil, offre d'emploi, appel d'offres.
Règles : n'invente aucun chiffre, date ou obligation absent du texte ; jamais de verdict (« conforme », « certifié », « garanti ») ; ton simple et tutoiement ; si le texte est insuffisant, relevant=false.
Réponds avec UN objet JSON, sans autre texte :
{"relevant":bool,"confidence":0..1,"category":"fiscal|juridique|social|douane|autre","title":"titre neutre ≤ 120 caractères en français","summaryFr":"résumé en français, 2 à 4 phrases","summaryLocal":"${lang === 'fr' ? '' : `même résumé en ${languageName(lang)}`}","actionFr":"ce que l'entrepreneur doit vérifier, 1 phrase","actionLocal":"${lang === 'fr' ? '' : `même phrase en ${languageName(lang)}`}","legalForms":[codes concernés parmi ${FORM_CODES.join(', ')}, vide si toutes],"publishedOn":"AAAA-MM-JJ ou null","reason":"pourquoi, 1 phrase"}`;

async function classify(db: Db, item: Row): Promise<string> {
  await db.from('legal_watch_items').update({ status: 'PROCESSING', attempts: item.attempts + 1, updated_at: new Date().toISOString() }).eq('id', item.id).eq('status', 'COLLECTED');
  const scope = item.country as WatchScope; const lang = scopeLang(scope);
  let page = '';
  try {
    const r = await firecrawl('/scrape', { url: item.url, formats: ['markdown'], onlyMainContent: true });
    page = String(r?.data?.markdown ?? '').slice(0, LIMITS.pageChars);
  } catch (e) { if (e instanceof Pause) { await db.from('legal_watch_items').update({ status: 'COLLECTED' }).eq('id', item.id); throw e; } }
  if (page.length < 200) page = `${item.found_title}\n${item.found_snippet}\n${page}`;
  let text = '';
  try { text = await ai(PROMPT(scope, lang), `URL : ${item.url}\nTitre trouvé : ${item.found_title}\n\n${page}`, 1200); }
  catch (e) {
    const back = item.attempts + 1 >= LIMITS.attempts ? 'FAILED' : 'COLLECTED';
    await db.from('legal_watch_items').update({ status: e instanceof Pause ? 'COLLECTED' : back, error_code: e instanceof Pause ? 'PAUSED' : (e as { code?: string }).code ?? 'AI_ERR', updated_at: new Date().toISOString() }).eq('id', item.id);
    if (e instanceof Pause) throw e;
    return back;
  }
  const d = parseDecision(text, FORM_CODES);
  const verdict = sendDecision(scope, item.url, d);
  const status = verdict.send ? 'TO_SEND' : 'IGNORED';
  await db.from('legal_watch_items').update({
    status, title: d.title || item.found_title, summary: { fr: d.summaryFr, ...(lang !== 'fr' && d.summaryLocal ? { [lang]: d.summaryLocal } : {}) },
    action: { fr: d.actionFr, ...(lang !== 'fr' && d.actionLocal ? { [lang]: d.actionLocal } : {}) }, category: d.category, legal_forms: d.legalForms,
    published_on: d.publishedOn, confidence: d.confidence, decision_reason: verdict.reason, ai_model: WATCH_MODEL, rules_version: WATCH_RULES_VERSION, error_code: null, updated_at: new Date().toISOString(),
  }).eq('id', item.id).then(r => { if (r.error) throw new Error(`watch item save ${r.error.code}`); });
  return status;
}

/** Sends one approved item to the owners of the companies it concerns (in-app + WhatsApp for subscribers). */
async function dispatch(db: Db, item: Row): Promise<number> {
  const { notifyUsers } = await import('./notify.server');
  const countries = item.country === 'OHADA' ? COUNTRIES.filter(c => c.ohada).map(c => c.code) : [item.country];
  // Every company concerned, page by page (keyset on id): no recipient is left out whatever the number of companies.
  const biz: Row[] = [];
  for (let last = '';;) {
    let q = db.from('businesses').select('id, country, legal_form').in('country', countries).order('id').limit(LIMITS.recipients);
    if (last) q = q.gt('id', last);
    const { data, error } = await q;
    if (error) throw new Error(`watch businesses ${error.code}`);
    const page = (data ?? []) as Row[];
    biz.push(...page);
    if (page.length < LIMITS.recipients) break;
    last = String(page[page.length - 1].id);
  }
  const targets = biz.filter(b => concerns({ country: item.country, legalForms: item.legal_forms ?? [] }, { country: b.country, legalForm: b.legal_form }));
  let sent = 0;
  for (let i = 0; i < targets.length; i += 200) {
    const ids = targets.slice(i, i + 200).map(b => b.id);
    const { data: mem, error: memErr } = await db.from('memberships').select('user_id, business_id').in('business_id', ids).eq('role', 'OWNER');
    // Unreadable owners: keep the item TO_SEND for the next run instead of marking it sent to nobody.
    if (memErr) throw new Error(`watch owners ${memErr.code}`);
    const byBiz = new Map<string, string[]>();
    for (const m of (mem ?? []) as Row[]) byBiz.set(m.business_id, [...(byBiz.get(m.business_id) ?? []), String(m.user_id)]);
    for (const [bid, users] of byBiz) {
      const body = `${item.summary?.fr ?? ''}${item.action?.fr ? `\nÀ vérifier : ${item.action.fr}` : ''}\nTexte officiel : ${item.url}\n${WATCH_NOTICE}`;
      const done = await notifyUsers(db, users, { businessId: bid, title: `Veille : ${item.title}`, body, dedupeKey: `watch:${item.id}`, alert: { type: 'legal_watch', params: [item.title], key: `watch:${item.id}` } });
      sent += done.length;
    }
  }
  const { error: sentErr } = await db.from('legal_watch_items').update({ status: 'SENT', sent_at: new Date().toISOString(), recipients: sent, updated_at: new Date().toISOString() }).eq('id', item.id).eq('status', 'TO_SEND');
  // Already-notified owners are protected by the dedupe key if the next run sends this item again.
  if (sentErr) throw new Error(`watch item sent ${sentErr.code}`);
  return sent;
}

/** A paused watch (AI credits/access) retries by itself after this delay. */
export const WATCH_RETRY_MS = 6 * 3600_000;

export type WatchRun = { ok: boolean; skipped?: string; collected: number; scopes: string[]; classified: Record<string, number>; dispatched: number; recipients: number; paused?: string | null };

/** One bounded watch run. `resume` lifts a previous pause (back-office button only). */
export async function runLegalWatch(db: Db, opts: { resume?: boolean } = {}): Promise<WatchRun> {
  const started = Date.now(); const nowIso = () => new Date().toISOString();
  const out: WatchRun = { ok: true, collected: 0, scopes: [], classified: {}, dispatched: 0, recipients: 0 };
  await db.from('legal_watch_state').upsert({ id: 'main' }, { onConflict: 'id', ignoreDuplicates: true });
  const { data: state, error: stateErr } = await db.from('legal_watch_state').select('*').eq('id', 'main').single();
  // An unreadable pause must not be taken as « not paused ».
  if (stateErr) return { ...out, ok: false, skipped: 'STATE_UNREADABLE' };
  // Automatic retry: a pause older than WATCH_RETRY_MS is lifted by the scheduled run itself.
  const retry = !!state?.paused_at && Date.now() - new Date(state.paused_at).getTime() >= WATCH_RETRY_MS;
  if (state?.paused_reason && !opts.resume && !retry) return { ...out, ok: false, skipped: 'PAUSED', paused: state.paused_reason };
  // Single flight: take the lease only if it is free or expired.
  const { data: lease, error: leaseErr } = await db.from('legal_watch_state').update({ lease_until: new Date(started + LIMITS.leaseMs).toISOString(), paused_reason: null, paused_at: null, updated_at: nowIso() })
    .eq('id', 'main').or(`lease_until.is.null,lease_until.lt.${nowIso()}`).select('id');
  if (leaseErr) throw new Error(`legal watch lease failed: ${leaseErr.code}`);
  if (!lease?.length) return { ...out, ok: false, skipped: 'RUNNING' };
  const left = () => LIMITS.budgetMs - (Date.now() - started);
  try {
    // 1. Send what the AI already accepted (oldest first), then 2. classify, then 3. collect new scopes.
    const { data: toSend, error: toSendErr } = await db.from('legal_watch_items').select('*').eq('status', 'TO_SEND').order('created_at').limit(LIMITS.dispatch);
    if (toSendErr) throw new Error(`watch to send ${toSendErr.code}`);
    for (const it of (toSend ?? []) as Row[]) { if (left() < 5000) break; out.recipients += await dispatch(db, it); out.dispatched++; }
    // Items stuck in PROCESSING by an interrupted run go back to the queue.
    await db.from('legal_watch_items').update({ status: 'COLLECTED' }).eq('status', 'PROCESSING').lt('updated_at', new Date(Date.now() - 10 * 60_000).toISOString());
    const { data: queue, error: queueErr } = await db.from('legal_watch_items').select('*').eq('status', 'COLLECTED').lt('attempts', LIMITS.attempts).order('created_at').limit(LIMITS.classify);
    for (const it of (queue ?? []) as Row[]) { if (left() < 32_000) break; const s = await classify(db, it); out.classified[s] = (out.classified[s] ?? 0) + 1; }
    if (queueErr) throw new Error(`watch queue ${queueErr.code}`);
    const { data: seen, error: seenErr } = await db.from('legal_watch_countries').select('country, last_collected_at');
    if (seenErr) throw new Error(`watch countries ${seenErr.code}`);
    const last: Record<string, string> = Object.fromEntries(((seen ?? []) as Row[]).map(r => [r.country, r.last_collected_at ?? '']));
    for (let i = 0; i < LIMITS.scopes && left() > 12_000; i++) {
      const scope = nextScope(last); last[scope] = nowIso(); out.scopes.push(scope);
      out.collected += await collect(db, scope);
    }
  } catch (e) {
    if (e instanceof Pause) {
      out.ok = false; out.paused = e.reason;
      await db.from('legal_watch_state').update({ paused_reason: e.reason, paused_at: nowIso() }).eq('id', 'main');
    } else { out.ok = false; console.error('legal watch', (e as Error).message); }
  } finally {
    await db.from('legal_watch_state').update({ lease_until: null, last_run_at: nowIso(), last_result: out, updated_at: nowIso() }).eq('id', 'main');
  }
  return out;
}

export const WATCH_SCOPES_COUNT = watchScopes().length;
