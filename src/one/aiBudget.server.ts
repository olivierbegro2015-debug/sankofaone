// Daily AI budgets reserved atomically in the database before any paid model call (reserve_ai_usage, service role).
// A refused reservation means no model call; the count is kept even if the call fails, so retries stay bounded.
import type { SupabaseClient } from '@supabase/supabase-js';

export const AI_DAILY_LIMITS = {
  assistant: 60,        // Djeli messages per account
  identity_ocr: 15,     // ID card / passport readings per account
  utility_bill: 15,     // CIE / SODECI bill readings per account
  receipt_ocr: 40,      // receipt readings per account
  contract_review: 10,  // contract analyses per account
  translate: 400,       // country-text translations, whole platform (cache misses only)
} as const;
export type AiFeature = keyof typeof AI_DAILY_LIMITS;

/** True when one more call fits in today's budget; fails closed on any database error. */
export async function reserveAi(db: SupabaseClient<any>, subject: string, feature: AiFeature): Promise<boolean> {
  const { data, error } = await db.rpc('reserve_ai_usage', { _subject: subject.slice(0, 80), _feature: feature, _limit: AI_DAILY_LIMITS[feature] });
  if (error) { console.error('ai budget', error.code); return false; }
  return data === true;
}
export const AI_BUDGET_MESSAGE = 'Tu as atteint la limite quotidienne de cette aide automatique. Réessaie demain.';
