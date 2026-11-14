import { describe, expect, it } from 'vitest';
import { clipState, corpusImportError, corpusReviewError, importPlan, parseCommonVoiceTsv } from '@/one/voiceCorpus';
import { NATIVE_LANGS, speakerError } from '@/one/nativeVoice';

const head = 'client_id\tpath\tsentence_id\tsentence\tsentence_domain\tup_votes\tdown_votes\tage\tgender\taccents\tvariant\tlocale\tsegment';
const row = (path: string, age: string, up = 2, down = 0, locale = 'dyu') => `${'a'.repeat(128)}\t${path}\t${'b'.repeat(64)}\tN bɛ na sɔɔni kosɛbɛ.\t\t${up}\t${down}\t${age}\t\t\t\t${locale}\t`;
const tsv = [head, row('common_voice_dyu_1.mp3', 'twenties'), row('common_voice_dyu_2.mp3', ''), row('common_voice_dyu_3.mp3', 'teens'), row('common_voice_dyu_4.mp3', 'fourties', 1, 0), row('common_voice_bm_5.mp3', 'twenties', 2, 0, 'bm')].join('\n');
const clip = { lang: 'dyu', corpusVersion: 'cv-corpus-27.0-2026-09-11', path: 'common_voice_dyu_1.mp3', sentenceId: 'b'.repeat(64), sentence: 'N bɛ na sɔɔni kosɛbɛ.', clientId: 'a'.repeat(128), age: 'twenties', upVotes: 2, downVotes: 0, licenceConfirmed: true, noReidentification: true };
const keep = { decision: 'SELECTED', audioMatchesText: true, intent: 'delay', role: 'DJELI', translationFr: 'Je vais revenir très vite.', comment: 'Phrase claire, voix nette.', nativeDeclared: true };

describe('sixième bibliothèque : dioula', () => {
  it('le dioula est la sixième langue des voix natives', () => { expect(NATIVE_LANGS.map(l => l.code)).toEqual(['emk', 'sef', 'bet', 'any', 'bci', 'dyu']); });
  it('une licence publique ne peut pas être saisie à la main comme consentement d’un locuteur', () => {
    const s = { lang: 'dyu', pseudonym: 'Test', adult: true, consentRead: true, consentDate: '2026-11-01', consentMethod: 'PUBLIC_LICENCE', consentRecord: true, consentStore: true, consentPlayApp: true, consentWhatsapp: true, consentCommercial: true, consentTraining: true, rightsType: 'CC0', rightsHolder: 'X Y' };
    expect(speakerError(s, '2026-11-14')).toMatch(/consentement a été recueilli/);
  });
});

describe('import Common Voice', () => {
  it('importe seulement les clips validés, en dioula, lus par des adultes déclarés', () => {
    const plan = importPlan(parseCommonVoiceTsv(tsv), 'dyu');
    expect(plan.eligible.map(r => r.path)).toEqual(['common_voice_dyu_1.mp3']);
    expect(plan.excluded).toEqual({ LOCALE: 1, AGE: 2, VOTES: 1, FORMAT: 0 });
  });
  it('refuse un fichier qui n’est pas un TSV Common Voice', () => { expect(() => parseCommonVoiceTsv('a\tb\n1\t2')).toThrow(/Common Voice/); });
  it('exige la licence CC0 vérifiée et l’engagement de ne pas identifier les locuteurs', () => {
    expect(corpusImportError(clip)).toBeNull();
    expect(corpusImportError({ ...clip, licenceConfirmed: false })).toMatch(/CC0/);
    expect(corpusImportError({ ...clip, noReidentification: false })).toMatch(/identifier/);
    expect(corpusImportError({ ...clip, age: 'teens' })).toMatch(/âge/);
  });
});

describe('sélection et traduction par un locuteur natif', () => {
  const ctx = { actorId: 'native', importedBy: 'olivier' };
  it('un clip gardé a une intention, un rôle et une traduction écrite par le locuteur', () => {
    expect(corpusReviewError(keep, ctx)).toBeNull();
    expect(corpusReviewError({ ...keep, translationFr: '' }, ctx)).toMatch(/traduction/);
    expect(corpusReviewError({ ...keep, intent: 'x' }, ctx)).toMatch(/besoin/);
  });
  it('seul un locuteur natif décide, et jamais la personne qui a importé le corpus', () => {
    expect(corpusReviewError({ ...keep, nativeDeclared: false }, ctx)).toMatch(/locuteur natif/);
    expect(corpusReviewError(keep, { actorId: 'olivier', importedBy: 'olivier' })).toMatch(/importé/);
  });
  it('une voix qui ne dit pas la phrase écrite ne peut pas être gardée, mais peut être écartée', () => {
    expect(corpusReviewError({ ...keep, audioMatchesText: false }, ctx)).toMatch(/ne correspond pas/);
    expect(corpusReviewError({ decision: 'DISCARDED', audioMatchesText: false, comment: 'Bruit de fond', nativeDeclared: true }, ctx)).toBeNull();
  });
  it('état du clip : à écouter, écarté, puis gardé définitivement', () => {
    expect(clipState([])).toBe('TO_REVIEW');
    expect(clipState([{ decision: 'DISCARDED', created_at: '1' }])).toBe('DISCARDED');
    expect(clipState([{ decision: 'DISCARDED', created_at: '1' }, { decision: 'SELECTED', created_at: '2' }])).toBe('SELECTED');
  });
});
