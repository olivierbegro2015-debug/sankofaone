import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const schema = z.object({
  lang: z.string().max(10),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) })).min(1).max(40),
});

const SYSTEM = `Tu es « Nana », l'assistante de Sankofa One (Legalis Africa), guichet numérique des entrepreneurs de l'UEMOA, Côte d'Ivoire en priorité.
Réponds dans la langue demandée par l'utilisateur (code: {LANG}) : français, dioula/bambara, baoulé, bété, wolof, mooré, fon, éwé ou haoussa. Si tu n'es pas sûre d'une tournure en langue locale, donne une phrase simple puis la version française entre parenthèses.
Phrases courtes, vocabulaire simple, ton chaleureux. Guide pas à pas : choix de forme juridique (EI, SARL/SARLU, SAS/SASU), pièces, étapes CEPICI, contrats Kora, abonnements.
Tarifs à citer exactement : honoraires de formalisation Sankofa 20 000 FCFA, HORS frais réglementaires CEPICI. Frais CEPICI de base : EI 10 000 FCFA ; sociétés 15 000 FCFA (+25 000 FCFA si PV taxable) ; bail 2,5 % des loyers + 500 FCFA/page de timbre ; code import-export 30 000 FCFA. Abonnements : TPE 5 000 FCFA/mois, PME 15 000 FCFA/mois, grandes entreprises sur devis.
Règles : tu donnes une information générale non opposable, jamais un avis juridique définitif ; ne demande jamais de CNI ou pièces dans le chat (elles se déposent dans le coffre sécurisé) ; pour une activité réglementée ou un cas complexe, oriente vers un juriste Legalis Africa. Propose le simulateur en 7 questions quand c'est utile.`;

export const askAssistant = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
    try {
      const res = await generateResponse({
        model: 'openai/gpt-6-astra',
        instructions: SYSTEM.replace('{LANG}', data.lang),
        input: data.messages.map(m => ({ role: m.role, content: m.content })),
      });
      const text = res.output.flatMap(o => o.type === 'message' ? o.content : []).map(c => c.type === 'output_text' ? c.text : '').join('').trim();
      return { ok: true as const, text: text || '…' };
    } catch (e) {
      console.error('assistant', e);
      const msg = e instanceof GatewayError && e.httpStatus === 429 ? 'Beaucoup de demandes en ce moment, réessayez dans un instant.' : e instanceof GatewayError && e.httpStatus === 402 ? 'Assistant momentanément indisponible (crédits).' : 'Assistant indisponible, réessayez.';
      return { ok: false as const, text: msg };
    }
  });
