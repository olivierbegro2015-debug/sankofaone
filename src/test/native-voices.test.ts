// Voix natives de Djeli : consentement, validation à quatre yeux, phrases jouées, moteurs sous droits vérifiés.
import { describe, expect, it } from 'vitest';
import {
  audioKind, browserAsrLocale, engineError, engineUsable, extractVoiceTag, languageDashboard, phraseExposure, phraseStatus, publishError, speakerError, testJourney, validationError, voicePlan, wavDurationMs,
  whatsappAudioPayload, type EngineRow, type PhraseRow, type RecordingRow, type SpeakerRow, type ValidationRow,
} from '@/one/nativeVoice';
import { pcmToWav } from '@/one/voiceRecorder';
import { COUNTRY_LANGUAGES } from '@/one/simulator';

const wav = (seconds: number) => pcmToWav(new Float32Array(Math.round(22050 * seconds)).map((_, i) => Math.sin(i / 10) * 0.3));
const consent = { lang: 'bci', pseudonym: 'Akissi', adult: true, consentRead: true, consentDate: '2026-11-10', consentMethod: 'FORM_SIGNED', consentRecord: true, consentStore: true, consentPlayApp: true, consentWhatsapp: false, consentCommercial: true, consentTraining: false, rightsType: 'LICENCE_NON_EXCLUSIVE', rightsHolder: 'Legalis Africa' };

describe('fichiers audio', () => {
  it('recognises WAV and MP3 by their bytes and reads the WAV duration', () => {
    const w = wav(1.5);
    expect(audioKind(w)).toBe('audio/wav');
    expect(wavDurationMs(w)).toBe(1500);
    expect(audioKind(new Uint8Array([0x49, 0x44, 0x33, 3, 0]))).toBe('audio/mpeg');
    expect(audioKind(new TextEncoder().encode('<html>'))).toBeNull();
  });
});

describe('consentement du locuteur', () => {
  it('accepts a complete consent', () => expect(speakerError(consent, '2026-11-14')).toBeNull());
  it('refuses without permission to record and keep the voice', () => expect(speakerError({ ...consent, consentStore: false }, '2026-11-14')).toMatch(/enregistrer et conserver/));
  it('refuses a minor and a consent dated in the future', () => {
    expect(speakerError({ ...consent, adult: false }, '2026-11-14')).toMatch(/majeure/);
    expect(speakerError({ ...consent, consentDate: '2026-12-01' }, '2026-11-14')).toMatch(/Date/);
  });
  it('only accepts the five priority languages', () => expect(speakerError({ ...consent, lang: 'wo' }, '2026-11-14')).toMatch(/Langue/));
});

describe('validation linguistique', () => {
  const ok = { decision: 'APPROVED', reviewerProfile: 'LOCUTEUR_NATIF', comment: 'Prononciation juste', audioOk: true, transcriptionOk: true, translationOk: true, intentOk: true };
  it('needs another person than the author and the uploader', () => {
    expect(validationError(ok, { actorId: 'a', phraseCreatedBy: 'a', recordingUploadedBy: 'b' })).toMatch(/autre personne/);
    expect(validationError(ok, { actorId: 'b', phraseCreatedBy: 'a', recordingUploadedBy: 'b' })).toMatch(/autre personne/);
    expect(validationError(ok, { actorId: 'c', phraseCreatedBy: 'a', recordingUploadedBy: 'b' })).toBeNull();
  });
  it('cannot approve unless audio, transcription, translation and intent all match', () => {
    expect(validationError({ ...ok, translationOk: false }, { actorId: 'c', phraseCreatedBy: 'a', recordingUploadedBy: 'b' })).toMatch(/conformes/);
  });
});

describe('état d’une phrase', () => {
  const p: PhraseRow = { id: 'p', lang: 'bci', intent: 'greeting', role: 'DJELI', revision: 1, retired_at: null, created_by: 'a' };
  const r: RecordingRow = { id: 'r', phrase_id: 'p', speaker_id: 's', mime: 'audio/wav', created_at: '2026-11-14T10:00:00Z', purged_at: null, uploaded_by: 'b' };
  const sp: SpeakerRow = { id: 's', consent_play_app: true, consent_whatsapp: true, consent_commercial: true, withdrawn_at: null };
  const v: ValidationRow = { phrase_id: 'p', phrase_revision: 1, recording_id: 'r', decision: 'APPROVED', created_at: '2026-11-14T11:00:00Z' };
  const m = (s = sp) => new Map([[s.id, s]]);
  it('is never played before a recording and a validation', () => {
    expect(phraseStatus(p, [], [], m()).state).toBe('NO_AUDIO');
    expect(phraseStatus(p, [r], [], m())).toMatchObject({ state: 'TO_VALIDATE', usableInApp: false });
  });
  it('is played once validated with playback and commercial rights', () => expect(phraseStatus(p, [r], [v], m())).toMatchObject({ state: 'VALIDATED', usableInApp: true }));
  it('is not played without commercial rights', () => expect(phraseStatus(p, [r], [v], m({ ...sp, consent_commercial: false })).usableInApp).toBe(false));
  it('needs a new validation after the text changes', () => expect(phraseStatus({ ...p, revision: 2 }, [r], [v], m()).state).toBe('TO_VALIDATE'));
  it('stops at once when the speaker withdraws consent', () => expect(phraseStatus(p, [r], [v], m({ ...sp, withdrawn_at: '2026-11-14T12:00:00Z' }))).toMatchObject({ state: 'CONSENT_WITHDRAWN', usableInApp: false }));
  it('goes to WhatsApp only in a WhatsApp audio format (not WAV)', () => {
    expect(phraseStatus(p, [r], [v], m()).usableOnWhatsapp).toBe(false);
    expect(phraseStatus(p, [{ ...r, mime: 'audio/mpeg' }], [v], m()).usableOnWhatsapp).toBe(true);
  });
});

describe('aperçu équipe et parcours de test', () => {
  const p: PhraseRow = { id: 'p', lang: 'bci', intent: 'greeting', role: 'DJELI', revision: 2, retired_at: null, created_by: 'a' };
  const r: RecordingRow = { id: 'r', phrase_id: 'p', speaker_id: 's', mime: 'audio/wav', created_at: '2026-11-14T10:00:00Z', purged_at: null, uploaded_by: 'b' };
  const st = { state: 'VALIDATED' as const, recording: r, usableInApp: true, usableOnWhatsapp: false, blocker: null };
  it('keeps a validated voice for the team until it is opened for that exact recording and revision', () => {
    expect(phraseExposure(p, st)).toBe('STAFF_PREVIEW');
    expect(phraseExposure({ ...p, audience: 'PUBLIC', published_recording_id: 'r', published_revision: 2 }, st)).toBe('PUBLIC');
    expect(phraseExposure({ ...p, audience: 'PUBLIC', published_recording_id: 'r', published_revision: 1 }, st)).toBe('STAFF_PREVIEW');
    expect(phraseExposure({ ...p, audience: 'PUBLIC', published_recording_id: 'old', published_revision: 2 }, st)).toBe('STAFF_PREVIEW');
    expect(phraseExposure(p, { ...st, usableInApp: false })).toBe('NONE');
  });
  it('opens to clients only for a global admin, with consent evidence and a preview listened in Djeli', () => {
    const ok = { global: true, speakerHasEvidence: true, previewHeard: true, confirm: true };
    expect(publishError(p, st, ok)).toBeNull();
    expect(publishError(p, st, { ...ok, global: false })).toMatch(/administration globale/);
    expect(publishError(p, st, { ...ok, speakerHasEvidence: false })).toMatch(/preuve/);
    expect(publishError(p, st, { ...ok, previewHeard: false })).toMatch(/Écoute/);
    expect(publishError(p, st, { ...ok, confirm: false })).toMatch(/Confirme/);
  });
  it('lists the test steps in order and points to the next one', () => {
    expect(testJourney({ speakers: [], phrases: [] }).next).toBe('consent');
    const speakers = [{ id: 's', withdrawnAt: null, hasEvidence: false, consent: { playApp: true, commercial: true } }];
    const phrase = { id: 'p', role: 'DJELI' as const, retiredAt: null, state: 'TO_VALIDATE' as const, currentRecordingId: 'r', currentSpeakerId: 's', exposure: 'NONE' as const, previewHeard: false };
    expect(testJourney({ speakers, phrases: [phrase] }).next).toBe('evidence');
    const j = testJourney({ speakers: [{ ...speakers[0]!, hasEvidence: true }], phrases: [phrase] });
    expect(j.next).toBe('validation');
    expect(j.steps.map(x => x.id)).toEqual(['consent', 'evidence', 'phrase', 'recording', 'validation', 'preview', 'publish']);
    expect(testJourney({ speakers: [{ ...speakers[0]!, hasEvidence: true }], phrases: [{ ...phrase, state: 'VALIDATED', exposure: 'STAFF_PREVIEW', previewHeard: true }] }).next).toBeNull();
  });
  it('does not count a speaker who refused playback in the app', () => {
    const j = testJourney({ speakers: [{ id: 's', withdrawnAt: null, hasEvidence: true, consent: { playApp: false, commercial: true } }], phrases: [] });
    expect(j.steps[0]).toMatchObject({ done: false, hint: expect.stringMatching(/n’a pas autorisé/) });
  });
});

describe('moteurs vocaux', () => {
  const base = { lang: 'bci', kind: 'ASR', provider: 'Labo', model: 'bci-asr-1', endpointEnv: 'VOICE_BCI_ASR_URL', keyEnv: 'VOICE_BCI_ASR_KEY', commercialRightsVerified: false, enabled: true };
  it('cannot be enabled without verified commercial rights', () => expect(engineError(base)).toMatch(/droits commerciaux/));
  it('needs evidence of the rights and never a browser-visible secret', () => {
    expect(engineError({ ...base, commercialRightsVerified: true, rightsEvidence: 'ok' })).toMatch(/preuve/);
    expect(engineError({ ...base, commercialRightsVerified: true, rightsEvidence: 'Contrat 2026-11 signé', keyEnv: 'VITE_KEY' })).toMatch(/VITE_/);
  });
  it('is used only when enabled, verified and both secrets exist', () => {
    const row: EngineRow = { id: 'e', lang: 'bci', kind: 'ASR', provider: 'Labo', model: 'x', endpoint_env: 'U', key_env: 'K', licence: '', commercial_rights_verified: true, rights_evidence: 'Contrat de licence 2026', verified_by: 'u', verified_at: 'x', enabled: true };
    expect(engineUsable(row, () => true)).toBe(true);
    expect(engineUsable(row, n => n === 'U')).toBe(false);
    expect(engineUsable({ ...row, commercial_rights_verified: false }, () => true)).toBe(false);
  });
});

describe('Djeli à l’oral', () => {
  it('never uses French dictation nor a synthetic voice for the national languages', () => {
    for (const l of ['emk', 'sef', 'bet', 'any', 'bci']) {
      expect(browserAsrLocale(l)).toBeNull();
      expect(voicePlan(l, null)).toEqual({ input: 'TEXT', output: 'NONE' });
      expect(voicePlan(l, { asr: false, tts: false, clips: 3 })).toEqual({ input: 'PHRASES', output: 'NATIVE_CLIPS' });
    }
    expect(voicePlan('fr', null)).toEqual({ input: 'BROWSER_ASR', output: 'SYNTHETIC_TTS' });
  });
  it('accepts only voice tags that have a validated phrase', () => {
    expect(extractVoiceTag('Akwaba ! [[voix:greeting]]', ['greeting'])).toEqual({ text: 'Akwaba !', intent: 'greeting' });
    expect(extractVoiceTag('Akwaba ! [[voix:fees]]', ['greeting'])).toEqual({ text: 'Akwaba !', intent: null });
  });
  it('offers Malinké among the Ivorian languages', () => expect(COUNTRY_LANGUAGES['CI']).toEqual(expect.arrayContaining(['emk', 'sef', 'bet', 'any', 'bci'])));
  it('builds a WhatsApp audio message from an uploaded media', () => expect(whatsappAudioPayload('2250700000000', 'm1')).toMatchObject({ type: 'audio', audio: { id: 'm1' } }));
});

// ---- Parcours serveur complet sur une base et un stockage simulés ----
import { addPhrase, addRecording, addSpeaker, attachEvidence, djeliCatalog, djeliClip, evidenceFile, library, recordingAudio, overview, publishPhrase, saveEngine, unpublishPhrase, updatePhrase, validatePhrase, withdrawSpeaker, NativeVoiceError } from '@/one/nativeVoice.server';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type R = Record<string, any>;
function fakeBackend() {
  const t: Record<string, R[]> = {};
  const files = new Map<string, Uint8Array>();
  const rows = (n: string) => (t[n] ??= []);
  let clock = Date.parse('2026-11-14T08:00:00Z');
  const from = (table: string) => {
    const f: ((r: R) => boolean)[] = [];
    let op: 'select' | 'insert' | 'update' | 'upsert' = 'select';
    let payload: R | R[] = {};
    let conflict: string[] = [];
    const run = () => {
      if (op === 'insert') { const list = (Array.isArray(payload) ? payload : [payload]).map(r => ({ id: crypto.randomUUID(), created_at: new Date(clock += 1000).toISOString(), ...r })); rows(table).push(...list); return list; }
      if (op === 'upsert') { const p = payload as R; const found = rows(table).find(r => conflict.every(k => r[k] === p[k])); if (found) { Object.assign(found, p); return [found]; } const n = { id: crypto.randomUUID(), created_at: new Date(clock += 1000).toISOString(), ...p }; rows(table).push(n); return [n]; }
      const matched = rows(table).filter(r => f.every(fn => fn(r)));
      if (op === 'update') for (const r of matched) Object.assign(r, payload);
      return matched;
    };
    const q: R = {
      select: () => q, order: () => q, limit: () => q, range: () => q,
      eq: (k: string, v: unknown) => { f.push(r => r[k] === v); return q; },
      in: (k: string, vs: unknown[]) => { f.push(r => vs.includes(r[k])); return q; },
      is: (k: string, v: unknown) => { f.push(r => (r[k] ?? null) === v); return q; },
      insert: (p: R) => { op = 'insert'; payload = p; return q; },
      update: (p: R) => { op = 'update'; payload = p; return q; },
      upsert: (p: R, o: { onConflict: string }) => { op = 'upsert'; payload = p; conflict = o.onConflict.split(','); return q; },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      single: async () => ({ data: run()[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: run(), error: null }),
    };
    return q;
  };
  const storage = { from: () => ({
    upload: async (p: string, b: Uint8Array) => { files.set(p, b); return { error: null }; },
    remove: async (ps: string[]) => { ps.forEach(p => files.delete(p)); return { error: null }; },
    download: async (p: string) => (files.has(p) ? { data: { arrayBuffer: async () => files.get(p)!.slice().buffer }, error: null } : { data: null, error: { message: 'missing' } }),
    createSignedUrl: async (p: string) => (files.has(p) ? { data: { signedUrl: `https://signed.example/${p}` }, error: null } : { data: null, error: { message: 'missing' } }),
  }) };
  return { db: { from, storage } as never, t, files };
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');

describe('parcours serveur : locuteur → phrase → enregistrement → validation → Djeli → retrait', () => {
  const ci = { global: false, countries: ['CI'] };
  const collector = { id: 'u-collect', name: 'Agent terrain' }, linguist = { id: 'u-ling', name: 'Linguiste baoulé' };
  it('runs the whole chain and stops the voice when consent is withdrawn', async () => {
    const { db, t, files } = fakeBackend();
    const sp = await addSpeaker(db, ci, collector, consent, '2026-11-14');
    const ph = await addPhrase(db, ci, collector, { lang: 'bci', intent: 'greeting', role: 'DJELI', transcription: 'Akwaba', translationFr: 'Bienvenue' });
    const rec = await addRecording(db, ci, collector, ph.id, { speakerId: sp.id, source: 'MOBILE', contentBase64: b64(wav(1.2)) });
    expect(rec).toMatchObject({ mime: 'audio/wav', durationMs: 1200 });
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(0);

    await expect(validatePhrase(db, ci, collector, ph.id, { recordingId: rec.id, decision: 'APPROVED', reviewerProfile: 'LOCUTEUR_NATIF', comment: 'Bon', audioOk: true, transcriptionOk: true, translationOk: true, intentOk: true })).rejects.toMatchObject({ code: 'FOUR_EYES' });
    await validatePhrase(db, ci, linguist, ph.id, { recordingId: rec.id, decision: 'APPROVED', reviewerProfile: 'LINGUISTE', comment: 'Conforme', audioOk: true, transcriptionOk: true, translationOk: true, intentOk: true });
    // Validée = aperçu équipe : jamais jouée aux clients avant son ouverture explicite.
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(0);
    expect(await djeliClip(db, ph.id)).toBeNull();
    const cat = await djeliCatalog(db, 'bci', undefined, true);
    expect(cat.phrases).toEqual([expect.objectContaining({ intent: 'greeting', transcription: 'Akwaba', translationFr: 'Bienvenue', preview: true })]);
    expect(cat.caps).toEqual({ asr: false, tts: false, clips: 1 });
    expect(await djeliClip(db, ph.id, linguist)).toMatchObject({ preview: true, url: expect.stringMatching(/^data:audio\/wav;base64,/) });
    let ov = await overview(db, ci, () => false);
    expect(ov.dashboard.find(d => d.lang === 'bci')).toMatchObject({ voiceAvailable: false, staffPreview: 1, validationRequired: 0, intentsCovered: 0 });
    expect(ov.canManageEngines).toBe(false);
    expect((await library(db, ci, 'bci')).phrases[0]).toMatchObject({ exposure: 'STAFF_PREVIEW', previewHeard: true });

    // Ouverture aux clients : administration globale, preuve du consentement jointe, écoute confirmée.
    const global = { global: true, countries: [] };
    await expect(publishPhrase(db, ci, collector, ph.id, { confirmListened: true })).rejects.toMatchObject({ status: 403 });
    await expect(publishPhrase(db, global, collector, ph.id, { confirmListened: true })).rejects.toThrow(/preuve du consentement/);
    await attachEvidence(db, ci, collector, sp.id, { contentBase64: b64(new TextEncoder().encode('%PDF-1.4 formulaire signé')) });
    await expect(publishPhrase(db, global, collector, ph.id, {})).rejects.toThrow(/Confirme/);
    await publishPhrase(db, global, collector, ph.id, { confirmListened: true });
    expect((await djeliCatalog(db, 'bci')).phrases).toEqual([expect.objectContaining({ id: ph.id, preview: false })]);
    const clipUrl = (await djeliClip(db, ph.id))?.url ?? ''; expect(clipUrl.startsWith('data:audio')).toBe(true); expect(clipUrl).not.toContain('signed.example'); // aucun lien réutilisable après retrait
    ov = await overview(db, ci, () => false);
    expect(ov.dashboard.find(d => d.lang === 'bci')).toMatchObject({ voiceAvailable: true, playableInApp: 1, staffPreview: 0, intentsCovered: 1 });

    const w = await withdrawSpeaker(db, ci, collector, sp.id, { reason: 'Demande du locuteur' });
    expect(w.purged).toBe(1);
    // Les voix sont effacées ; la preuve du consentement (et de son retrait) est conservée.
    expect([...files.keys()].filter(k => k.startsWith('bci/'))).toEqual([]);
    expect([...files.keys()].every(k => k.startsWith('consents/'))).toBe(true);
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(0);
    expect(await djeliClip(db, ph.id)).toBeNull();
    expect((await library(db, ci, 'bci')).phrases[0]!.state).toBe('CONSENT_WITHDRAWN');
    expect(t['native_voice_events']!.map(e => e['action'])).toEqual(['SPEAKER_CONSENT_RECORDED', 'PHRASE_CREATED', 'RECORDING_ADDED', 'PHRASE_APPROVED', 'DJELI_PREVIEW_PLAYED', 'SPEAKER_EVIDENCE_ADDED', 'PHRASE_PUBLISHED', 'SPEAKER_CONSENT_WITHDRAWN']);
  });
  it('goes back to team preview when the text changes, and can be closed again', async () => {
    const { db, t } = fakeBackend();
    const global = { global: true, countries: [] };
    const sp = await addSpeaker(db, ci, collector, consent, '2026-11-14');
    await attachEvidence(db, ci, collector, sp.id, { contentBase64: b64(new TextEncoder().encode('%PDF-1.4 x')) });
    const ph = await addPhrase(db, ci, collector, { lang: 'bci', intent: 'goodbye', role: 'DJELI', transcription: 'Ayekoo', translationFr: 'Bravo' });
    t['native_voice_phrases']![0]!['revision'] = 1; // valeur par défaut de la base
    const rec = await addRecording(db, ci, collector, ph.id, { speakerId: sp.id, source: 'MOBILE', contentBase64: b64(wav(1)) });
    await validatePhrase(db, ci, linguist, ph.id, { recordingId: rec.id, decision: 'APPROVED', reviewerProfile: 'LOCUTEUR_NATIF', comment: 'Juste', audioOk: true, transcriptionOk: true, translationOk: true, intentOk: true });
    await expect(publishPhrase(db, global, collector, ph.id, { confirmListened: true })).rejects.toThrow(/Écoute d’abord/);
    await djeliClip(db, ph.id, linguist);
    await publishPhrase(db, global, collector, ph.id, { confirmListened: true });
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(1);
    await unpublishPhrase(db, ci, collector, ph.id, { reason: 'Contrôle' });
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(0);
    await djeliClip(db, ph.id, linguist);
    await publishPhrase(db, global, collector, ph.id, { confirmListened: true });
    await updatePhrase(db, ci, collector, ph.id, { translationFr: 'Bravo à toi', revision: 1 });
    expect((await djeliCatalog(db, 'bci')).phrases).toHaveLength(0);
    expect((await djeliCatalog(db, 'bci', undefined, true)).phrases).toHaveLength(0);
  });
  it('serves team recordings and evidence without a reusable link, so removed access stops at once', async () => {
    const { db } = fakeBackend();
    const sp = await addSpeaker(db, ci, collector, consent, '2026-11-14');
    await attachEvidence(db, ci, collector, sp.id, { contentBase64: b64(new TextEncoder().encode('%PDF-1.4 preuve')) });
    const ph = await addPhrase(db, ci, collector, { lang: 'bci', intent: 'delay', role: 'DJELI', transcription: 'Mo', translationFr: 'Merci' });
    const rec = await addRecording(db, ci, collector, ph.id, { speakerId: sp.id, source: 'MOBILE', contentBase64: b64(wav(1)) });
    const audio = await recordingAudio(db, ci, rec.id);
    expect(audio.url).toMatch(/^data:audio\/wav;base64,/);
    expect(audio.url).not.toContain('signed.example');
    expect((await evidenceFile(db, ci, sp.id)).url).toMatch(/^data:application\/pdf;base64,/);
    const removed = { global: false, countries: [] as string[] };
    await expect(recordingAudio(db, removed, rec.id)).rejects.toMatchObject({ status: 403 });
    await expect(evidenceFile(db, removed, sp.id)).rejects.toMatchObject({ status: 403 });
  });
  it('refuses a file that is not WAV or MP3 and an admin outside Côte d’Ivoire', async () => {
    const { db } = fakeBackend();
    const sp = await addSpeaker(db, ci, collector, consent, '2026-11-14');
    const ph = await addPhrase(db, ci, collector, { lang: 'bci', intent: 'fees', role: 'USER', transcription: 'Ɔ ti sika?', translationFr: 'Combien ça coûte ?' });
    await expect(addRecording(db, ci, collector, ph.id, { speakerId: sp.id, source: 'IMPORT', contentBase64: b64(new TextEncoder().encode('fake-audio!!')) })).rejects.toBeInstanceOf(NativeVoiceError);
    await expect(overview(db, { global: false, countries: ['GN'] })).rejects.toMatchObject({ status: 403 });
  });
  it('lets only a global admin register an engine, never enabled without verified rights', async () => {
    const { db } = fakeBackend();
    const engine = { lang: 'bci', kind: 'ASR', provider: 'Labo', model: 'm1', endpointEnv: 'VOICE_BCI_ASR_URL', keyEnv: 'VOICE_BCI_ASR_KEY', commercialRightsVerified: false, enabled: true };
    await expect(saveEngine(db, ci, collector, engine)).rejects.toMatchObject({ status: 403 });
    await expect(saveEngine(db, { global: true, countries: [] }, collector, engine)).rejects.toMatchObject({ status: 400 });
    await saveEngine(db, { global: true, countries: [] }, collector, { ...engine, enabled: false });
    expect((await djeliCatalog(db, 'bci')).caps.asr).toBe(false);
  });
});

// ---- Sixième bibliothèque : corpus Common Voice en dioula, jamais joué avant sélection, traduction et validation ----
import { importClip, recordLicence, reviewClip, corpusOverview } from '@/one/voiceCorpus.server';
describe('parcours serveur : corpus dioula importé → sélection par un locuteur natif → validation par une autre personne', () => {
  const ci = { global: false, countries: ['CI'] };
  const importer = { id: 'u-olivier', name: 'Olivier' }, native = { id: 'u-native', name: 'Locutrice dioula' }, reviewer = { id: 'u-ling', name: 'Linguiste' };
  const version = 'cv-corpus-27.0-2026-09-11';
  const readme = `# Dioula ${version}\n${'x'.repeat(300)}\n## Licence\nThis dataset is released under the Creative Commons Zero (CC-0) licence. By downloading this data you agree to not determine the identity of speakers in the dataset.`;
  const mp3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0, 0xff, 0xfb, 0x90, 0x64, ...new Array(200).fill(0)]);
  const clip = { lang: 'dyu', corpusVersion: version, path: 'common_voice_dyu_39729824.mp3', sentenceId: 'c'.repeat(64), sentence: 'N bɛ na sɔɔni kosɛbɛ.', clientId: 'd'.repeat(128), age: 'twenties', upVotes: 2, downVotes: 0, durationMs: 2400, licenceConfirmed: true, noReidentification: true, contentBase64: b64(mp3) };
  const keep = { decision: 'SELECTED', audioMatchesText: true, intent: 'delay', role: 'DJELI', translationFr: 'Je vais revenir très vite.', comment: 'Voix claire, phrase utile.', nativeDeclared: true };
  const approve = { decision: 'APPROVED', reviewerProfile: 'LOCUTEUR_NATIF', comment: 'Conforme', audioOk: true, transcriptionOk: true, translationOk: true, intentOk: true };
  it('keeps imported clips out of Djeli until a native speaker selects them and another person validates', async () => {
    const { db, t } = fakeBackend();
    await expect(importClip(db, ci, importer, clip)).rejects.toMatchObject({ code: 'LICENCE_MISSING' });
    await expect(recordLicence(db, ci, importer, { lang: 'dyu', corpusVersion: version, readmeText: 'CC0', licenceConfirmed: true, noReidentification: true })).rejects.toMatchObject({ code: 'INVALID_FILE' });
    await recordLicence(db, ci, importer, { lang: 'dyu', corpusVersion: version, readmeText: readme, licenceConfirmed: true, noReidentification: true });
    const c1 = await importClip(db, ci, importer, clip);
    expect(c1.duplicate).toBe(false);
    expect((await importClip(db, ci, importer, clip)).duplicate).toBe(true);
    await expect(importClip(db, ci, importer, { ...clip, path: 'common_voice_dyu_2.mp3', age: 'teens' })).rejects.toThrow(/âge/);
    // Le contributeur n'est stocké que sous une empreinte : jamais son identifiant Common Voice.
    expect(JSON.stringify(t['native_voice_corpus_clips'])).not.toContain('d'.repeat(128));
    expect((await djeliCatalog(db, 'dyu', undefined, true)).phrases).toHaveLength(0);
    expect(t['native_voice_phrases'] ?? []).toHaveLength(0);

    await expect(reviewClip(db, ci, importer, c1.id, keep)).rejects.toMatchObject({ code: 'FOUR_EYES' });
    const sel = await reviewClip(db, ci, native, c1.id, keep);
    expect(sel.phraseId).toBeTruthy();
    await expect(reviewClip(db, ci, native, c1.id, keep)).rejects.toMatchObject({ code: 'ALREADY_SELECTED' });
    expect((await corpusOverview(db, ci, 'dyu')).counts).toMatchObject({ total: 1, selected: 1, toReview: 0, contributors: 1 });
    // Gardé et traduit, mais pas encore validé : toujours silencieux, même pour l'équipe.
    expect((await djeliCatalog(db, 'dyu', undefined, true)).phrases).toHaveLength(0);
    const lib = await library(db, ci, 'dyu');
    expect(lib.speakers[0]).toMatchObject({ consentMethod: 'PUBLIC_LICENCE', rightsType: 'CC0', hasEvidence: true });
    const ph = lib.phrases[0]!;
    expect(ph).toMatchObject({ transcription: 'N bɛ na sɔɔni kosɛbɛ.', translationFr: 'Je vais revenir très vite.', state: 'TO_VALIDATE', createdBy: native.id });
    const recId = ph.recordings[0]!.id;
    await expect(validatePhrase(db, ci, importer, ph.id, { ...approve, recordingId: recId })).rejects.toMatchObject({ code: 'FOUR_EYES' });
    await expect(validatePhrase(db, ci, native, ph.id, { ...approve, recordingId: recId })).rejects.toMatchObject({ code: 'FOUR_EYES' });
    await validatePhrase(db, ci, reviewer, ph.id, { ...approve, recordingId: recId });
    expect((await djeliCatalog(db, 'dyu')).phrases).toHaveLength(0);
    expect((await djeliCatalog(db, 'dyu', undefined, true)).phrases).toEqual([expect.objectContaining({ intent: 'delay', preview: true })]);
  });
  it('refuses the corpus to an admin outside Côte d’Ivoire and an unsupported language', async () => {
    const { db } = fakeBackend();
    await expect(corpusOverview(db, { global: false, countries: ['SN'] }, 'dyu')).rejects.toMatchObject({ status: 403 });
    await expect(corpusOverview(db, ci, 'bci')).rejects.toMatchObject({ status: 400 });
  });
});
