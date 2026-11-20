// Djeli (utilisateurs connectés) : phrases natives validées, lecture de leur voix et transcription par un moteur autorisé.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const LANG = z.string().regex(/^[a-z]{2,3}$/);

export const nativeVoiceCatalog = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ lang: LANG }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ supabaseAdmin }, { djeliCatalog }, { voicePreviewStaff }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./nativeVoice.server'), import('./nativeVoiceAccess.server')]);
    try {
      const { isNativeLang } = await import('./nativeVoice');
      const staff = isNativeLang(data.lang) ? await voicePreviewStaff(context as never) : null;
      const c = await djeliCatalog(supabaseAdmin as never, data.lang, undefined, Boolean(staff));
      return { caps: c.caps, phrases: c.phrases.map(({ recordingId: _r, ...p }) => p) };
    }
    catch (e) { console.error('native catalog', (e as Error).message); return { caps: { asr: false, tts: false, clips: 0 }, phrases: [] }; }
  });

export const nativeVoiceClip = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ phraseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ supabaseAdmin }, { djeliClip }, { voicePreviewStaff }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./nativeVoice.server'), import('./nativeVoiceAccess.server')]);
    try { const c = await djeliClip(supabaseAdmin as never, data.phraseId, await voicePreviewStaff(context as never)); return c ? { ok: true as const, url: c.url } : { ok: false as const, url: '' }; }
    catch (e) { console.error('native clip', (e as Error).message); return { ok: false as const, url: '' }; }
  });

/** Transcription d'un message vocal en langue nationale : uniquement par un moteur enregistré, activé et sous droits vérifiés. */
export const nativeTranscribe = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ lang: LANG, businessId: z.string().uuid().optional(), mime: z.enum(['audio/wav', 'audio/mpeg']), audioBase64: z.string().min(8).max(Math.ceil((5 * 1024 * 1024) / 3) * 4).regex(/^[A-Za-z0-9+/]*={0,2}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { isNativeLang, audioKind } = await import('./nativeVoice');
    if (!isNativeLang(data.lang)) return { ok: false as const, code: 'NO_ENGINE', text: '' };
    const { guardAi } = await import('./aiBudget.server');
    if (await guardAi(context, 'assistant', { observe: false })) return { ok: false as const, code: 'BUDGET', text: '' };
    const bin = atob(data.audioBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (audioKind(bytes) !== data.mime) return { ok: false as const, code: 'INVALID_FILE', text: '' };
    const [{ supabaseAdmin }, { transcribeNative }] = await Promise.all([import('@/integrations/supabase/client.server'), import('./voiceEngines.server')]);
    const r = await transcribeNative(supabaseAdmin as never, data.lang, bytes, data.mime);
    // Lot 2 : secondes de voix envoyées au moteur autorisé, mesurées dans le fichier (observation seulement).
    if (r.ok) await (await import('./aiBudget.server')).observeVoice(context.userId, 'voice_asr', bytes, data.mime, '', data.businessId);
    return r.ok ? { ok: true as const, code: 'OK', text: r.value.text } : { ok: false as const, code: r.code, text: '' };
  });
