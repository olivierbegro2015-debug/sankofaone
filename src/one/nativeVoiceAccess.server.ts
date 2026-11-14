// Aperçu des voix natives dans Djeli : réservé aux administrateurs Côte d'Ivoire ou globaux, vérifiés comme l'appelant.
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminScope } from './adminScope';
import { NATIVE_COUNTRY } from './nativeVoice';

type Ctx = { supabase: SupabaseClient<any>; userId: string; claims?: unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any -- generated client

/** Renvoie l'équipier (id + nom) si l'appelant peut entendre les voix en aperçu, sinon null. Jamais d'erreur bloquante pour Djeli. */
export async function voicePreviewStaff(ctx: Ctx): Promise<{ id: string; name: string } | null> {
  try {
    // Rôle et périmètre lus avec la session de l'appelant (RLS), pas avec le client privilégié.
    const [{ data: isAdmin }, { data: scopes }, { data: profile }] = await Promise.all([
      ctx.supabase.rpc('has_role', { _user_id: ctx.userId, _role: 'admin' }),
      ctx.supabase.from('admin_scopes').select('scope').eq('user_id', ctx.userId),
      ctx.supabase.from('profiles').select('name').eq('id', ctx.userId).maybeSingle(),
    ]);
    if (!isAdmin) return null;
    const scope = adminScope(((scopes ?? []) as { scope: string }[]).map(r => String(r.scope)));
    if (!scope.global && !scope.countries.includes(NATIVE_COUNTRY)) return null;
    // Même exigence que le back-office : la session doit avoir passé le second facteur.
    const [{ supabaseAdmin }, { secondStepMissing }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./authOtp.server')]);
    const sessionId = (ctx.claims as { session_id?: string } | undefined)?.session_id;
    if (await secondStepMissing(supabaseAdmin, ctx.userId, sessionId)) return null;
    return { id: ctx.userId, name: String((profile as { name?: string } | null)?.name || 'Équipe') };
  } catch { return null; }
}
