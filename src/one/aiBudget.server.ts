// Daily AI budgets reserved atomically in the database before any paid model call (reserve_ai_usage, service role).
// A refused reservation means no model call; the count is kept even if the call fails, so retries stay bounded.
import type { SupabaseClient } from '@supabase/supabase-js';
import { aiAllowed, AI_OFF_MESSAGE } from './aiAvailability.server';

export const AI_DAILY_LIMITS = {
  assistant: 60,        // Djeli messages per account
  identity_ocr: 15,     // ID card / passport readings per account
  utility_bill: 15,     // CIE / SODECI bill readings per account
  receipt_ocr: 40,      // receipt readings per account
  doc_kind: 20,         // automatic « which paper is this? » check on dossier uploads, per account; outside the offer's readings so it never uses them up
  contract_review: 10,  // contract analyses per account
  doc_precheck: 40,     // back-office Word draft pre-checks per staff account
  translate: 400,       // country-text translations, whole platform (cache misses only)
  translate_user: 20,   // country-text translation cache misses per signed-in account
  eentreprenant_guide_ip: 20,  // public e-Entreprenant guide, per hashed IP
  eentreprenant_guide: 3000,   // public e-Entreprenant guide, whole platform
  whatsapp_voice: 20,   // WhatsApp voice notes transcribed for Djeli, per linked account
} as const;
export type AiFeature = keyof typeof AI_DAILY_LIMITS;

/** True when one more call fits in today's budget; fails closed on any database error. */
export async function reserveAi(db: SupabaseClient<any>, subject: string, feature: AiFeature): Promise<boolean> {
  if (!aiAllowed(feature)) return false;
  const { data, error } = await db.rpc('reserve_ai_usage', { _subject: subject.slice(0, 80), _feature: feature, _limit: AI_DAILY_LIMITS[feature] });
  if (error) { console.error('ai budget', error.code); return false; }
  return data === true;
}
export { AI_BUDGET_MESSAGE_FR as AI_BUDGET_MESSAGE } from './djeliMessages.fr';
import { AI_BUDGET_MESSAGE_FR as AI_BUDGET_MESSAGE } from './djeliMessages.fr';
import { sessionOf } from './sessionClaims';


/** Signed-in AI helpers: second step completed (when configured) and today's per-account budget. Returns a refusal message or null. */
export async function guardAi(context: { userId: string; claims?: unknown }, feature: AiFeature, rights: { businessId?: string | null; requestId?: string; /** false : l'appelant note lui-même l'usage (voix mesurée après coup). */ observe?: boolean } = {}): Promise<string | null> {
  if (!aiAllowed(feature)) return AI_OFF_MESSAGE;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { secondStepMissing } = await import('./authOtp.server');
  if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) return 'Confirme d’abord ton code de connexion.';
  if (!(await reserveAi(supabaseAdmin, `u:${context.userId}`, feature))) return AI_BUDGET_MESSAGE;
  // Cahier IA lot 1 : droits par dossier / entreprise observés seulement (jamais de refus ici).
  if (rights.observe !== false) {
    const r = await (await import('./aiEntitlements.server')).observeAiRights(supabaseAdmin, context.userId, feature, rights);
    const { quotaRefused, AI_QUOTA_MESSAGE } = await import('./aiEntitlements');
    if (quotaRefused(r)) return AI_QUOTA_MESSAGE;
  }
  return null;
}

/** Cahier IA lot 2 : note les secondes de voix réellement produites ou écoutées (observation seulement, jamais de refus). */
export async function observeVoice(userId: string, kind: 'voice_tts' | 'voice_asr', bytes: Uint8Array, mime: string, spokenText: string, businessId?: string | null): Promise<void> {
  const { voiceUsage } = await import('./aiVoice');
  const u = voiceUsage(bytes, mime, spokenText);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await (await import('./aiEntitlements.server')).observeAiRights(supabaseAdmin, userId, kind, { businessId: businessId ?? null, units: u.seconds, measure: u.measure });
}

const inflight = new Map<string, Promise<unknown>>();
/** Public translations of server-fixed texts: shared persistent cache, then the platform-wide daily budget.
 *  Identical simultaneous requests share one model call (IA-0 audit: paired duplicate calls observed). */
/** Cache-miss gate for public translations: only a verified signed-in caller within its daily budget may trigger a paid call. */
export function signedInWithinBudget(feature: AiFeature) {
  return async () => {
    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const token = getRequestHeader('authorization')?.replace(/^Bearer\s+/i, '').trim();
    if (!token) return false;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: u, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !u.user) return false;
    const ok = await reserveAi(supabaseAdmin, `user:${u.user.id}`, feature);
    if (!ok) return false;
    const r = await (await import('./aiEntitlements.server')).observeAiRights(supabaseAdmin, u.user.id, feature);
    return !(await import('./aiEntitlements')).quotaRefused(r);
  };
}
export function sharedTranslation<T>(key: string, produce: () => Promise<T | null>, mayProduce: () => Promise<boolean> = async () => true): Promise<T | null> {
  const k = key.slice(0, 100);
  const running = inflight.get(k);
  if (running) return running as Promise<T | null>;
  const p = sharedTranslationOnce(k, produce, mayProduce).finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}
async function sharedTranslationOnce<T>(key: string, produce: () => Promise<T | null>, mayProduce: () => Promise<boolean>): Promise<T | null> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.from('translation_cache').select('content').eq('cache_key', key.slice(0, 100)).maybeSingle();
  if (data) return data.content as T;
  if (!(await mayProduce())) return null; // cache miss: only an authorized caller may spend a paid model call
  if (!(await reserveAi(supabaseAdmin, 'global', 'translate'))) return null;
  const value = await produce();
  if (value) { const { error } = await supabaseAdmin.from('translation_cache').upsert({ cache_key: key.slice(0, 100), content: value as never }); if (error) console.error('translation cache', error.code); }
  return value;
}
