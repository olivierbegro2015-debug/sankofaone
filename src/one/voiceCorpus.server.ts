// Import et sélection des corpus vocaux sous licence libre (Common Voice CC0), back-office seulement.
// Un clip importé reste hors de Djeli : seule la sélection par un locuteur natif le fait entrer dans la
// bibliothèque, où la validation à quatre yeux, l'aperçu équipe puis la publication s'appliquent comme pour les autres voix.
import type { SupabaseClient } from '@supabase/supabase-js';
import { AUDIO_MAX_MS, AUDIO_MIN_MS, audioKind, NATIVE_COUNTRY } from './nativeVoice';
import { CORPUS_CLIP_MAX_BYTES, CORPUS_LICENCE, CORPUS_VERSION_RE, clipState, corpusImportError, corpusReviewError, isCorpusLang } from './voiceCorpus';
import { assertVoiceScope, BUCKET, NativeVoiceError, signedUrl, type Actor, type Scope } from './nativeVoice.server';

type Db = SupabaseClient<any>;
type Row = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows
const fail = (status: number, code: string, message: string): never => { throw new NativeVoiceError(status, code, message); };
async function q<T = Row>(p: PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw Object.assign(new Error(`voice corpus db: ${error.code ?? error.message}`), { pgCode: error.code });
  return data as T;
}
const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
async function sha256(b: Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as Uint8Array<ArrayBuffer>)), x => x.toString(16).padStart(2, '0')).join(''); }
/** Référence stable et non réversible du contributeur (empreinte de l'identifiant déjà anonyme de Common Voice). */
export async function contributorRef(clientId: string) { return (await sha256(new TextEncoder().encode(`common-voice:${clientId}`))).slice(0, 16); }
function decodeBase64(v: unknown, max: number): Uint8Array {
  if (typeof v !== 'string' || v.length > Math.ceil(max / 3) * 4 || v.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(v)) fail(400, 'INVALID_FILE', 'Fichier invalide ou trop volumineux.');
  const bin = atob(v as string); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  if (!out.length || out.length > max) fail(400, 'INVALID_FILE', 'Fichier vide ou trop volumineux.');
  return out;
}
const uuid = (v: unknown, label: string) => { if (typeof v !== 'string' || !/^[0-9a-f-]{36}$/i.test(v)) fail(400, 'INVALID_INPUT', `${label} invalide.`); return v as string; };
async function event(db: Db, actor: Actor, action: string, ids: { lang?: string; phrase_id?: string; speaker_id?: string; recording_id?: string }, details: Record<string, unknown> = {}) {
  await q(db.from('native_voice_events').insert({ ...ids, action, actor_id: actor.id, actor_name: actor.name, details }));
}
const corpusLang = (v: unknown) => { if (!isCorpusLang(v)) fail(400, 'INVALID_INPUT', 'Langue de corpus non prise en charge.'); return v as string; };

async function licenceFor(db: Db, lang: string, version: string) {
  const rows = await q<Row[]>(db.from('native_voice_events').select('details').eq('lang', lang).eq('action', 'CORPUS_LICENCE_RECORDED').limit(50));
  return rows.map(r => r.details).find((d: Row) => d?.corpusVersion === version) as { path: string; sha256: string; corpusVersion: string } | undefined;
}

/** Fiche descriptive (README) du corpus conservée comme preuve de la licence, une fois par version. */
export async function recordLicence(db: Db, scope: Scope, actor: Actor, b: Row) {
  assertVoiceScope(scope);
  const lang = corpusLang(b.lang);
  const version = String(b.corpusVersion ?? '');
  if (!CORPUS_VERSION_RE.test(version)) fail(400, 'INVALID_INPUT', 'Version du corpus invalide.');
  if (b.licenceConfirmed !== true || b.noReidentification !== true) fail(400, 'INVALID_INPUT', 'Confirme la licence CC0 et l’engagement de ne pas identifier les locuteurs.');
  const text = typeof b.readmeText === 'string' ? b.readmeText : '';
  if (text.length < 200 || text.length > 200_000 || !text.includes(version) || !/CC-?0/i.test(text) || !/not to determine the identity of speakers/i.test(text)) fail(400, 'INVALID_FILE', 'Joins le fichier README.md du corpus : il doit indiquer cette version, la licence CC0 et l’engagement de ne pas identifier les locuteurs.');
  const existing = await licenceFor(db, lang, version);
  if (existing) return { ...existing, already: true };
  const bytes = new TextEncoder().encode(text);
  const path = `corpus/${lang}/${version}/README.md`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: 'text/markdown', upsert: false });
  if (up.error && !/exists/i.test(up.error.message)) throw new Error('licence upload failed');
  const details = { path, sha256: await sha256(bytes), corpusVersion: version, licence: CORPUS_LICENCE };
  await event(db, actor, 'CORPUS_LICENCE_RECORDED', { lang }, details);
  return { ...details, already: false };
}

/** Import d'un clip : contrôlé ligne par ligne, idempotent (même version + même fichier = déjà importé). */
export async function importClip(db: Db, scope: Scope, actor: Actor, b: Row) {
  assertVoiceScope(scope);
  const err = corpusImportError(b); if (err) fail(400, 'INVALID_INPUT', err);
  const lang = String(b.lang), version = String(b.corpusVersion), path = String(b.path);
  if (!(await licenceFor(db, lang, version))) fail(409, 'LICENCE_MISSING', 'Enregistre d’abord la fiche de licence (README.md) de ce corpus.');
  const dup = await q<Row | null>(db.from('native_voice_corpus_clips').select('id').eq('corpus_version', version).eq('source_path', path).maybeSingle());
  if (dup) return { id: dup.id as string, duplicate: true };
  const bytes = decodeBase64(b.contentBase64, CORPUS_CLIP_MAX_BYTES);
  if (audioKind(bytes) !== 'audio/mpeg') fail(400, 'INVALID_FILE', 'Les clips Common Voice doivent être des fichiers MP3.');
  const declared = typeof b.durationMs === 'number' && Number.isFinite(b.durationMs) ? Math.round(b.durationMs) : null;
  if (declared !== null && (declared < AUDIO_MIN_MS || declared > AUDIO_MAX_MS)) fail(400, 'INVALID_FILE', 'Le clip doit durer entre 0,3 et 60 secondes.');
  const storage = `corpus/${lang}/${version}/clips/${path}`;
  const up = await db.storage.from(BUCKET).upload(storage, bytes, { contentType: 'audio/mpeg', upsert: false });
  if (up.error && !/exists/i.test(up.error.message)) throw new Error('corpus upload failed');
  const row = await q<Row>(db.from('native_voice_corpus_clips').insert({
    lang, source: 'COMMON_VOICE', corpus_version: version, licence: CORPUS_LICENCE, source_path: path, source_sentence_id: String(b.sentenceId), sentence: s(b.sentence, 500),
    contributor_ref: await contributorRef(String(b.clientId)), age_bracket: String(b.age), up_votes: Number(b.upVotes), down_votes: Number(b.downVotes),
    storage_path: storage, mime: 'audio/mpeg', size_bytes: bytes.length, duration_ms: declared, sha256: await sha256(bytes), imported_by: actor.id, imported_by_name: actor.name,
  }).select('id').single());
  await event(db, actor, 'CORPUS_CLIP_IMPORTED', { lang }, { clipId: row.id, corpusVersion: version, path });
  return { id: row.id as string, duplicate: false };
}

export async function corpusOverview(db: Db, scope: Scope, l: string) {
  assertVoiceScope(scope);
  const lang = corpusLang(l);
  const [clips, licences] = await Promise.all([
    q<Row[]>(db.from('native_voice_corpus_clips').select('id, created_at, corpus_version, licence, source_path, sentence, contributor_ref, age_bracket, up_votes, down_votes, duration_ms, imported_by, imported_by_name').eq('lang', lang).order('source_path').limit(2000)),
    q<Row[]>(db.from('native_voice_events').select('details, created_at, actor_name').eq('lang', lang).eq('action', 'CORPUS_LICENCE_RECORDED').limit(50)),
  ]);
  const ids = clips.map(c => c.id);
  const reviews = ids.length ? await q<Row[]>(db.from('native_voice_corpus_reviews').select('*').in('clip_id', ids).order('created_at', { ascending: false }).limit(5000)) : [];
  const items = clips.map(c => {
    const mine = reviews.filter(r => r.clip_id === c.id);
    const last = mine.find(r => r.decision === 'SELECTED') ?? mine[0] ?? null;
    return { id: c.id, corpusVersion: c.corpus_version, sourcePath: c.source_path, sentence: c.sentence, contributor: String(c.contributor_ref).slice(0, 8), age: c.age_bracket, upVotes: c.up_votes, downVotes: c.down_votes, durationMs: c.duration_ms, importedBy: c.imported_by, importedByName: c.imported_by_name, createdAt: c.created_at,
      state: clipState(mine), review: last ? { decision: last.decision, intent: last.intent, role: last.role, translationFr: last.translation_fr, comment: last.comment, reviewedByName: last.reviewed_by_name, createdAt: last.created_at, phraseId: last.phrase_id } : null };
  });
  const count = (st: string) => items.filter(i => i.state === st).length;
  return { lang, licences: licences.map(r => ({ ...r.details, recordedAt: r.created_at, recordedBy: r.actor_name })), counts: { total: items.length, toReview: count('TO_REVIEW'), selected: count('SELECTED'), discarded: count('DISCARDED'), contributors: new Set(clips.map(c => c.contributor_ref)).size }, clips: items };
}

/** Écoute d'un clip importé : back-office seulement (jamais par Djeli). */
export async function clipAudio(db: Db, scope: Scope, clipId: string) {
  assertVoiceScope(scope);
  const c = await q<Row | null>(db.from('native_voice_corpus_clips').select('storage_path, mime').eq('id', uuid(clipId, 'Clip')).maybeSingle());
  if (!c) fail(404, 'NOT_FOUND', 'Clip introuvable.');
  return { url: await signedUrl(db, c!.storage_path), mime: c!.mime as string };
}

/** Sélection et traduction par un locuteur natif ; un clip gardé devient une phrase de la bibliothèque, à valider par une autre personne. */
export async function reviewClip(db: Db, scope: Scope, actor: Actor, clipId: string, b: Row) {
  assertVoiceScope(scope);
  const clip = await q<Row | null>(db.from('native_voice_corpus_clips').select('*').eq('id', uuid(clipId, 'Clip')).maybeSingle());
  if (!clip) fail(404, 'NOT_FOUND', 'Clip introuvable.');
  const err = corpusReviewError(b, { actorId: actor.id, importedBy: clip!.imported_by }); if (err) fail(err.startsWith('La personne qui a importé') ? 403 : 400, err.startsWith('La personne qui a importé') ? 'FOUR_EYES' : 'INVALID_INPUT', err);
  const selected = await q<Row | null>(db.from('native_voice_corpus_reviews').select('id').eq('clip_id', clip!.id).eq('decision', 'SELECTED').maybeSingle());
  if (selected) fail(409, 'ALREADY_SELECTED', 'Ce clip est déjà gardé et traduit : sa suite se fait dans la bibliothèque.');
  const base = { clip_id: clip!.id, decision: b.decision, audio_matches_text: b.audioMatchesText, comment: s(b.comment, 1000), reviewer_profile: 'LOCUTEUR_NATIF', native_declared: true, reviewed_by: actor.id, reviewed_by_name: actor.name, dialect: s(b.dialect, 80) };
  if (b.decision === 'DISCARDED') {
    await q(db.from('native_voice_corpus_reviews').insert(base).select('id'));
    await event(db, actor, 'CORPUS_CLIP_DISCARDED', { lang: clip!.lang }, { clipId: clip!.id });
    return { ok: true, phraseId: null };
  }
  const speakerId = await corpusSpeaker(db, clip!);
  const phrase = await q<Row>(db.from('native_voice_phrases').insert({ lang: clip!.lang, country: NATIVE_COUNTRY, intent: b.intent, role: b.role, dialect: s(b.dialect, 80), transcription: clip!.sentence, translation_fr: s(b.translationFr, 500), notes: `Corpus ${clip!.corpus_version} (CC0) · ${clip!.source_path}`, created_by: actor.id, created_by_name: actor.name, source_clip_id: clip!.id }).select('id, revision').single());
  // Copie du son : la bibliothèque garde son propre fichier, le clip importé reste intact.
  const dl = await db.storage.from(BUCKET).download(clip!.storage_path);
  if (dl.error || !dl.data) throw new Error('corpus download failed');
  const bytes = new Uint8Array(await dl.data.arrayBuffer());
  if ((await sha256(bytes)) !== clip!.sha256) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du clip a échoué.');
  const rid = crypto.randomUUID();
  const path = `${clip!.lang}/${phrase.id}/${rid}.mp3`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: 'audio/mpeg', upsert: false });
  if (up.error) throw new Error('voice upload failed');
  await q(db.from('native_voice_recordings').insert({ id: rid, phrase_id: phrase.id, phrase_revision: phrase.revision, speaker_id: speakerId, lang: clip!.lang, storage_path: path, mime: 'audio/mpeg', size_bytes: bytes.length, duration_ms: clip!.duration_ms, sha256: clip!.sha256, source: 'CORPUS', uploaded_by: clip!.imported_by, uploaded_by_name: clip!.imported_by_name, source_clip_id: clip!.id }).select('id'));
  await q(db.from('native_voice_corpus_reviews').insert({ ...base, intent: b.intent, role: b.role, translation_fr: s(b.translationFr, 500), phrase_id: phrase.id }).select('id'));
  await event(db, actor, 'CORPUS_CLIP_SELECTED', { lang: clip!.lang, phrase_id: phrase.id, speaker_id: speakerId, recording_id: rid }, { clipId: clip!.id, intent: b.intent });
  return { ok: true, phraseId: phrase.id as string };
}

/** Le contributeur du corpus, sous la licence publique : aucune identité, une fiche par empreinte anonyme. */
async function corpusSpeaker(db: Db, clip: Row): Promise<string> {
  const found = await q<Row | null>(db.from('native_voice_speakers').select('id').eq('lang', clip.lang).eq('corpus_contributor_ref', clip.contributor_ref).maybeSingle());
  if (found) return found.id as string;
  const licence = await licenceFor(db, clip.lang, clip.corpus_version);
  if (!licence) fail(409, 'LICENCE_MISSING', 'La fiche de licence du corpus est introuvable.');
  const released = /(\d{4}-\d{2}-\d{2})$/.exec(clip.corpus_version)?.[1] ?? new Date().toISOString().slice(0, 10);
  try {
    const row = await q<Row>(db.from('native_voice_speakers').insert({
      lang: clip.lang, country: NATIVE_COUNTRY, pseudonym: `Contributeur Common Voice ${String(clip.contributor_ref).slice(0, 8)}`, dialect: '', region: '', adult_declared: true,
      consent_version: `${CORPUS_LICENCE} · ${clip.corpus_version}`, consent_date: released, consent_method: 'PUBLIC_LICENCE',
      consent_record: true, consent_store: true, consent_play_app: true, consent_whatsapp: true, consent_commercial: true, consent_training: true,
      rights_type: 'CC0', rights_holder: 'Domaine public (CC0) — Mozilla Common Voice', remuneration: '',
      evidence_path: licence!.path, evidence_sha256: licence!.sha256, evidence_mime: 'text/markdown',
      collected_by: clip.imported_by, collected_by_name: clip.imported_by_name, corpus_contributor_ref: clip.contributor_ref,
    }).select('id').single());
    return row.id as string;
  } catch (e) {
    if ((e as { pgCode?: string }).pgCode !== '23505') throw e;
    const again = await q<Row>(db.from('native_voice_speakers').select('id').eq('lang', clip.lang).eq('corpus_contributor_ref', clip.contributor_ref).single());
    return again.id as string;
  }
}

export async function voiceCorpusAdmin(db: Db, scope: Scope, actor: Actor, method: string, parts: string[], body: unknown) {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Row;
  const [x, y, z] = parts;
  if (method === 'GET' && x && !y) return corpusOverview(db, scope, x);
  if (method === 'GET' && x === 'clips' && y && z === 'audio') return clipAudio(db, scope, y);
  if (method === 'POST' && x === 'licence') return recordLicence(db, scope, actor, b);
  if (method === 'POST' && x === 'clips' && !y) return importClip(db, scope, actor, b);
  if (method === 'POST' && x === 'clips' && y && z === 'review') return reviewClip(db, scope, actor, y, b);
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
