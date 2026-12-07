// Voix natives de Djeli — règles pures, partagées par le back-office, Djeli, le serveur et les tests.
// Aucune voix n'est fabriquée : seules des phrases enregistrées par des locuteurs consentants,
// validées par une autre personne locutrice ou linguiste, sont jouées.
export const NATIVE_VOICE_VERSION = 'VOIX-NATIVES-2026-11-14';
export const CONSENT_TEXT_VERSION = 'CONSENT-VOIX-2026-11-14';

export const NATIVE_LANGS = [
  { code: 'emk', name: 'Malinké' },
  { code: 'sef', name: 'Sénoufo' },
  { code: 'bet', name: 'Bété' },
  { code: 'any', name: 'Agni' },
  { code: 'bci', name: 'Baoulé' },
  { code: 'dyu', name: 'Dioula' },
] as const;
export type NativeLang = (typeof NATIVE_LANGS)[number]['code'];
export const NATIVE_COUNTRY = 'CI';
export const isNativeLang = (l: string | undefined | null): l is NativeLang => NATIVE_LANGS.some(x => x.code === l);
export const nativeLangName = (l: string) => NATIVE_LANGS.find(x => x.code === l)?.name ?? l;

/** Intentions entrepreneuriales auxquelles chaque phrase est rattachée. */
export const VOICE_INTENTS = [
  { id: 'greeting', label: 'Saluer et accueillir' },
  { id: 'ask_need', label: 'Demander le besoin' },
  { id: 'create_business', label: 'Créer mon entreprise' },
  { id: 'choose_form', label: 'Choisir la forme juridique' },
  { id: 'id_document', label: 'Pièce d’identité (CNI ou passeport)' },
  { id: 'fees', label: 'Coût de la formalisation' },
  { id: 'delay', label: 'Délai de traitement' },
  { id: 'follow_dossier', label: 'Suivre mon dossier' },
  { id: 'invoice', label: 'Faire une facture ou un devis' },
  { id: 'tax_deadline', label: 'Échéances fiscales' },
  { id: 'contract', label: 'Contrat ou bail' },
  { id: 'financing', label: 'Trouver un financement' },
  { id: 'subscription', label: 'Abonnement SANKOFA ONE' },
  { id: 'expert', label: 'Parler à un conseiller' },
  { id: 'confirm_values', label: 'Confirmer un montant ou une date' },
  { id: 'not_understood', label: 'Je n’ai pas compris, répète' },
  { id: 'goodbye', label: 'Remercier et conclure' },
] as const;
export type VoiceIntent = (typeof VOICE_INTENTS)[number]['id'];
export const isVoiceIntent = (v: unknown): v is VoiceIntent => VOICE_INTENTS.some(i => i.id === v);
export const intentLabel = (id: string) => VOICE_INTENTS.find(i => i.id === id)?.label ?? id;

export const PHRASE_ROLES = { DJELI: 'Djeli parle', USER: 'Le client dit' } as const;
export type PhraseRole = keyof typeof PHRASE_ROLES;
export const RIGHTS_TYPES = { CESSION: 'Cession des droits', LICENCE_NON_EXCLUSIVE: 'Licence non exclusive', LICENCE_EXCLUSIVE: 'Licence exclusive' } as const;
export const CONSENT_METHODS = { FORM_SIGNED: 'Formulaire signé', ORAL_RECORDED: 'Consentement oral enregistré' } as const;
/** Libellés d'affichage, y compris les contributeurs d'un corpus public (jamais saisissables à la main). */
export const CONSENT_METHOD_LABEL: Record<string, string> = { ...CONSENT_METHODS, PUBLIC_LICENCE: 'Licence publique du corpus (CC0)' };
export const RIGHTS_LABEL: Record<string, string> = { ...RIGHTS_TYPES, CC0: 'Domaine public (CC0)' };
export const REVIEWER_PROFILES = { LOCUTEUR_NATIF: 'Locuteur natif', LINGUISTE: 'Linguiste' } as const;
export const VALIDATION_DECISIONS = { APPROVED: 'Validée', CHANGES_REQUESTED: 'À corriger', REJECTED: 'Refusée' } as const;
export type ValidationDecision = keyof typeof VALIDATION_DECISIONS;

export const AUDIO_MAX_BYTES = 5 * 1024 * 1024;
export const AUDIO_MIN_MS = 300;
export const AUDIO_MAX_MS = 60_000;
export const EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;
/** Formats acceptés par WhatsApp pour un message audio (le WAV n'en fait pas partie). */
export const WHATSAPP_AUDIO_MIMES = ['audio/mpeg', 'audio/ogg', 'audio/aac', 'audio/mp4', 'audio/amr'];

// ——— Fichiers ———
export type AudioKind = 'audio/wav' | 'audio/mpeg';
/** Reconnaît le format par ses premiers octets, jamais par l'extension ou le type annoncé. */
export function audioKind(b: Uint8Array): AudioKind | null {
  if (b.length >= 12 && str(b, 0, 4) === 'RIFF' && str(b, 8, 4) === 'WAVE') return 'audio/wav';
  if (b.length >= 3 && str(b, 0, 3) === 'ID3') return 'audio/mpeg';
  if (b.length >= 2 && b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
}
export function evidenceKind(b: Uint8Array): string | null {
  if (b.length >= 4 && str(b, 0, 4) === '%PDF') return 'application/pdf';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b[0] === 0x89 && str(b, 1, 3) === 'PNG') return 'image/png';
  return audioKind(b);
}
const str = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
/** Durée d'un WAV PCM lue dans son en-tête (null si l'en-tête est illisible). */
export function wavDurationMs(b: Uint8Array): number | null {
  if (audioKind(b) !== 'audio/wav') return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 12, byteRate = 0;
  while (o + 8 <= b.length) {
    const id = str(b, o, 4); const size = v.getUint32(o + 4, true);
    if (id === 'fmt ' && o + 16 <= b.length) byteRate = v.getUint32(o + 16, true);
    if (id === 'data') return byteRate ? Math.round((Math.min(size, b.length - o - 8) / byteRate) * 1000) : null;
    o += 8 + size + (size % 2);
  }
  return null;
}

// ——— Saisies ———
const txt = (v: unknown, max: number, min = 1) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const opt = (v: unknown, max: number) => v === undefined || v === null || v === '' || txt(v, max);

export interface SpeakerInput { lang: unknown; pseudonym: unknown; dialect?: unknown; region?: unknown; adult: unknown; consentDate: unknown; consentMethod: unknown; consentRecord: unknown; consentStore: unknown; consentPlayApp: unknown; consentWhatsapp: unknown; consentCommercial: unknown; consentTraining: unknown; rightsType: unknown; rightsHolder: unknown; remuneration?: unknown; consentRead: unknown }
export function speakerError(s: SpeakerInput, today = new Date().toISOString().slice(0, 10)): string | null {
  if (!isNativeLang(String(s.lang))) return 'Langue non prise en charge.';
  if (!txt(s.pseudonym, 80, 2)) return 'Indique un pseudonyme de 2 à 80 caractères (pas forcément le vrai nom).';
  if (!opt(s.dialect, 80) || !opt(s.region, 80)) return 'Variante ou région trop longue.';
  if (s.adult !== true) return 'Seule une personne majeure peut être enregistrée.';
  if (s.consentRead !== true) return 'Confirme que le texte du consentement a été lu ou expliqué au locuteur dans sa langue.';
  if (typeof s.consentDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.consentDate) || s.consentDate > today || s.consentDate < '2020-01-01') return 'Date du consentement invalide.';
  if (!(String(s.consentMethod) in CONSENT_METHODS)) return 'Indique comment le consentement a été recueilli.';
  if (s.consentRecord !== true || s.consentStore !== true) return 'Sans accord pour enregistrer et conserver la voix, aucun enregistrement n’est possible.';
  for (const k of ['consentPlayApp', 'consentWhatsapp', 'consentCommercial', 'consentTraining'] as const) if (typeof s[k] !== 'boolean') return 'Chaque autorisation doit être cochée ou décochée.';
  if (!(String(s.rightsType) in RIGHTS_TYPES)) return 'Indique le type de droits d’exploitation.';
  if (!txt(s.rightsHolder, 160, 2)) return 'Indique le titulaire des droits.';
  if (!opt(s.remuneration, 300)) return 'Rémunération : 300 caractères au plus.';
  return null;
}

export interface PhraseInput { lang: unknown; intent: unknown; role: unknown; dialect?: unknown; transcription: unknown; translationFr: unknown; notes?: unknown }
export function phraseError(p: PhraseInput): string | null {
  if (!isNativeLang(String(p.lang))) return 'Langue non prise en charge.';
  if (!isVoiceIntent(p.intent)) return 'Choisis une intention.';
  if (!(String(p.role) in PHRASE_ROLES)) return 'Indique qui prononce la phrase.';
  if (!opt(p.dialect, 80)) return 'Variante : 80 caractères au plus.';
  if (!txt(p.transcription, 500)) return 'La transcription dans la langue est obligatoire (500 caractères au plus).';
  if (!txt(p.translationFr, 500)) return 'La traduction française est obligatoire (500 caractères au plus).';
  if (!opt(p.notes, 1000)) return 'Notes : 1000 caractères au plus.';
  return null;
}

export interface ValidationInput { decision: unknown; reviewerProfile: unknown; comment: unknown; audioOk: unknown; transcriptionOk: unknown; translationOk: unknown; intentOk: unknown }
/** Quatre yeux : la personne qui valide n'a ni créé la phrase ni déposé l'enregistrement. */
export function validationError(v: ValidationInput, ctx: { actorId: string; phraseCreatedBy: string; recordingUploadedBy: string }): string | null {
  if (!(String(v.decision) in VALIDATION_DECISIONS)) return 'Décision invalide.';
  if (!(String(v.reviewerProfile) in REVIEWER_PROFILES)) return 'Indique si tu valides comme locuteur natif ou linguiste.';
  if (!txt(v.comment, 1000, 3)) return 'Le commentaire est obligatoire (3 à 1000 caractères).';
  for (const k of ['audioOk', 'transcriptionOk', 'translationOk', 'intentOk'] as const) if (typeof v[k] !== 'boolean') return 'Chaque contrôle doit être coché ou décoché.';
  if (v.decision === 'APPROVED' && !(v.audioOk && v.transcriptionOk && v.translationOk && v.intentOk)) return 'Pour valider, l’audio, la transcription, la traduction et l’intention doivent être conformes.';
  if (ctx.actorId === ctx.phraseCreatedBy || ctx.actorId === ctx.recordingUploadedBy) return 'Une autre personne que celle qui a saisi la phrase ou déposé l’enregistrement doit valider.';
  return null;
}

// ——— État d'une phrase ———
export interface SpeakerRow { id: string; consent_play_app: boolean; consent_whatsapp: boolean; consent_commercial: boolean; withdrawn_at: string | null }
export interface PhraseRow { id: string; lang: string; intent: string; role: PhraseRole; revision: number; retired_at: string | null; created_by: string; audience?: 'STAFF' | 'PUBLIC' | null; published_recording_id?: string | null; published_revision?: number | null }
export interface RecordingRow { id: string; phrase_id: string; speaker_id: string; mime: string; created_at: string; purged_at: string | null; uploaded_by: string }
export interface ValidationRow { phrase_id: string; phrase_revision: number; recording_id: string; decision: ValidationDecision; created_at: string }
export type PhraseState = 'RETIRED' | 'NO_AUDIO' | 'CONSENT_WITHDRAWN' | 'TO_VALIDATE' | 'CHANGES_REQUESTED' | 'REJECTED' | 'VALIDATED';
export const PHRASE_STATE_LABEL: Record<PhraseState, string> = { RETIRED: 'Retirée', NO_AUDIO: 'Enregistrement à faire', CONSENT_WITHDRAWN: 'Consentement retiré', TO_VALIDATE: 'Validation requise', CHANGES_REQUESTED: 'À corriger', REJECTED: 'Refusée', VALIDATED: 'Validée' };
export interface PhraseStatus { state: PhraseState; recording: RecordingRow | null; usableInApp: boolean; usableOnWhatsapp: boolean; blocker: string | null }

const newest = <T extends { created_at: string }>(rows: T[]) => [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;

export function phraseStatus(p: PhraseRow, recordings: RecordingRow[], validations: ValidationRow[], speakers: Map<string, SpeakerRow>): PhraseStatus {
  const none = (state: PhraseState, recording: RecordingRow | null = null, blocker: string | null = null): PhraseStatus => ({ state, recording, usableInApp: false, usableOnWhatsapp: false, blocker });
  if (p.retired_at) return none('RETIRED');
  const mine = recordings.filter(r => r.phrase_id === p.id);
  const live = mine.filter(r => !r.purged_at);
  const rec = newest(live);
  if (!rec) return mine.length ? none('CONSENT_WITHDRAWN') : none('NO_AUDIO');
  const sp = speakers.get(rec.speaker_id);
  if (!sp || sp.withdrawn_at) return none('CONSENT_WITHDRAWN', rec);
  const v = newest(validations.filter(x => x.phrase_id === p.id && x.recording_id === rec.id && x.phrase_revision === p.revision));
  if (!v) return none('TO_VALIDATE', rec);
  if (v.decision === 'CHANGES_REQUESTED') return none('CHANGES_REQUESTED', rec);
  if (v.decision === 'REJECTED') return none('REJECTED', rec);
  // SANKOFA ONE est un service commercial : la voix n'est jouée qu'avec l'accord d'exploitation commerciale et de diffusion.
  const blocker = !sp.consent_play_app ? 'Le locuteur n’a pas autorisé la diffusion dans l’application.' : !sp.consent_commercial ? 'Le locuteur n’a pas autorisé l’exploitation commerciale.' : null;
  const usableInApp = !blocker;
  return { state: 'VALIDATED', recording: rec, usableInApp, usableOnWhatsapp: usableInApp && sp.consent_whatsapp && WHATSAPP_AUDIO_MIMES.includes(rec.mime), blocker };
}

// ——— Aperçu équipe puis ouverture aux clients ———
/**
 * PUBLIC : jouée à tous les utilisateurs de Djeli. STAFF_PREVIEW : validée, jouée seulement à l'équipe (admins CI ou globaux).
 * L'ouverture vaut pour l'enregistrement et la révision exacts : un nouveau texte ou un nouveau son repasse en aperçu.
 */
export type Exposure = 'PUBLIC' | 'STAFF_PREVIEW' | 'NONE';
export function phraseExposure(p: PhraseRow, st: PhraseStatus): Exposure {
  if (!st.usableInApp || !st.recording) return 'NONE';
  return p.audience === 'PUBLIC' && p.published_recording_id === st.recording.id && p.published_revision === p.revision ? 'PUBLIC' : 'STAFF_PREVIEW';
}
export const EXPOSURE_LABEL: Record<Exposure, string> = { PUBLIC: 'Ouverte aux clients', STAFF_PREVIEW: 'Aperçu équipe', NONE: 'Non jouée' };
/** Ouverture aux clients : administration globale, phrase validée et autorisée, preuve du consentement jointe, écoute confirmée dans Djeli. */
export function publishError(p: PhraseRow, st: PhraseStatus, ctx: { global: boolean; speakerHasEvidence: boolean; previewHeard: boolean; confirm: unknown }): string | null {
  if (!ctx.global) return 'Seule l’administration globale peut ouvrir une voix aux clients.';
  if (!st.usableInApp || !st.recording) return st.blocker ?? 'La phrase doit être validée par une autre personne avant d’être ouverte aux clients.';
  if (phraseExposure(p, st) === 'PUBLIC') return 'Cette voix est déjà ouverte aux clients.';
  if (!ctx.speakerHasEvidence) return 'Joins d’abord la preuve du consentement du locuteur (formulaire signé ou accord oral enregistré).';
  if (!ctx.previewHeard) return 'Écoute d’abord cette voix dans Djeli (aperçu équipe) avant de l’ouvrir aux clients.';
  if (ctx.confirm !== true) return 'Confirme que tu as écouté la voix dans Djeli et qu’elle peut être jouée aux clients.';
  return null;
}

// ——— Parcours de test : une vraie voix consentie, de l'accord à Djeli ———
export type JourneyStepId = 'consent' | 'evidence' | 'phrase' | 'recording' | 'validation' | 'preview' | 'publish';
export interface JourneyInput {
  speakers: { id: string; withdrawnAt: string | null; hasEvidence: boolean; consent: { playApp: boolean; commercial: boolean } }[];
  phrases: { id: string; role: PhraseRole; retiredAt: string | null; state: PhraseState; currentRecordingId: string | null; currentSpeakerId: string | null; exposure: Exposure; previewHeard: boolean }[];
}
export interface JourneyStep { id: JourneyStepId; label: string; done: boolean; hint: string; optional?: boolean }
export function testJourney(d: JourneyInput): { steps: JourneyStep[]; next: JourneyStepId | null } {
  const active = d.speakers.filter(s => !s.withdrawnAt);
  const playable = active.filter(s => s.consent.playApp && s.consent.commercial);
  const phrases = d.phrases.filter(p => !p.retiredAt && p.role === 'DJELI');
  const recorded = phrases.filter(p => p.currentRecordingId && playable.some(s => s.id === p.currentSpeakerId));
  const validated = recorded.filter(p => p.state === 'VALIDATED' && p.exposure !== 'NONE');
  const proven = validated.filter(p => active.find(s => s.id === p.currentSpeakerId)?.hasEvidence);
  const heard = validated.filter(p => p.previewHeard);
  const steps: JourneyStep[] = [
    { id: 'consent', label: 'Consentement du locuteur', done: playable.length > 0, hint: active.length && !playable.length ? 'Le locuteur enregistré n’a pas autorisé la diffusion dans SANKOFA ONE ou l’exploitation commerciale : sa voix ne pourra pas être jouée.' : 'Le locuteur, majeur, lit ou entend le formulaire dans sa langue puis coche lui-même ses autorisations.' },
    { id: 'evidence', label: 'Preuve du consentement jointe', done: playable.some(s => s.hasEvidence), hint: 'Photo ou PDF du formulaire signé, ou enregistrement de l’accord oral. Obligatoire avant l’ouverture aux clients.' },
    { id: 'phrase', label: 'Phrase « Djeli parle » saisie', done: phrases.length > 0, hint: 'Transcription écrite par le locuteur ou le linguiste, traduction française faite par eux. Jamais une traduction automatique.' },
    { id: 'recording', label: 'Voix enregistrée par ce locuteur', done: recorded.length > 0, hint: 'Au micro du téléphone, dans un endroit calme, ou import d’un fichier WAV ou MP3 enregistré par lui.' },
    { id: 'validation', label: 'Validée par une autre personne', done: validated.length > 0, hint: 'Un locuteur natif ou un linguiste, avec son propre compte administrateur Côte d’Ivoire, écoute et coche les quatre contrôles.' },
    { id: 'preview', label: 'Écoutée dans Djeli (aperçu équipe)', done: heard.length > 0, hint: 'Ouvre Djeli, choisis la langue et pose une question liée à l’intention : la voix n’est jouée qu’aux comptes de l’équipe.' },
    { id: 'publish', label: 'Ouverte aux clients', done: validated.some(p => p.exposure === 'PUBLIC'), optional: true, hint: proven.length ? 'Facultatif. Réservé à l’administration globale ; réversible à tout moment.' : 'Facultatif. Possible seulement avec la preuve du consentement jointe.' },
  ];
  return { steps, next: steps.find(s => !s.done && !s.optional)?.id ?? null };
}

/** Formulaire de consentement imprimable : mêmes autorisations que la saisie, cases laissées vides pour le locuteur. */
export const CONSENT_FORM_AUTHORISATIONS = [
  ['consentRecord', 'Enregistrer ma voix'],
  ['consentStore', 'Conserver mes enregistrements'],
  ['consentPlayApp', 'Faire entendre ma voix dans SANKOFA ONE'],
  ['consentWhatsapp', 'Envoyer ma voix sur WhatsApp'],
  ['consentCommercial', 'Exploitation commerciale par Legalis Africa'],
  ['consentTraining', 'Entraîner un moteur vocal'],
] as const;

// ——— Moteurs vocaux (ASR = reconnaissance, TTS = génération) ———
export type EngineKind = 'ASR' | 'TTS';
export interface EngineRow { id: string; lang: string; kind: EngineKind; provider: string; model: string; endpoint_env: string; key_env: string; licence: string; commercial_rights_verified: boolean; rights_evidence: string; verified_by: string | null; verified_at: string | null; enabled: boolean }
export interface EngineInput { lang: unknown; kind: unknown; provider: unknown; model: unknown; endpointEnv: unknown; keyEnv: unknown; licence?: unknown; commercialRightsVerified: unknown; rightsEvidence?: unknown; enabled: unknown }
const ENV_NAME = /^[A-Z][A-Z0-9_]{2,60}$/;
export function engineError(e: EngineInput): string | null {
  if (typeof e.lang !== 'string' || !/^[a-z]{2,3}$/.test(e.lang)) return 'Code de langue invalide.';
  if (e.kind !== 'ASR' && e.kind !== 'TTS') return 'Type de moteur invalide.';
  if (!txt(e.provider, 80, 2) || !txt(e.model, 120)) return 'Indique le fournisseur et le modèle.';
  if (typeof e.endpointEnv !== 'string' || !ENV_NAME.test(e.endpointEnv) || typeof e.keyEnv !== 'string' || !ENV_NAME.test(e.keyEnv)) return 'Indique les NOMS des secrets (adresse et clé), en majuscules — jamais leur valeur.';
  if (/^VITE_/.test(String(e.endpointEnv)) || /^VITE_/.test(String(e.keyEnv))) return 'Un secret de moteur ne peut pas être visible dans le navigateur (préfixe VITE_ interdit).';
  if (!opt(e.licence, 300)) return 'Licence : 300 caractères au plus.';
  if (typeof e.commercialRightsVerified !== 'boolean' || typeof e.enabled !== 'boolean') return 'Indique si les droits sont vérifiés et si le moteur est actif.';
  if (e.enabled && !e.commercialRightsVerified) return 'Un moteur ne peut pas être activé sans droits commerciaux vérifiés.';
  if (e.commercialRightsVerified && !txt(e.rightsEvidence, 1000, 10)) return 'Décris la preuve des droits commerciaux (contrat, licence, date) en 10 caractères au moins.';
  return null;
}
/** Un moteur ne sert que s'il est activé, avec droits commerciaux vérifiés et ses deux secrets présents sur le serveur. */
export function engineUsable(e: EngineRow, envPresent: (name: string) => boolean): boolean {
  return e.enabled && e.commercial_rights_verified && e.rights_evidence.trim().length >= 10 && Boolean(e.verified_by) && envPresent(e.endpoint_env) && envPresent(e.key_env);
}
export function activeEngine(rows: EngineRow[], lang: string, kind: EngineKind, envPresent: (name: string) => boolean): EngineRow | null {
  return rows.find(e => e.lang === lang && e.kind === kind && engineUsable(e, envPresent)) ?? null;
}

// ——— Ce que Djeli peut faire à l'oral dans une langue ———
/** Langues lues par la voix de synthèse générale : langues modernes seulement. */
export const SYNTHETIC_TTS_LANGS = ['fr', 'en', 'pt', 'es', 'ar'];
/** Dictée du navigateur : uniquement les langues qu'il reconnaît réellement. Jamais de repli vers le français. */
const BROWSER_ASR: Record<string, string> = { fr: 'fr-FR', en: 'en-US', pt: 'pt-PT', es: 'es-ES', ar: 'ar-SA', sw: 'sw-KE', am: 'am-ET', zu: 'zu-ZA', yo: 'yo-NG', ha: 'ha-NG' };
export const browserAsrLocale = (lang: string): string | null => BROWSER_ASR[lang] ?? null;
export interface VoiceCaps { asr: boolean; tts: boolean; clips: number }
export type VoiceInput = 'BROWSER_ASR' | 'ENGINE_ASR' | 'PHRASES' | 'TEXT';
export type VoiceOutput = 'SYNTHETIC_TTS' | 'ENGINE_TTS' | 'NATIVE_CLIPS' | 'NONE';
export function voicePlan(lang: string, caps: VoiceCaps | null): { input: VoiceInput; output: VoiceOutput } {
  const c = caps ?? { asr: false, tts: false, clips: 0 };
  const input: VoiceInput = c.asr ? 'ENGINE_ASR' : browserAsrLocale(lang) ? 'BROWSER_ASR' : c.clips > 0 ? 'PHRASES' : 'TEXT';
  const output: VoiceOutput = c.tts ? 'ENGINE_TTS' : SYNTHETIC_TTS_LANGS.includes(lang) ? 'SYNTHETIC_TTS' : c.clips > 0 ? 'NATIVE_CLIPS' : 'NONE';
  return { input, output };
}

/** Balise [[voix:intention]] proposée par le modèle : acceptée seulement si l'intention a une phrase validée. */
export function extractVoiceTag(text: string, allowed: readonly string[]): { text: string; intent: string | null } {
  let intent: string | null = null;
  const out = text.replace(/\s*\[\[voix:([a-z_]{2,40})\]\]/g, (_m, id: string) => { if (!intent && allowed.includes(id)) intent = id; return ''; }).trim();
  return { text: out, intent };
}

// ——— Statut réel d'une langue (jamais annoncée opérationnelle sans validation) ———
export type LanguageStage = 'PREPARATION' | 'TEST' | 'VALIDATED' | 'PRODUCTION';
export const LANGUAGE_STAGE_LABEL: Record<LanguageStage, string> = { PREPARATION: 'En préparation', TEST: 'Disponible en test', VALIDATED: 'Validée linguistiquement', PRODUCTION: 'Disponible en production' };
/** PRODUCTION exige des voix publiées couvrant toutes les intentions ET un moteur actif avec droits vérifiés. */
export function languageStage(c: { playable: number; preview: number; validated: number; intentsCovered: number; intentsTotal: number; engine: boolean }): LanguageStage {
  if (c.playable > 0 && c.engine && c.intentsTotal > 0 && c.intentsCovered >= c.intentsTotal) return 'PRODUCTION';
  if (c.playable > 0) return 'VALIDATED';
  if (c.preview > 0 || c.validated > 0) return 'TEST';
  return 'PREPARATION';
}

// ——— Tableau de bord par langue ———
export interface LanguageDashboard { lang: string; name: string; phrases: number; recorded: number; validatedVoices: number; playableInApp: number; staffPreview: number; intentsCovered: number; intentsTotal: number; validationRequired: number; changesRequested: number; speakers: number; activeSpeakers: number; asr: string | null; tts: string | null; voiceAvailable: boolean; transcriptionAvailable: boolean; generationAvailable: boolean; stage: LanguageStage }
export function languageDashboard(lang: string, d: { phrases: PhraseRow[]; recordings: RecordingRow[]; validations: ValidationRow[]; speakers: (SpeakerRow & { lang: string })[]; engines: EngineRow[] }, envPresent: (name: string) => boolean): LanguageDashboard {
  const speakers = d.speakers.filter(s => s.lang === lang);
  const map = new Map(speakers.map(s => [s.id, s]));
  const phrases = d.phrases.filter(p => p.lang === lang && !p.retired_at);
  const st = phrases.map(p => ({ p, s: phraseStatus(p, d.recordings, d.validations, map) }));
  const playable = st.filter(x => phraseExposure(x.p, x.s) === 'PUBLIC');
  const preview = st.filter(x => phraseExposure(x.p, x.s) === 'STAFF_PREVIEW');
  const asr = activeEngine(d.engines, lang, 'ASR', envPresent), tts = activeEngine(d.engines, lang, 'TTS', envPresent);
  return {
    lang, name: nativeLangName(lang), phrases: phrases.length,
    recorded: st.filter(x => x.s.recording).length,
    validatedVoices: st.filter(x => x.s.state === 'VALIDATED').length,
    playableInApp: playable.length,
    staffPreview: preview.length,
    intentsCovered: new Set(playable.filter(x => x.p.role === 'DJELI').map(x => x.p.intent)).size,
    intentsTotal: VOICE_INTENTS.length,
    validationRequired: st.filter(x => x.s.state === 'TO_VALIDATE').length,
    changesRequested: st.filter(x => x.s.state === 'CHANGES_REQUESTED').length,
    speakers: speakers.length, activeSpeakers: speakers.filter(s => !s.withdrawn_at).length,
    asr: asr ? `${asr.provider} · ${asr.model}` : null, tts: tts ? `${tts.provider} · ${tts.model}` : null,
    voiceAvailable: playable.length > 0, transcriptionAvailable: Boolean(asr), generationAvailable: Boolean(tts),
    stage: languageStage({ playable: playable.length, preview: preview.length, validated: st.filter(x => x.s.state === 'VALIDATED').length, intentsCovered: new Set(playable.filter(x => x.p.role === 'DJELI').map(x => x.p.intent)).size, intentsTotal: VOICE_INTENTS.length, engine: Boolean(asr || tts) }),
  };
}

/** Message WhatsApp audio (média déjà téléversé chez Meta). */
export function whatsappAudioPayload(to: string, mediaId: string) {
  if (!/^[0-9]{6,20}$/.test(to) || !/^[A-Za-z0-9._-]{1,200}$/.test(mediaId)) throw new Error('Destinataire ou média invalide.');
  return { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'audio', audio: { id: mediaId } };
}
export const VOICE_NOTE_REPLY = 'J’ai bien reçu ton message vocal. Je ne sais pas encore écouter les messages vocaux : écris ton message ou réponds avec un chiffre. Écris MENU pour voir le menu.';
