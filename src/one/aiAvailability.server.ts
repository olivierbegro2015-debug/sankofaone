// Server-side optional capability policy; never grants rights or substitutes for business validation.
export type AiAvailability = { ai: boolean; djeli: boolean };
const enabled = (value: string | undefined) => !['false', '0', 'off', 'no'].includes((value ?? '').trim().toLowerCase());
export function aiAvailability(env: { AI_ENABLED?: string; DJELI_ENABLED?: string }): AiAvailability {
  const ai = enabled(env.AI_ENABLED);
  return { ai, djeli: ai && enabled(env.DJELI_ENABLED) };
}
export function aiAllowed(feature: string): boolean {
  const policy = aiAvailability({ ...(process.env['AI_ENABLED'] === undefined ? {} : { AI_ENABLED: process.env['AI_ENABLED'] }), ...(process.env['DJELI_ENABLED'] === undefined ? {} : { DJELI_ENABLED: process.env['DJELI_ENABLED'] }) });
  return feature === 'assistant' || feature === 'whatsapp_voice' ? policy.djeli : policy.ai;
}
export const AI_OFF_MESSAGE = 'L’aide IA est désactivée. Les formulaires restent disponibles : complète les informations à la main ou contacte un conseiller.';