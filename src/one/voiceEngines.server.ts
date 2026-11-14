// API modulaire des moteurs vocaux par langue (ASR = reconnaissance, TTS = génération).
// Aucun moteur n'est branché par défaut : un moteur n'est appelé que s'il est enregistré dans voice_engines,
// activé avec droits commerciaux vérifiés, et si ses deux secrets (adresse HTTPS et clé) existent sur le serveur.
import type { SupabaseClient } from '@supabase/supabase-js';
import { activeEngine, type EngineKind, type EngineRow } from './nativeVoice';

type Db = SupabaseClient<any>;
export interface AsrAdapter { transcribe(audio: Uint8Array, mime: string, lang: string): Promise<{ text: string; confidence: number | null }> }
export interface TtsAdapter { synthesize(text: string, lang: string): Promise<{ bytes: Uint8Array; mime: string }> }
export type EngineResult<T> = { ok: true; engine: string; value: T } | { ok: false; code: 'NO_ENGINE' | 'ENGINE_ERROR' | 'INVALID_RESPONSE' };

export const envPresent = (name: string) => Boolean(process.env[name]);

/** Fabriques d'adaptateurs : un fournisseur spécialisé peut ajouter le sien ici sans toucher au reste. */
const FACTORIES: Record<string, (row: EngineRow) => AsrAdapter & TtsAdapter> = {};
export function registerVoiceAdapter(provider: string, factory: (row: EngineRow) => AsrAdapter & TtsAdapter) { FACTORIES[provider] = factory; }

const b64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };

/**
 * Protocole HTTP générique (par défaut pour tout fournisseur sans adaptateur dédié) :
 * POST {adresse}/asr {lang, mime, audioBase64} → {text, confidence}
 * POST {adresse}/tts {lang, text} → {audioBase64, mime}
 */
export function httpAdapter(row: EngineRow): AsrAdapter & TtsAdapter {
  const call = async (path: string, body: unknown) => {
    const base = process.env[row.endpoint_env] ?? '';
    if (!/^https:\/\/[^\s/]+/.test(base)) throw new Error('endpoint must be https');
    const res = await fetch(`${base.replace(/\/+$/, '')}${path}`, { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { Authorization: `Bearer ${process.env[row.key_env] ?? ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`engine ${res.status}`);
    return await res.json() as { text?: unknown; confidence?: unknown; audioBase64?: unknown; mime?: unknown };
  };
  return {
    async transcribe(audio, mime, lang) {
      const j = await call('/asr', { lang, mime, audioBase64: b64(audio) });
      if (typeof j.text !== 'string') throw new TypeError('invalid');
      return { text: j.text.slice(0, 2000), confidence: typeof j.confidence === 'number' ? j.confidence : null };
    },
    async synthesize(text, lang) {
      const j = await call('/tts', { lang, text });
      if (typeof j.audioBase64 !== 'string' || typeof j.mime !== 'string' || !/^audio\/(wav|mpeg|ogg)$/.test(j.mime)) throw new TypeError('invalid');
      return { bytes: unb64(j.audioBase64), mime: j.mime };
    },
  };
}

export async function loadEngines(db: Db): Promise<EngineRow[]> {
  const { data, error } = await db.from('voice_engines').select('*').limit(200);
  if (error) throw new Error(`voice engines read failed: ${error.code}`);
  return (data ?? []) as EngineRow[];
}
export async function engineFor(db: Db, lang: string, kind: EngineKind, has = envPresent) {
  const row = activeEngine(await loadEngines(db), lang, kind, has);
  if (!row) return null;
  return { row, adapter: (FACTORIES[row.provider] ?? httpAdapter)(row) };
}

export async function transcribeNative(db: Db, lang: string, audio: Uint8Array, mime: string, has = envPresent): Promise<EngineResult<{ text: string; confidence: number | null }>> {
  const e = await engineFor(db, lang, 'ASR', has);
  if (!e) return { ok: false, code: 'NO_ENGINE' };
  try { const value = await e.adapter.transcribe(audio, mime, lang); return value.text.trim() ? { ok: true, engine: `${e.row.provider} · ${e.row.model}`, value } : { ok: false, code: 'INVALID_RESPONSE' }; }
  catch (err) { console.error('native asr', (err as Error).message); return { ok: false, code: err instanceof TypeError ? 'INVALID_RESPONSE' : 'ENGINE_ERROR' }; }
}
export async function synthesizeNative(db: Db, lang: string, text: string, has = envPresent): Promise<EngineResult<{ bytes: Uint8Array; mime: string }>> {
  const e = await engineFor(db, lang, 'TTS', has);
  if (!e) return { ok: false, code: 'NO_ENGINE' };
  try { return { ok: true, engine: `${e.row.provider} · ${e.row.model}`, value: await e.adapter.synthesize(text, lang) }; }
  catch (err) { console.error('native tts', (err as Error).message); return { ok: false, code: err instanceof TypeError ? 'INVALID_RESPONSE' : 'ENGINE_ERROR' }; }
}
