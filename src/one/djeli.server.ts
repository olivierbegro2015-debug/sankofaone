// CDC-SKO-2026-02 · IA-1 — Orchestrateur serveur d'un tour de Djeli :
// routeur déterministe → refus fixes sans appel payant → outils en lecture (RLS de l'utilisateur) → modèle → contrôles → trace.
import type { SupabaseClient } from '@supabase/supabase-js';
import { ROUTER_VERSION, REFUSAL_TEXT, routeConversation, type Route } from './aiRouter';
import { ANSWER_RULES_VERSION, finalizeAnswer, untrusted, type FinalAnswer } from './aiAnswer';
import { AI_SOURCES_VERSION, type LegalSource } from './aiSources';
import { toolContext, type ToolName } from './djeliTools';
import { dossierReference } from './v5/track';

type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows
type Row = any;
export const DJELI_PROMPT_VERSION = 'DJELI-PROMPT-2026-11-13';
export const DJELI_MODEL = 'openai/gpt-6-astra';
export const RULES_VERSION = `${ROUTER_VERSION}|${ANSWER_RULES_VERSION}|SOURCES-${AI_SOURCES_VERSION}`;
const STATUS_FR: Record<string, string> = { DRAFT: 'brouillon', IN_REVIEW: 'en revue par l’équipe', APPROVED: 'validé en interne, dépôt à faire', DEPOSIT_REPORTED: 'déposé, en attente de l’autorité', OFFICIAL_PROOF_RECORDED: 'preuve officielle vérifiée enregistrée', INCOMPLETE: 'incomplet' };

/** get_dossier_summary + list_missing_documents : lecture avec le client RLS de l'utilisateur (null = pas membre). */
export async function dossierTool(userDb: Db, businessId: string) {
  const { data: biz, error: bizErr } = await userDb.from('businesses').select('id, name, country, legal_form').eq('id', businessId).maybeSingle();
  if (bizErr) throw new Error('Lecture du dossier impossible. Réessaie.');
  if (!biz) return null;
  const [{ data: recs, error: recsErr }, { data: docs, error: docsErr }] = await Promise.all([
    userDb.from('records').select('id, kind, title, status, updated_at, data').eq('business_id', businessId).eq('kind', 'formalizations').order('updated_at', { ascending: false }).limit(3),
    userDb.from('documents').select('id, category').eq('business_id', businessId).limit(500),
  ]);
  // Une lecture ratée ne doit jamais faire croire que des pièces manquent.
  if (recsErr || docsErr) throw new Error('Lecture du dossier impossible. Réessaie.');
  const { dossierChecks } = await import('./compliance');
  const business = { id: biz.id, name: biz.name, country: biz.country, legalForm: biz.legal_form } as Row;
  const documents = ((docs ?? []) as Row[]).map(d => ({ id: d.id, category: d.category })) as Row[];
  const dossiers = ((recs ?? []) as Row[]).map(r => {
    const checks = dossierChecks(business, { ...r, data: r.data ?? {} } as Row, documents);
    // Projection minimale : référence, statut et intitulés des contrôles ; aucun nom, numéro de pièce ni contenu de document.
    return { reference: dossierReference(r.id), titre: r.title, statut: STATUS_FR[r.status] ?? r.status, reference_officielle: r.status === 'OFFICIAL_PROOF_RECORDED' ? String(r.data?.officialReference ?? '') : '', a_completer: checks.filter(c => !c.ok).map(c => c.label) };
  });
  return { country: biz.country as string, summary: { entreprise: biz.name, forme: biz.legal_form, dossiers } };
}

export interface DjeliTurn { userId: string; lang: string; langName: string; country: string; businessId?: string; messages: { role: 'user' | 'assistant'; content: string }[]; channel?: 'web' | 'whatsapp' | 'voice' }
export interface DjeliDeps {
  /** Client RLS de l'utilisateur : seules ses entreprises sont lisibles. */
  userDb: Db;
  /** Client service pour la trace uniquement. */
  adminDb: Db;
  guard: () => Promise<string | null>;
  model: (instructions: string, input: string) => Promise<{ text: string; inputTokens?: number | undefined; outputTokens?: number | undefined }>;
  systemPrompt: (lang: string, country: string) => string;
  now?: () => number;
}
export interface DjeliResult extends FinalAnswer { ok: boolean; intent: Route['intent']; refused: boolean }

async function trace(db: Db, row: Record<string, unknown>) {
  const { error } = await db.from('ai_interactions').insert(row);
  if (error) console.error('ai trace', error.code);
}

export async function runDjeliTurn(turn: DjeliTurn, deps: DjeliDeps): Promise<DjeliResult> {
  const now = deps.now ?? Date.now;
  const started = now();
  const question = turn.messages[turn.messages.length - 1]!.content;
  const route = routeConversation(turn.messages.filter(m => m.role !== 'assistant').map(m => m.content));
  const base = { user_id: turn.userId, business_id: turn.businessId ?? null, channel: turn.channel ?? 'web', feature: 'assistant', lang: turn.lang, intent: route.intent, prompt_version: DJELI_PROMPT_VERSION, rules_version: RULES_VERSION };
  const plain = (text: string, extra: Partial<DjeliResult> = {}): DjeliResult => ({ ok: true, text, sources: [], uncertainty: false, redactions: 0, notice: null, intent: route.intent, refused: false, ...extra });

  // 1. Demandes interdites : réponse fixe, aucun appel payant, trace du refus.
  if (route.refusal) {
    await trace(deps.adminDb, { ...base, country: turn.country, outcome: 'REFUSED', refusal: route.refusal, duration_ms: now() - started });
    return plain(REFUSAL_TEXT[route.refusal], { refused: true });
  }
  const refusedBudget = await deps.guard();
  if (refusedBudget) { await trace(deps.adminDb, { ...base, country: turn.country, outcome: 'BUDGET' }); return plain(refusedBudget, { ok: false }); }

  // 2. Outils en lecture. Le pays d'une entreprise vient de la base, jamais du navigateur.
  const tools: ToolName[] = [];
  let country = turn.country;
  let dossier: Awaited<ReturnType<typeof dossierTool>> = null;
  if (turn.businessId) {
    dossier = await dossierTool(deps.userDb, turn.businessId);
    if (!dossier) {
      await trace(deps.adminDb, { ...base, country: turn.country, outcome: 'DENIED', refusal: 'OTHER_BUSINESS', duration_ms: now() - started });
      return plain(REFUSAL_TEXT.OTHER_BUSINESS, { refused: true });
    }
    country = dossier.country;
  }
  if (route.intent === 'DOSSIER' && !dossier) return plain('Ouvre d’abord ton espace entreprise : je pourrai alors lire l’état de ton dossier et les pièces qui manquent.');
  const ctx = toolContext(country, route.topics);
  if (ctx.rules) tools.push('get_country_form_rules');
  if (ctx.sources.length) tools.push('search_legal_sources');
  if (dossier && route.intent === 'DOSSIER') tools.push('get_dossier_summary', 'list_missing_documents');
  const sourcesBlock = ctx.sources.map((s: LegalSource, i: number) => `[S${i + 1}] ${s.title} — ${s.authority} — ${s.url} — contrôlé le ${s.checkedOn}${s.status === 'TO_CONFIRM' ? ' — À CONFIRMER' : ''}`).join('\n');
  const data = [
    ctx.rules ? `Règles du pays (outil get_country_form_rules, version ${RULES_VERSION}) : ${JSON.stringify(ctx.rules)}` : '',
    sourcesBlock ? `Sources enregistrées (cite-les par [S1], [S2]… ; n'en invente aucune autre) :\n${sourcesBlock}` : 'Aucune source enregistrée pour cette question : dis clairement que l’information est à confirmer.',
    dossier && route.intent === 'DOSSIER' ? `Dossiers de l'entreprise de l'utilisateur (outils get_dossier_summary et list_missing_documents) : ${JSON.stringify(dossier.summary)}` : '',
  ].filter(Boolean).join('\n\n');
  const history = turn.messages.slice(0, -1).map(m => `${m.role === 'assistant' ? 'Djeli' : 'Utilisateur'} : ${m.content}`).join('\n') || '(aucun)';
  const input = `${untrusted('OUTILS', data, 8000)}\n\n${untrusted('HISTORIQUE', history, 12000)}\n\nNouvelle question de l'utilisateur :\n${question}`;

  // 3. Modèle, puis contrôles déterministes.
  try {
    const out = await deps.model(deps.systemPrompt(turn.lang, country), input);
    const allowed = dossier ? dossier.summary.dossiers.map(d => d.reference_officielle).filter(Boolean) : [];
    const final = finalizeAnswer(out.text, route, ctx.sources, allowed);
    await trace(deps.adminDb, { ...base, country, outcome: 'ANSWERED', model: DJELI_MODEL, tools, source_ids: final.sources.map(s => s.id), uncertainty: final.uncertainty, redactions: final.redactions, duration_ms: now() - started, input_tokens: out.inputTokens ?? null, output_tokens: out.outputTokens ?? null });
    return { ...final, ok: true, intent: route.intent, refused: false };
  } catch (e) {
    await trace(deps.adminDb, { ...base, country, outcome: 'ERROR', model: DJELI_MODEL, tools, duration_ms: now() - started });
    throw e;
  }
}
