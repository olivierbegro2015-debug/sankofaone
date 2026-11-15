import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const LANG_NAMES = { fr: 'français', en: 'anglais', pt: 'portugais', es: 'espagnol', ar: 'arabe' } as const;

// Visitors read already-produced translations only; a cache miss (paid model call) needs a signed-in account within its
// daily budget. Only the server-side list of the country's own texts is translated, never free text.
const cache = new Map<string, Record<string, string>>();
export const translateCountryContent = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ country: z.string().regex(/^[A-Z]{2}$/), lang: z.enum(['fr', 'en', 'pt', 'es', 'ar']) }).parse(d))
  .handler(async ({ data }): Promise<Record<string, string>> => {
    const key = `${data.country}:${data.lang}`;
    const hit = cache.get(key); if (hit) return hit;
    const { autoTranslationTargets } = await import('./countryContent');
    const source = autoTranslationTargets(data.country, data.lang).slice(0, 80);
    if (!source.length) { cache.set(key, {}); return {}; }
    const { sharedTranslation, reserveAi } = await import('./aiBudget.server');
    const mayProduce = async () => {
      const { getRequestHeader } = await import('@tanstack/react-start/server');
      const token = getRequestHeader('authorization')?.replace(/^Bearer\s+/i, '').trim();
      if (!token) return false;
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { data: u, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !u.user) return false;
      return reserveAi(supabaseAdmin, `user:${u.user.id}`, 'translate_user');
    };
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(source)))), b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    try {
      const map = await sharedTranslation<Record<string, string>>(`cc:${key}:${digest}`, async () => {
        const { generateResponse } = await import('@lovable.dev/ai-gateway');
        const res = await generateResponse({
          model: 'openai/gpt-6-astra',
          instructions: `Traduis chaque texte du tableau JSON vers le ${LANG_NAMES[data.lang]}. Ce sont des libellés administratifs de création d'entreprise. Garde tels quels les sigles, noms propres d'organismes, numéros de formulaires et noms de lois ; tu peux ajouter la traduction d'un nom d'organisme entre parenthèses. Si un texte est déjà dans cette langue, renvoie-le inchangé. Ne rajoute aucune information. Réponds uniquement par un tableau JSON de chaînes, dans le même ordre et de même longueur.`,
          input: [{ role: 'user' as const, content: JSON.stringify(source) }],
        });
        const out = res.output.flatMap(o => o.type === 'message' ? o.content : []).map(c => c.type === 'output_text' ? c.text : '').join('');
        const arr = JSON.parse(out.slice(out.indexOf('['), out.lastIndexOf(']') + 1)) as unknown;
        if (!Array.isArray(arr) || arr.length !== source.length || !arr.every(x => typeof x === 'string' && x.trim())) { console.error('country content translate: unexpected answer', key, source.length, Array.isArray(arr) ? arr.length : typeof arr); return null; }
        return Object.fromEntries(source.map((s, i) => [s, String(arr[i]).slice(0, 400)]));
      }, mayProduce);
      if (!map) return {};
      cache.set(key, map);
      return map;
    } catch (e) { console.error('country content translate', e); return {}; }
  });
