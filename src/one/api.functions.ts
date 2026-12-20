import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

type Input = { method: string; path: string; body?: unknown };

/** Engine replies are plain JSON data (checked at runtime by the serializer). */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export const sankofaApi = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((input: Input) => {
    if (!input || typeof input.method !== 'string' || typeof input.path !== 'string' || input.path.length > 300) throw new Error('Requête invalide.');
    return input;
  })
  .handler(async ({ data, context }) => {
    const { createEngine, ApiError } = await import('./engine.server');
    try {
      const rawEmail = ((context.claims as { email?: string })?.email || '') as string;
      const email = rawEmail.toLowerCase().endsWith('@whatsapp.sankofa-one.invalid') ? '' : rawEmail; // number-only accounts
      const [{ supabaseAdmin }, { secondStepMissing }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./authOtp.server')]);
      const sessionId = (context.claims as { session_id?: string } | undefined)?.session_id;
      // Profil et contrôle du second facteur lus en parallèle : un seul aller-retour avant le moteur.
      const [{ data: profile }, missing] = await Promise.all([
        context.supabase.from('profiles').select('name,email').eq('id', context.userId).maybeSingle(),
        secondStepMissing(supabaseAdmin, context.userId, sessionId),
      ]);
      if (missing) return { ok: false as const, status: 428, message: 'Confirme d’abord ton code de connexion.' };
      {
        const { staffPath, SECOND_CODE_REQUIRED, SECOND_CODE_MESSAGE } = await import('./staffSecondCode');
        if (staffPath(data.path)) {
          const { staffSecondCodeMissing } = await import('./authOtp.server');
          if (await staffSecondCodeMissing(supabaseAdmin, context.userId)) return { ok: false as const, status: 403, code: SECOND_CODE_REQUIRED, message: SECOND_CODE_MESSAGE };
        }
      }
      // Alerte de connexion (nouvel appareil / nouveau pays) : une fois par session, sans jamais bloquer la requête.
      {
        const { getRequestHeader } = await import('@tanstack/react-start/server');
        const { checkLogin } = await import('./loginAlert.server');
        await checkLogin(supabaseAdmin, context.userId, sessionId, getRequestHeader('user-agent') ?? '', (getRequestHeader('cf-ipcountry') ?? '').toUpperCase() || null);
      }
      const actor = { id: context.userId, name: profile?.name || email.split('@')[0] || 'Utilisateur', email };
      const result = await createEngine(supabaseAdmin, actor).handle(data.method, data.path, data.body);
      return { ok: true as const, result: result as Json };
    } catch (error) {
      const { SecondStepUnavailable } = await import('./authOtp.server');
      if (error instanceof SecondStepUnavailable) return { ok: false as const, status: 503, code: 'SECOND_STEP_UNAVAILABLE', message: error.message };
      if (error instanceof ApiError) return { ok: false as const, status: error.status, code: error.code, message: error.message, ...(error.details !== undefined ? { details: error.details as Json } : {}) };
      console.error('sankofa api error', error);
      return { ok: false as const, status: 500, message: 'Une erreur interne empêche cette opération.' };
    }
  });
