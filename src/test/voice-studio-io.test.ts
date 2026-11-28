import { describe, it, expect } from 'vitest';
import { parsePhraseImport, exportEligible, corpusCsv, normText } from '../one/voiceStudioIo';
import { VOICE_INTENTS } from '../one/nativeVoice';

const intent = VOICE_INTENTS[0]!.id;
describe('import Voice Studio', () => {
  it('CSV avec guillemets, doublon dans le fichier et contre la bibliothèque', () => {
    const csv = `intention,transcription,traduction\n${intent},"Akwaba, n'zu",Bienvenue\n${intent},akwaba n'zu!,Bienvenue\n${intent},Déjà là,Ici\n${intent},,Sans texte`;
    const r = parsePhraseImport(csv, 'csv', 'bci', ['deja la']);
    expect(r.rows).toHaveLength(1);
    expect(r.duplicates.map(d => d.line)).toEqual([3, 4]);
    expect(r.errors.map(e => e.line)).toEqual([5]);
  });
  it('TSV et JSON', () => {
    expect(parsePhraseImport(`intent\ttranscription\ttranslation_fr\n${intent}\tA\tB`, 'tsv', 'bci').rows).toHaveLength(1);
    expect(parsePhraseImport(JSON.stringify([{ intent, transcription: 'A', traduction: 'B' }]), 'json', 'bci').rows).toHaveLength(1);
    expect(parsePhraseImport('{', 'json', 'bci').errors[0]!.line).toBe(0);
  });
  it('accents et ponctuation ignorés', () => expect(normText('Éh, là !')).toBe(normText('eh la')));
});
describe('export du corpus', () => {
  const sp = { consent_training: true, consent_commercial: true, withdrawn_at: null };
  it('seulement validé avec accord entraînement et commercial', () => {
    expect(exportEligible(sp, 'VALIDATED')).toBe(true);
    expect(exportEligible(sp, 'TO_VALIDATE')).toBe(false);
    expect(exportEligible({ ...sp, consent_training: false }, 'VALIDATED')).toBe(false);
    expect(exportEligible({ ...sp, withdrawn_at: '2026-11-01' }, 'VALIDATED')).toBe(false);
  });
  it('CSV échappé', () => expect(corpusCsv([{ recordingId: 'r', lang: 'bci', dialect: '', intent: 'i', transcription: 'a, "b"', translationFr: 't', speakerRef: 's', durationMs: 900, mime: 'audio/wav', sha256: 'h', rightsType: 'x' }]).split('\n')[1]).toContain('"a, ""b"""'));
});
