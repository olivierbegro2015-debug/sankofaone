// Back-office « Djeli IA → Voix natives » et lecture des phrases validées par Djeli.
// Toutes les écritures passent ici après contrôle du rôle (engine admin) ; les tables n'ont aucun accès navigateur.
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AUDIO_MAX_BYTES, AUDIO_MAX_MS, AUDIO_MIN_MS, CONSENT_TEXT_VERSION, EVIDENCE_MAX_BYTES, NATIVE_COUNTRY, NATIVE_LANGS, NATIVE_VOICE_VERSION,
  audioKind, engineError, evidenceKind, isNativeLang, languageDashboard, phraseError, phraseExposure, phraseStatus, publishError, speakerError, validationError, wavDurationMs,
  type EngineRow, type PhraseRow, type RecordingRow, type SpeakerRow, type ValidationRow,
} from './nativeVoice';
import { envPresent } from './voiceEngines.server';
import { sha256Hex as sha256 } from './hash';
import { readPages } from './pagedRead';
import { candidateError, transitionError } from './voiceRecruit';

type Db = SupabaseClient<any>;
type Row = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows
export type Scope = { global: boolean; countries: string[] };
export type Actor = { id: string; name: string };
export const BUCKET = 'native-voices';
const SIGNED_URL_SECONDS = 600;

export class NativeVoiceError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
const fail = (status: number, code: string, message: string): never => { throw new NativeVoiceError(status, code, message); };
async function q<T = Row>(p: PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`native voice db: ${error.code ?? error.message}`);
  return data as T;
}
const now = () => new Date().toISOString();
const id40 = (v: unknown, label: string) => { if (typeof v !== 'string' || !/^[0-9a-f-]{36}$/i.test(v)) fail(400, 'INVALID_INPUT', `${label} invalide.`); return v as string; };
const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function decodeBase64(v: unknown, max: number): Uint8Array {
  if (typeof v !== 'string' || v.length > Math.ceil(max / 3) * 4 || v.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(v)) fail(400, 'INVALID_FILE', 'Fichier invalide ou supérieur à 5 Mo.');
  const bin = atob(v as string); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  if (!out.length || out.length > max) fail(400, 'INVALID_FILE', 'Le fichier doit faire entre 1 octet et 5 Mo.');
  return out;
}
/** Les cinq bibliothèques sont ivoiriennes : administration globale ou périmètre Côte d'Ivoire. */
export function assertVoiceScope(scope: Scope) {
  if (!scope.global && !scope.countries.includes(NATIVE_COUNTRY)) fail(403, 'FORBIDDEN', 'Les voix natives relèvent du périmètre Côte d’Ivoire.');
}
const lang = (v: unknown) => { if (!isNativeLang(String(v))) fail(400, 'INVALID_INPUT', 'Langue non prise en charge.'); return String(v); };

async function event(db: Db, actor: Actor, action: string, ids: { lang?: string; phrase_id?: string; speaker_id?: string; recording_id?: string }, details: Record<string, unknown> = {}) {
  await q(db.from('native_voice_events').insert({ ...ids, action, actor_id: actor.id, actor_name: actor.name, details }));
}

async function corpus(db: Db, only?: string) {
  const f = <T>(table: string, cols = '*') => readPages<T>((a, z) => { const b = db.from(table).select(cols); return q<T[]>((only ? b.eq('lang', only) : b).order('id').range(a, z)); });
  const [speakers, phrases, recordings, validations] = await Promise.all([
    f<Row>('native_voice_speakers'), f<Row>('native_voice_phrases'), f<Row>('native_voice_recordings'),
    readPages<Row>((a, z) => q<Row[]>(db.from('native_voice_validations').select('*').order('id').range(a, z))),
  ]);
  const phraseIds = new Set(phrases.map((p: Row) => p.id));
  return { speakers, phrases, recordings, validations: validations.filter((v: Row) => phraseIds.has(v.phrase_id)) as ValidationRow[] };
}
const engineView = (e: EngineRow) => ({ id: e.id, lang: e.lang, kind: e.kind, provider: e.provider, model: e.model, endpointEnv: e.endpoint_env, keyEnv: e.key_env, licence: e.licence, commercialRightsVerified: e.commercial_rights_verified, rightsEvidence: e.rights_evidence, verifiedByName: (e as Row).verified_by_name ?? '', verifiedAt: e.verified_at, enabled: e.enabled, secretsPresent: envPresent(e.endpoint_env) && envPresent(e.key_env) });

export async function overview(db: Db, scope: Scope, has = envPresent) {
  assertVoiceScope(scope);
  const [c, engines] = await Promise.all([corpus(db), q<EngineRow[]>(db.from('voice_engines').select('*').limit(200))]);
  return {
    version: NATIVE_VOICE_VERSION, consentVersion: CONSENT_TEXT_VERSION, canManageEngines: scope.global,
    dashboard: NATIVE_LANGS.map(l => languageDashboard(l.code, { ...c, engines }, has)),
    engines: engines.map(engineView),
  };
}

export async function library(db: Db, scope: Scope, l: string) {
  assertVoiceScope(scope);
  const code = lang(l);
  const c = await corpus(db, code);
  const speakers = new Map((c.speakers as SpeakerRow[]).map(x => [x.id, x]));
  const events = await q<Row[]>(db.from('native_voice_events').select('created_at, action, actor_name, phrase_id, speaker_id, details').eq('lang', code).order('created_at', { ascending: false }).limit(40));
  const heard = await previewHeardSet(db, code);
  return {
    lang: code,
    speakers: (c.speakers as Row[]).map(x => ({ id: x.id, pseudonym: x.pseudonym, dialect: x.dialect, region: x.region, consentDate: x.consent_date, consentMethod: x.consent_method, consentVersion: x.consent_version, consent: { record: x.consent_record, store: x.consent_store, playApp: x.consent_play_app, whatsapp: x.consent_whatsapp, commercial: x.consent_commercial, training: x.consent_training }, rightsType: x.rights_type, rightsHolder: x.rights_holder, remuneration: x.remuneration, hasEvidence: Boolean(x.evidence_path), collectedByName: x.collected_by_name, withdrawnAt: x.withdrawn_at, withdrawalReason: x.withdrawal_reason, createdAt: x.created_at })),
    phrases: (c.phrases as Row[]).sort((a, b) => String(a.intent).localeCompare(b.intent) || String(b.created_at).localeCompare(a.created_at)).map(p => {
      const st = phraseStatus(p as PhraseRow, c.recordings as RecordingRow[], c.validations, speakers);
      return {
        id: p.id, intent: p.intent, role: p.role, dialect: p.dialect, transcription: p.transcription, translationFr: p.translation_fr, notes: p.notes, revision: p.revision, retiredAt: p.retired_at, createdByName: p.created_by_name, createdBy: p.created_by, createdAt: p.created_at,
        state: st.state, usableInApp: st.usableInApp, usableOnWhatsapp: st.usableOnWhatsapp, blocker: st.blocker,
        currentRecordingId: st.recording?.id ?? null, currentSpeakerId: st.recording?.speaker_id ?? null,
        exposure: phraseExposure(p as PhraseRow, st), previewHeard: Boolean(st.recording && heard.has(`${p.id}:${st.recording.id}:${p.revision}`)),
        publishedAt: p.audience === 'PUBLIC' ? p.published_at : null, publishedByName: p.audience === 'PUBLIC' ? p.published_by_name : '',
        recordings: (c.recordings as Row[]).filter(r => r.phrase_id === p.id).sort((a, b) => String(b.created_at).localeCompare(a.created_at)).map(r => ({ id: r.id, speakerId: r.speaker_id, speaker: (c.speakers as Row[]).find(x => x.id === r.speaker_id)?.pseudonym ?? '', mime: r.mime, durationMs: r.duration_ms, sizeBytes: r.size_bytes, source: r.source, uploadedByName: r.uploaded_by_name, uploadedBy: r.uploaded_by, createdAt: r.created_at, purgedAt: r.purged_at, phraseRevision: r.phrase_revision })),
        validations: c.validations.filter(v => v.phrase_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(v => ({ ...(v as Row) })),
      };
    }),
    events,
  };
}

export async function addSpeaker(db: Db, scope: Scope, actor: Actor, b: Row, today?: string) {
  assertVoiceScope(scope);
  const err = speakerError(b, today); if (err) fail(400, 'INVALID_INPUT', err);
  const row = await q<Row>(db.from('native_voice_speakers').insert({
    lang: b.lang, country: NATIVE_COUNTRY, pseudonym: s(b.pseudonym, 80), dialect: s(b.dialect, 80), region: s(b.region, 80), adult_declared: true,
    consent_version: CONSENT_TEXT_VERSION, consent_date: b.consentDate, consent_method: b.consentMethod,
    consent_record: true, consent_store: true, consent_play_app: b.consentPlayApp, consent_whatsapp: b.consentWhatsapp, consent_commercial: b.consentCommercial, consent_training: b.consentTraining,
    rights_type: b.rightsType, rights_holder: s(b.rightsHolder, 160), remuneration: s(b.remuneration, 300), collected_by: actor.id, collected_by_name: actor.name,
  }).select('id').single());
  await event(db, actor, 'SPEAKER_CONSENT_RECORDED', { lang: b.lang, speaker_id: row.id }, { consentVersion: CONSENT_TEXT_VERSION, playApp: b.consentPlayApp, whatsapp: b.consentWhatsapp, commercial: b.consentCommercial, training: b.consentTraining, rightsType: b.rightsType });
  return { id: row.id as string };
}

async function speakerRow(db: Db, id: string) {
  const sp = await q<Row | null>(db.from('native_voice_speakers').select('*').eq('id', id).maybeSingle());
  if (!sp) fail(404, 'NOT_FOUND', 'Locuteur introuvable.');
  return sp as Row;
}

export async function attachEvidence(db: Db, scope: Scope, actor: Actor, speakerId: string, b: Row) {
  assertVoiceScope(scope);
  const sp = await speakerRow(db, id40(speakerId, 'Locuteur'));
  if (sp.evidence_path) fail(409, 'ALREADY_RECORDED', 'La preuve du consentement est déjà enregistrée.');
  const bytes = decodeBase64(b.contentBase64, EVIDENCE_MAX_BYTES);
  const mime = evidenceKind(bytes); if (!mime) fail(400, 'INVALID_FILE', 'Preuve acceptée : PDF, JPEG, PNG, WAV ou MP3.');
  const path = `consents/${sp.lang}/${sp.id}/${crypto.randomUUID()}`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: mime!, upsert: false });
  if (up.error) throw new Error('evidence upload failed');
  const checksum = await sha256(bytes);
  await q(db.from('native_voice_speakers').update({ evidence_path: path, evidence_sha256: checksum, evidence_mime: mime }).eq('id', sp.id).is('evidence_path', null).select('id'));
  await event(db, actor, 'SPEAKER_EVIDENCE_ADDED', { lang: sp.lang, speaker_id: sp.id }, { sha256: checksum, mime });
  return { ok: true };
}

/** Retrait du consentement : définitif ; les fichiers audio de ce locuteur sont effacés du stockage, la trace reste. */
export async function withdrawSpeaker(db: Db, scope: Scope, actor: Actor, speakerId: string, b: Row) {
  assertVoiceScope(scope);
  const sp = await speakerRow(db, id40(speakerId, 'Locuteur'));
  if (sp.withdrawn_at) fail(409, 'ALREADY_WITHDRAWN', 'Le consentement est déjà retiré.');
  const reason = s(b.reason, 500); if (reason.length < 3) fail(400, 'INVALID_INPUT', 'Indique le motif du retrait.');
  await q(db.from('native_voice_speakers').update({ withdrawn_at: now(), withdrawn_by: actor.id, withdrawal_reason: reason }).eq('id', sp.id).select('id'));
  const recs = await readPages<Row>((a, z) => q<Row[]>(db.from('native_voice_recordings').select('id, storage_path, purged_at').eq('speaker_id', sp.id).order('id').range(a, z)));
  const live = recs.filter(r => !r.purged_at);
  if (live.length) {
    const rm = await db.storage.from(BUCKET).remove(live.map(r => r.storage_path));
    if (rm.error) throw new Error('voice purge failed');
    for (const r of live) await q(db.from('native_voice_recordings').update({ purged_at: now(), purge_reason: 'CONSENT_WITHDRAWN' }).eq('id', r.id).select('id'));
  }
  await event(db, actor, 'SPEAKER_CONSENT_WITHDRAWN', { lang: sp.lang, speaker_id: sp.id }, { purgedRecordings: live.length });
  return { purged: live.length };
}

export async function addPhrase(db: Db, scope: Scope, actor: Actor, b: Row) {
  assertVoiceScope(scope);
  const err = phraseError(b); if (err) fail(400, 'INVALID_INPUT', err);
  const row = await q<Row>(db.from('native_voice_phrases').insert({ lang: b.lang, country: NATIVE_COUNTRY, intent: b.intent, role: b.role, dialect: s(b.dialect, 80), transcription: s(b.transcription, 500), translation_fr: s(b.translationFr, 500), notes: s(b.notes, 1000), created_by: actor.id, created_by_name: actor.name }).select('id').single());
  await event(db, actor, 'PHRASE_CREATED', { lang: b.lang, phrase_id: row.id }, { intent: b.intent, role: b.role });
  return { id: row.id as string };
}

async function phraseRow(db: Db, id: string) {
  const p = await q<Row | null>(db.from('native_voice_phrases').select('*').eq('id', id).maybeSingle());
  if (!p) fail(404, 'NOT_FOUND', 'Phrase introuvable.');
  return p as Row;
}

/** Modifier le texte crée une nouvelle révision : la validation précédente ne compte plus. */
export async function updatePhrase(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.retired_at) fail(409, 'RETIRED', 'Cette phrase est retirée.');
  const next = { lang: p.lang, intent: b.intent ?? p.intent, role: b.role ?? p.role, dialect: b.dialect ?? p.dialect, transcription: b.transcription ?? p.transcription, translationFr: b.translationFr ?? p.translation_fr, notes: b.notes ?? p.notes };
  const err = phraseError(next); if (err) fail(400, 'INVALID_INPUT', err);
  if (typeof b.revision !== 'number' || b.revision !== p.revision) fail(409, 'STALE', 'La phrase a changé entre-temps : recharge la page.');
  const rows = await q<Row[]>(db.from('native_voice_phrases').update({ intent: next.intent, role: next.role, dialect: s(next.dialect, 80), transcription: s(next.transcription, 500), translation_fr: s(next.translationFr, 500), notes: s(next.notes, 1000), revision: p.revision + 1, updated_at: now() }).eq('id', p.id).eq('revision', p.revision).select('id'));
  if (!rows.length) fail(409, 'STALE', 'La phrase a changé entre-temps : recharge la page.');
  await event(db, actor, 'PHRASE_REVISED', { lang: p.lang, phrase_id: p.id }, { revision: p.revision + 1 });
  return { revision: p.revision + 1 };
}

export async function retirePhrase(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.retired_at) fail(409, 'RETIRED', 'Cette phrase est déjà retirée.');
  const reason = s(b.reason, 500); if (reason.length < 3) fail(400, 'INVALID_INPUT', 'Indique le motif du retrait.');
  await q(db.from('native_voice_phrases').update({ retired_at: now(), updated_at: now() }).eq('id', p.id).select('id'));
  await event(db, actor, 'PHRASE_RETIRED', { lang: p.lang, phrase_id: p.id }, { reason });
  return { ok: true };
}

export async function addRecording(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.retired_at) fail(409, 'RETIRED', 'Cette phrase est retirée.');
  const sp = await speakerRow(db, id40(b.speakerId, 'Locuteur'));
  if (sp.withdrawn_at) fail(409, 'CONSENT_WITHDRAWN', 'Ce locuteur a retiré son consentement.');
  if (sp.lang !== p.lang) fail(400, 'INVALID_INPUT', 'Le locuteur doit parler la langue de la phrase.');
  if (!sp.consent_record || !sp.consent_store) fail(409, 'NO_CONSENT', 'Consentement d’enregistrement manquant.');
  const source = b.source === 'MOBILE' ? 'MOBILE' : b.source === 'IMPORT' ? 'IMPORT' : fail(400, 'INVALID_INPUT', 'Origine de l’enregistrement invalide.');
  const bytes = decodeBase64(b.contentBase64, AUDIO_MAX_BYTES);
  const mime = audioKind(bytes); if (!mime) fail(400, 'INVALID_FILE', 'Formats acceptés : WAV ou MP3.');
  const declared = typeof b.durationMs === 'number' && Number.isFinite(b.durationMs) ? Math.round(b.durationMs) : null;
  const duration = mime === 'audio/wav' ? wavDurationMs(bytes) : declared;
  if (duration !== null && (duration < AUDIO_MIN_MS || duration > AUDIO_MAX_MS)) fail(400, 'INVALID_FILE', 'L’enregistrement doit durer entre 0,3 et 60 secondes.');
  const checksum = await sha256(bytes);
  const dup = await q<Row[]>(db.from('native_voice_recordings').select('id, phrase_id').eq('sha256', checksum).is('purged_at', null).limit(1));
  if (dup.length) fail(409, 'DUPLICATE', 'Ce fichier audio est déjà enregistré dans la bibliothèque (même empreinte).');
  const rid = crypto.randomUUID();
  const path = `${p.lang}/${p.id}/${rid}.${mime === 'audio/wav' ? 'wav' : 'mp3'}`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: mime!, upsert: false });
  if (up.error) throw new Error('voice upload failed');
  await q(db.from('native_voice_recordings').insert({ id: rid, phrase_id: p.id, phrase_revision: p.revision, speaker_id: sp.id, lang: p.lang, storage_path: path, mime, size_bytes: bytes.length, duration_ms: duration, sha256: checksum, source, uploaded_by: actor.id, uploaded_by_name: actor.name }).select('id'));
  await event(db, actor, 'RECORDING_ADDED', { lang: p.lang, phrase_id: p.id, speaker_id: sp.id, recording_id: rid }, { mime, durationMs: duration, sha256: checksum, source });
  return { id: rid, durationMs: duration, mime };
}

export async function validatePhrase(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.retired_at) fail(409, 'RETIRED', 'Cette phrase est retirée.');
  const rec = await q<Row | null>(db.from('native_voice_recordings').select('*').eq('id', id40(b.recordingId, 'Enregistrement')).eq('phrase_id', p.id).maybeSingle());
  if (!rec || rec.purged_at) fail(404, 'NOT_FOUND', 'Enregistrement introuvable ou effacé.');
  const err = validationError(b, { actorId: actor.id, phraseCreatedBy: p.created_by, recordingUploadedBy: rec!.uploaded_by }); if (err) fail(err.startsWith('Une autre personne') ? 403 : 400, err.startsWith('Une autre personne') ? 'FOUR_EYES' : 'INVALID_INPUT', err);
  await q(db.from('native_voice_validations').insert({ phrase_id: p.id, phrase_revision: p.revision, recording_id: rec!.id, decision: b.decision, audio_ok: b.audioOk, transcription_ok: b.transcriptionOk, translation_ok: b.translationOk, intent_ok: b.intentOk, reviewer_profile: b.reviewerProfile, comment: s(b.comment, 1000), reviewed_by: actor.id, reviewed_by_name: actor.name }).select('id'));
  await event(db, actor, `PHRASE_${b.decision}`, { lang: p.lang, phrase_id: p.id, recording_id: rec!.id }, { revision: p.revision, reviewerProfile: b.reviewerProfile });
  return { ok: true };
}

/** Écoutes d'aperçu par l'équipe dans Djeli, par phrase + enregistrement + révision. */
async function previewHeardSet(db: Db, code: string) {
  const rows = await readPages<Row>((a, z) => q<Row[]>(db.from('native_voice_events').select('phrase_id, details').eq('lang', code).eq('action', 'DJELI_PREVIEW_PLAYED').order('created_at', { ascending: false }).order('id').range(a, z)));
  return new Set(rows.map(r => `${r.phrase_id}:${r.details?.recordingId}:${r.details?.revision}`));
}
async function phraseContext(db: Db, p: Row) {
  const c = await corpus(db, p.lang);
  const speakers = new Map((c.speakers as SpeakerRow[]).map(x => [x.id, x]));
  const st = phraseStatus(p as PhraseRow, c.recordings as RecordingRow[], c.validations, speakers);
  const sp = st.recording ? (c.speakers as Row[]).find(x => x.id === st.recording!.speaker_id) : null;
  return { st, speakerHasEvidence: Boolean(sp?.evidence_path) };
}
/** Ouvre une voix validée aux clients (administration globale) pour l'enregistrement et la révision exacts écoutés en aperçu. */
export async function publishPhrase(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.retired_at) fail(409, 'RETIRED', 'Cette phrase est retirée.');
  const { st, speakerHasEvidence } = await phraseContext(db, p);
  const heard = st.recording ? (await previewHeardSet(db, p.lang)).has(`${p.id}:${st.recording.id}:${p.revision}`) : false;
  const err = publishError(p as PhraseRow, st, { global: scope.global, speakerHasEvidence, previewHeard: heard, confirm: b.confirmListened });
  if (err) fail(err.startsWith('Seule') ? 403 : 409, err.startsWith('Seule') ? 'FORBIDDEN' : 'NOT_READY', err);
  const rows = await q<Row[]>(db.from('native_voice_phrases').update({ audience: 'PUBLIC', published_recording_id: st.recording!.id, published_revision: p.revision, published_at: now(), published_by: actor.id, published_by_name: actor.name, updated_at: now() }).eq('id', p.id).eq('revision', p.revision).select('id'));
  if (!rows.length) fail(409, 'STALE', 'La phrase a changé entre-temps : recharge la page.');
  await event(db, actor, 'PHRASE_PUBLISHED', { lang: p.lang, phrase_id: p.id, recording_id: st.recording!.id }, { revision: p.revision });
  return { ok: true };
}
/** Remet une voix en aperçu équipe (immédiat ; toute personne du périmètre voix peut le faire). */
export async function unpublishPhrase(db: Db, scope: Scope, actor: Actor, phraseId: string, b: Row) {
  assertVoiceScope(scope);
  const p = await phraseRow(db, id40(phraseId, 'Phrase'));
  if (p.audience !== 'PUBLIC') fail(409, 'NOT_PUBLIC', 'Cette voix n’est pas ouverte aux clients.');
  const reason = s(b.reason, 500); if (reason.length < 3) fail(400, 'INVALID_INPUT', 'Indique le motif.');
  await q(db.from('native_voice_phrases').update({ audience: 'STAFF', updated_at: now() }).eq('id', p.id).select('id'));
  await event(db, actor, 'PHRASE_UNPUBLISHED', { lang: p.lang, phrase_id: p.id }, { reason });
  return { ok: true };
}

export async function importPhrases(db: Db, scope: Scope, actor: Actor, l: string, b: Row) {
  assertVoiceScope(scope);
  const code = lang(l);
  const format = b.format === 'json' || b.format === 'tsv' || b.format === 'csv' ? b.format : fail(400, 'INVALID_INPUT', 'Formats acceptés : CSV, TSV ou JSON.');
  if (typeof b.text !== 'string' || b.text.length > 500_000) fail(400, 'INVALID_FILE', 'Fichier vide ou trop gros (500 Ko au plus).');
  const existing = await q<Row[]>(db.from('native_voice_phrases').select('transcription').eq('lang', code).is('retired_at', null).limit(5000));
  const { parsePhraseImport } = await import('./voiceStudioIo');
  const r = parsePhraseImport(b.text as string, format as 'csv', code, existing.map(x => String(x.transcription)));
  if (b.dryRun === true || r.errors.some(e => e.line === 0)) return { created: 0, ...r, rows: r.rows.length };
  let created = 0;
  for (const row of r.rows) { await addPhrase(db, scope, actor, { ...row, lang: code }); created++; }
  await event(db, actor, 'PHRASES_IMPORTED', { lang: code }, { format, created, errors: r.errors.length, duplicates: r.duplicates.length });
  return { created, errors: r.errors, duplicates: r.duplicates, rows: r.rows.length };
}

export async function exportCorpus(db: Db, scope: Scope, actor: Actor, l: string) {
  assertVoiceScope(scope);
  const code = lang(l);
  const c = await corpus(db, code);
  const { exportEligible, corpusCsv } = await import('./voiceStudioIo');
  const speakers = new Map((c.speakers as Row[]).map(x => [x.id as string, x]));
  const items = []; const files: { name: string; path: string }[] = []; let excluded = 0;
  for (const p of c.phrases as Row[]) {
    if (p.retired_at) continue;
    const st = phraseStatus(p as PhraseRow, c.recordings as RecordingRow[], c.validations, speakers as unknown as Map<string, SpeakerRow>);
    const rec = st.recording as Row | null; if (!rec) continue;
    const sp = speakers.get(rec.speaker_id);
    if (!exportEligible(sp as never, st.state)) { excluded++; continue; }
    files.push({ name: `audio/${rec.id}.${rec.mime === 'audio/wav' ? 'wav' : 'mp3'}`, path: rec.storage_path as string });
    items.push({ recordingId: rec.id, lang: code, dialect: p.dialect ?? '', intent: p.intent, transcription: p.transcription, translationFr: p.translation_fr, speakerRef: String(sp!.id).slice(0, 8), durationMs: rec.duration_ms ?? null, mime: rec.mime, sha256: rec.sha256 ?? '', rightsType: sp!.rights_type ?? '' });
  }
  await event(db, actor, 'CORPUS_EXPORTED', { lang: code }, { count: items.length, excluded });
  // Liens courts créés seulement pour les voix autorisées, après le contrôle du périmètre.
  const audio = await Promise.all(files.map(async f => ({ name: f.name, url: await signedUrl(db, f.path) })));
  return { count: items.length, excluded, csv: corpusCsv(items), audio };
}

export async function signedUrl(db: Db, path: string) {
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error('signed url failed');
  return data.signedUrl;
}
/** Contenu servi directement après le contrôle du périmètre, sans lien réutilisable : un accès retiré cesse aussitôt.
 *  Réservé aux lectures d'équipe (enregistrements, preuves, clips, aperçus) ; seules les voix publiées gardent un lien signé. */
export async function inlineUrl(db: Db, path: string, mime: string) {
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error('download failed');
  const bytes = new Uint8Array(await data.arrayBuffer());
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(bin)}`;
}
export async function recordingAudio(db: Db, scope: Scope, recordingId: string) {
  assertVoiceScope(scope);
  const rec = await q<Row | null>(db.from('native_voice_recordings').select('storage_path, purged_at, mime').eq('id', id40(recordingId, 'Enregistrement')).maybeSingle());
  if (!rec || rec.purged_at) fail(404, 'NOT_FOUND', 'Enregistrement introuvable ou effacé.');
  return { url: await inlineUrl(db, rec!.storage_path, rec!.mime), mime: rec!.mime };
}
export async function evidenceFile(db: Db, scope: Scope, speakerId: string) {
  assertVoiceScope(scope);
  const sp = await speakerRow(db, id40(speakerId, 'Locuteur'));
  if (!sp.evidence_path) fail(404, 'NOT_FOUND', 'Aucune preuve enregistrée.');
  return { url: await inlineUrl(db, sp.evidence_path, sp.evidence_mime), mime: sp.evidence_mime };
}

/** Registre des moteurs : administration globale seulement ; activation refusée sans droits commerciaux vérifiés. */
export async function saveEngine(db: Db, scope: Scope, actor: Actor, b: Row) {
  if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
  const err = engineError(b); if (err) fail(400, 'INVALID_INPUT', err);
  const verified = b.commercialRightsVerified === true;
  const row = { lang: b.lang, kind: b.kind, provider: s(b.provider, 80), model: s(b.model, 120), endpoint_env: b.endpointEnv, key_env: b.keyEnv, licence: s(b.licence, 300), commercial_rights_verified: verified, rights_evidence: verified ? s(b.rightsEvidence, 1000) : '', verified_by: verified ? actor.id : null, verified_by_name: verified ? actor.name : '', verified_at: verified ? now() : null, enabled: b.enabled === true, updated_at: now() };
  const saved = await q<Row>(db.from('voice_engines').upsert(row, { onConflict: 'lang,kind,provider,model' }).select('id').single());
  await event(db, actor, row.enabled ? 'ENGINE_ENABLED' : 'ENGINE_SAVED', { lang: row.lang }, { kind: row.kind, provider: row.provider, model: row.model, rightsVerified: verified });
  return { id: saved.id as string };
}

// ——— Lecture côté Djeli (utilisateurs connectés) : seulement les phrases validées et autorisées ———
/** staffPreview : l'appelant est un administrateur CI ou global (vérifié par l'appelant) ; il entend aussi les voix en aperçu. */
export async function djeliCatalog(db: Db, l: string, has = envPresent, staffPreview = false) {
  if (!isNativeLang(l)) return { lang: l, caps: { asr: false, tts: false, clips: 0 }, phrases: [] as CatalogPhrase[] };
  const [c, engines] = await Promise.all([corpus(db, l), q<EngineRow[]>(db.from('voice_engines').select('*').eq('lang', l).limit(50))]);
  const speakers = new Map((c.speakers as SpeakerRow[]).map(x => [x.id, x]));
  const phrases: CatalogPhrase[] = [];
  for (const p of c.phrases as Row[]) {
    const st = phraseStatus(p as PhraseRow, c.recordings as RecordingRow[], c.validations, speakers);
    const exposure = phraseExposure(p as PhraseRow, st);
    if (st.recording && (exposure === 'PUBLIC' || (staffPreview && exposure === 'STAFF_PREVIEW'))) phrases.push({ id: p.id, intent: p.intent, role: p.role, dialect: p.dialect, transcription: p.transcription, translationFr: p.translation_fr, recordingId: st.recording.id, preview: exposure !== 'PUBLIC' });
  }
  const { activeEngine } = await import('./nativeVoice');
  return { lang: l, caps: { asr: Boolean(activeEngine(engines, l, 'ASR', has)), tts: Boolean(activeEngine(engines, l, 'TTS', has)), clips: phrases.length }, phrases };
}
export interface CatalogPhrase { id: string; intent: string; role: 'DJELI' | 'USER'; dialect: string; transcription: string; translationFr: string; recordingId: string; preview: boolean }
/** Adresse temporaire d'une phrase validée et autorisée (jamais d'un brouillon ou d'un consentement retiré). */
export async function djeliClip(db: Db, phraseId: string, staff: Actor | null = null) {
  const p = await q<Row | null>(db.from('native_voice_phrases').select('*').eq('id', id40(phraseId, 'Phrase')).maybeSingle());
  if (!p) return null;
  const c = await corpus(db, p.lang);
  const st = phraseStatus(p as PhraseRow, c.recordings as RecordingRow[], c.validations, new Map((c.speakers as SpeakerRow[]).map(x => [x.id, x])));
  const exposure = phraseExposure(p as PhraseRow, st);
  if (!st.recording || exposure === 'NONE' || (exposure === 'STAFF_PREVIEW' && !staff)) return null;
  const rec = (c.recordings as Row[]).find(r => r.id === st.recording!.id);
  // Trace de l'écoute d'aperçu : étape « Écoutée dans Djeli » du parcours de test, liée au son et à la révision exacts.
  if (exposure === 'STAFF_PREVIEW' && staff) await event(db, staff, 'DJELI_PREVIEW_PLAYED', { lang: p.lang, phrase_id: p.id, recording_id: rec.id }, { recordingId: rec.id, revision: p.revision });
  const preview = exposure === 'STAFF_PREVIEW';
  // Son embarqué dans la réponse, jamais un lien de stockage réutilisable : un extrait retiré n'est plus servible dès son retrait.
  return { url: await inlineUrl(db, rec.storage_path, rec.mime as string), mime: rec.mime as string, preview };
}

/** Routeur des appels engine `admin/native-voices/...`. */
export async function nativeVoiceAdmin(db: Db, scope: Scope, actor: Actor, method: string, parts: string[], body: unknown) {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Row;
  const [a, x, y] = parts;
  if (method === 'GET' && !a) return overview(db, scope);
  if (method === 'GET' && a === 'library' && x) return library(db, scope, x);
  if (method === 'GET' && a === 'export' && x) return exportCorpus(db, scope, actor, x);
  if (method === 'POST' && a === 'import' && x) return importPhrases(db, scope, actor, x, b);
  if (method === 'GET' && a === 'recordings' && x && y === 'audio') return recordingAudio(db, scope, x);
  if (method === 'GET' && a === 'speakers' && x && y === 'evidence') return evidenceFile(db, scope, x);
  if (method === 'POST' && a === 'speakers' && !x) return addSpeaker(db, scope, actor, b);
  if (method === 'POST' && a === 'speakers' && x && y === 'evidence') return attachEvidence(db, scope, actor, x, b);
  if (method === 'POST' && a === 'speakers' && x && y === 'withdraw') return withdrawSpeaker(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && !x) return addPhrase(db, scope, actor, b);
  if (method === 'POST' && a === 'phrases' && x && !y) return updatePhrase(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && x && y === 'retire') return retirePhrase(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && x && y === 'recordings') return addRecording(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && x && y === 'validate') return validatePhrase(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && x && y === 'publish') return publishPhrase(db, scope, actor, x, b);
  if (method === 'POST' && a === 'phrases' && x && y === 'unpublish') return unpublishPhrase(db, scope, actor, x, b);
  if (method === 'GET' && a === 'candidates' && x) return listCandidates(db, scope, x);
  if (method === 'POST' && a === 'candidates' && x && !y) return addCandidate(db, scope, actor, x, b);
  if (method === 'POST' && a === 'candidates' && x && y === 'step') return moveCandidate(db, scope, actor, x, b);
  if (method === 'POST' && a === 'engines') return saveEngine(db, scope, actor, b);
  if (a === 'corpus') { const { voiceCorpusAdmin } = await import('./voiceCorpus.server'); return voiceCorpusAdmin(db, scope, actor, method, parts.slice(1), body); }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Recrutement : candidats locuteurs. Aucun effet sur la disponibilité de la langue pour les clients. */
export async function listCandidates(db: Db, scope: Scope, l: string) {
  assertVoiceScope(scope);
  if (!isNativeLang(l)) fail(400, 'INVALID_INPUT', 'Langue non prise en charge.');
  const rows = await q<Row[]>(db.from('native_voice_candidates').select('id, created_at, updated_at, pseudonym, dialect, region, contact, source, status, notes, speaker_id, created_by_name').eq('lang', l).order('created_at', { ascending: false }).limit(200));
  return { candidates: rows.map(r => ({ id: r.id, createdAt: r.created_at, updatedAt: r.updated_at, pseudonym: r.pseudonym, dialect: r.dialect, region: r.region, contact: r.contact ?? '', source: r.source, status: r.status, notes: r.notes, speakerId: r.speaker_id, createdByName: r.created_by_name })) };
}
export async function addCandidate(db: Db, scope: Scope, actor: Actor, l: string, b: Row) {
  assertVoiceScope(scope);
  if (!isNativeLang(l)) fail(400, 'INVALID_INPUT', 'Langue non prise en charge.');
  const err = candidateError(b); if (err) fail(400, 'INVALID_INPUT', err);
  const row = await q<Row>(db.from('native_voice_candidates').insert({ lang: l, pseudonym: s(b.pseudonym, 80), dialect: s(b.dialect, 80), region: s(b.region, 80), contact: s(b.contact, 120) || null, source: s(b.source, 120), notes: s(b.notes, 1000), created_by: actor.id, created_by_name: actor.name }).select('id').single());
  await event(db, actor, 'CANDIDATE_ADDED', { lang: l }, { candidateId: row.id });
  return { id: row.id as string };
}
export async function moveCandidate(db: Db, scope: Scope, actor: Actor, id: string, b: Row) {
  assertVoiceScope(scope);
  const c = await q<Row | null>(db.from('native_voice_candidates').select('*').eq('id', id40(id, 'Candidat')).maybeSingle());
  if (!c) fail(404, 'NOT_FOUND', 'Candidat introuvable.');
  let speaker = null;
  if (b.to === 'SIGNED') {
    const sp = b.speakerId ? await q<Row | null>(db.from('native_voice_speakers').select('*').eq('id', id40(b.speakerId, 'Locuteur')).maybeSingle()) : null;
    speaker = sp ? { lang: sp.lang, withdrawnAt: sp.withdrawn_at, consentRecord: sp.consent_record, consentStore: sp.consent_store, hasEvidence: !!sp.evidence_path } : null;
  }
  const err = transitionError(c!.status, String(b.to), c!.lang, speaker, { nativeSinceChildhood: b.nativeSinceChildhood, adult: b.adult });
  if (err) fail(409, 'INVALID_STEP', err);
  const note = s(b.note, 500);
  await q(db.from('native_voice_candidates').update({ status: b.to, speaker_id: b.to === 'SIGNED' ? b.speakerId : c!.speaker_id, notes: note ? `${c!.notes ? c!.notes + '\n' : ''}${note}`.slice(0, 1000) : c!.notes }).eq('id', c!.id).eq('status', c!.status).select('id'));
  await event(db, actor, 'CANDIDATE_STEP', { lang: c!.lang, speaker_id: b.to === 'SIGNED' ? b.speakerId : undefined }, { candidateId: c!.id, from: c!.status, to: b.to });
  return { ok: true };
}
