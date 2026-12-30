// Public information only: a linked number is not an authenticated web session.
import { toOfficial } from './whatsappOfficial';
import type { WaLang } from './whatsappTransactionCatalog';
import type { SupabaseClient } from '@supabase/supabase-js';
import { runDjeliTurn, DJELI_MODEL } from './djeli.server';
import { buildAssistantSystemPrompt } from './assistant.functions';
import { officialLang, languageName } from './simulator';
import { fixedLang, localizeFixed } from './djeliMessages';

export async function answerWhatsAppDjeli(db: SupabaseClient<any>, userId: string | null, country: string, question: string, messageId: string, history: { role: 'user' | 'assistant'; content: string }[] = [], selectedLang?: string, trad?: string | null): Promise<string> {
  if (!userId) return toOfficial('Pour poser ta question à Djeli IA, lie ce numéro à ton compte : SANKOFA ONE › Paramètres › WhatsApp, puis envoie LIER suivi du code. Tes quotas restent les mêmes sur le site et ici.', fixedLang(selectedLang ?? officialLang(country), 'fr') as WaLang);
  const lang = fixedLang(selectedLang ?? officialLang(country), 'fr');
  const { aiAllowed } = await import('./aiAvailability.server');
  if (!aiAllowed('assistant')) return `${localizeFixed('Djeli IA est momentanément indisponible. Réessaie dans quelques minutes, ou écris ASSISTANCE pour parler à un conseiller.', lang)}\nMENU · ASSISTANCE`;
  const { deskOnlyAccount } = await import('./agencyDesk.server');
  if (await deskOnlyAccount(db, userId)) return localizeFixed('Ouvre ton guichet dans SANKOFA ONE pour continuer.', lang);
  const { guardAi } = await import('./aiBudget.server');
  const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
  try {
    const result = await runDjeliTurn(
      { userId, country, lang: trad ?? lang, langName: languageName(trad ?? lang), channel: 'whatsapp', messages: [...history.slice(-6), { role: 'user', content: question.slice(0, 4000) }] },
      {
        // No businessId is supplied: the orchestrator cannot invoke private dossier tools.
        userDb: db, adminDb: db,
        guard: () => guardAi({ userId }, 'assistant', { requestId: `wa:${messageId}` }),
        systemPrompt: (l, c) => buildAssistantSystemPrompt(l, c) + '\nCanal WhatsApp : réponds en texte court. Ne propose aucune balise action, fill ou voix. Ne lis aucun dossier privé ; renvoie vers l’espace sécurisé pour cela. Ne prétends pas avoir effectué une action. Réponds directement à la question posée ; ne redemande pas une information déjà donnée dans l’historique ; l’utilisateur peut changer de sujet à tout moment.',
        model: async (instructions, input) => {
          const res = await generateResponse({ model: DJELI_MODEL, instructions, input: [{ role: 'user', content: input }], max_output_tokens: 900 }, { signal: AbortSignal.timeout(20_000), maxRetries: 0 });
          return { text: res.output.flatMap(o => o.type === 'message' ? o.content : []).map(c => c.type === 'output_text' ? c.text : '').join('').trim(), inputTokens: res.usage?.input_tokens, outputTokens: res.usage?.output_tokens };
        },
      },
    );
    const text = localizeFixed(result.text, lang).replace(/\[\[(?:action|fill|voix):[\s\S]*?\]\]/g, '').trim();
    const sources = result.sources.map((s, i) => `[S${i + 1}] ${s.title} — ${s.url}`).join('\n');
    // Sur WhatsApp, l’assistant se nomme « Djeli IA », y compris quand le modèle ou un avis écrit « Djeli ».
    const named = [text || localizeFixed('Assistant indisponible, réessaie.', lang), result.notice ? localizeFixed(result.notice, lang) : ''].filter(Boolean).join('\n\n').replace(/\bDjeli\b(?! IA| AI)/g, 'Djeli IA');
    return [named, sources].filter(Boolean).join('\n\n').slice(0, 4000);
  } catch (error) {
    console.error('whatsapp djeli', error instanceof GatewayError ? error.httpStatus : error instanceof Error ? error.name : 'unknown');
    return localizeFixed('Djeli IA est momentanément indisponible. Réessaie dans quelques minutes, ou écris ASSISTANCE pour parler à un conseiller.', lang);
  }
}