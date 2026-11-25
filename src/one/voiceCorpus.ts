// Corpus vocaux publiés sous licence libre (Mozilla Common Voice, CC0) — règles pures partagées
// par le back-office (lecture du fichier TSV), le serveur (contrôles) et les tests.
// Un clip importé n'est jamais joué dans Djeli : il attend la sélection et la traduction par un
// locuteur natif, puis entre dans la bibliothèque où une autre personne doit encore le valider.
import { isVoiceIntent, PHRASE_ROLES } from './nativeVoice';

export const CORPUS_LANGS = ['dyu'] as const;
export type CorpusLang = (typeof CORPUS_LANGS)[number];
export const isCorpusLang = (l: unknown): l is CorpusLang => CORPUS_LANGS.includes(l as CorpusLang);
export const CORPUS_LICENCE = 'CC0-1.0';
export const CORPUS_LICENCE_LABEL = 'Creative Commons Zéro (CC0) — interdiction de chercher à identifier les locuteurs';
/** Tranches d'âge déclarées majeures. Les clips « teens » ou sans âge déclaré ne sont jamais importés. */
export const ADULT_AGES = ['twenties', 'thirties', 'fourties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'] as const;
export const CORPUS_VERSION_RE = /^cv-corpus-[0-9.]+-\d{4}-\d{2}-\d{2}$/;
export const CORPUS_CLIP_MAX_BYTES = 2 * 1024 * 1024;

export interface CommonVoiceRow { client_id: string; path: string; sentence_id: string; sentence: string; up_votes: string; down_votes: string; age: string; locale: string }
/** Lit un fichier TSV Common Voice (validated.tsv) ; les colonnes sont repérées par leur nom. */
export function parseCommonVoiceTsv(text: string): CommonVoiceRow[] {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.length);
  const head = (lines.shift() ?? '').split('\t');
  const need = ['client_id', 'path', 'sentence_id', 'sentence', 'up_votes', 'down_votes', 'age', 'locale'] as const satisfies readonly (keyof CommonVoiceRow)[];
  if (!need.every(c => head.includes(c))) throw new Error('Ce fichier n’est pas un fichier TSV Common Voice (colonnes manquantes).');
  return lines.map(l => { const cells = l.split('\t'); return Object.fromEntries(need.map(c => [c, cells[head.indexOf(c)] ?? ''])) as Record<(typeof need)[number], string>; });
}

export type Exclusion = 'LOCALE' | 'AGE' | 'VOTES' | 'FORMAT';
export const EXCLUSION_LABEL: Record<Exclusion, string> = { LOCALE: 'Autre langue', AGE: 'Âge non déclaré ou mineur', VOTES: 'Pas assez de votes favorables', FORMAT: 'Ligne illisible' };
/** Pourquoi une ligne n'est pas importable (null = importable). */
export function exclusion(r: CommonVoiceRow, lang: CorpusLang): Exclusion | null {
  if (r.locale !== lang) return 'LOCALE';
  if (!new RegExp(`^common_voice_${lang}_\\d{1,12}\\.mp3$`).test(r.path) || !/^[a-f0-9]{16,128}$/.test(r.sentence_id) || !r.client_id || !r.sentence.trim() || r.sentence.trim().length > 500) return 'FORMAT';
  if (!(ADULT_AGES as readonly string[]).includes(r.age)) return 'AGE';
  const up = Number(r.up_votes), down = Number(r.down_votes);
  if (!Number.isInteger(up) || !Number.isInteger(down) || up < 2 || up <= down) return 'VOTES';
  return null;
}
export function importPlan(rows: CommonVoiceRow[], lang: CorpusLang) {
  const eligible: CommonVoiceRow[] = []; const excluded: Record<Exclusion, number> = { LOCALE: 0, AGE: 0, VOTES: 0, FORMAT: 0 };
  for (const r of rows) { const e = exclusion(r, lang); if (e) excluded[e]++; else eligible.push(r); }
  return { eligible, excluded, contributors: new Set(eligible.map(r => r.client_id)).size };
}

export interface CorpusImportInput { lang: unknown; corpusVersion: unknown; path: unknown; sentenceId: unknown; sentence: unknown; clientId: unknown; age: unknown; upVotes: unknown; downVotes: unknown; durationMs?: unknown; licenceConfirmed: unknown; noReidentification: unknown }
export function corpusImportError(b: CorpusImportInput): string | null {
  if (!isCorpusLang(b.lang)) return 'Langue de corpus non prise en charge.';
  if (typeof b.corpusVersion !== 'string' || !CORPUS_VERSION_RE.test(b.corpusVersion)) return 'Version du corpus invalide (ex. cv-corpus-27.0-2026-09-11).';
  if (b.licenceConfirmed !== true) return 'Confirme que la licence CC0 du corpus a été vérifiée.';
  if (b.noReidentification !== true) return 'Confirme que personne ne cherchera à identifier les locuteurs.';
  const row: CommonVoiceRow = { client_id: String(b.clientId ?? ''), path: String(b.path ?? ''), sentence_id: String(b.sentenceId ?? ''), sentence: String(b.sentence ?? ''), up_votes: String(b.upVotes ?? ''), down_votes: String(b.downVotes ?? ''), age: String(b.age ?? ''), locale: String(b.lang) };
  if (!/^[a-f0-9]{32,256}$/.test(row.client_id)) return 'Identifiant anonyme du contributeur invalide.';
  const e = exclusion(row, b.lang);
  return e ? `Clip non importable : ${EXCLUSION_LABEL[e].toLowerCase()}.` : null;
}

export interface CorpusReviewInput { decision: unknown; audioMatchesText: unknown; intent?: unknown; role?: unknown; dialect?: unknown; translationFr?: unknown; comment: unknown; nativeDeclared: unknown }
const txt = (v: unknown, max: number, min = 1) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
/** Sélection et traduction : un locuteur natif écoute, garde ou écarte le clip, et écrit lui-même la traduction. */
export function corpusReviewError(b: CorpusReviewInput, ctx: { actorId: string; importedBy: string }): string | null {
  if (b.decision !== 'SELECTED' && b.decision !== 'DISCARDED') return 'Choisis de garder ou d’écarter ce clip.';
  if (b.nativeDeclared !== true) return 'La sélection et la traduction sont faites par un locuteur natif : confirme que tu parles cette langue.';
  if (typeof b.audioMatchesText !== 'boolean') return 'Indique si la voix dit bien la phrase écrite.';
  if (!txt(b.comment, 1000, 3)) return 'Le commentaire est obligatoire (3 à 1000 caractères).';
  if (b.decision === 'DISCARDED') return null;
  if (!b.audioMatchesText) return 'Un clip dont la voix ne correspond pas au texte ne peut pas être gardé.';
  if (!isVoiceIntent(b.intent)) return 'Choisis le besoin d’entrepreneur auquel la phrase répond.';
  if (!(String(b.role) in PHRASE_ROLES)) return 'Indique qui prononce la phrase dans Djeli.';
  if (!(b.dialect === undefined || b.dialect === '' || txt(b.dialect, 80))) return 'Variante : 80 caractères au plus.';
  if (!txt(b.translationFr, 500)) return 'Écris la traduction française de la phrase (500 caractères au plus).';
  if (ctx.actorId === ctx.importedBy) return 'La personne qui a importé le corpus ne peut pas sélectionner ni traduire ses clips : un locuteur natif s’en charge.';
  return null;
}

export type ClipState = 'TO_REVIEW' | 'SELECTED' | 'DISCARDED';
export const CLIP_STATE_LABEL: Record<ClipState, string> = { TO_REVIEW: 'À écouter par un locuteur natif', SELECTED: 'Gardé et traduit — validation dans la bibliothèque', DISCARDED: 'Écarté' };
export function clipState(reviews: { decision: string; created_at: string }[]): ClipState {
  if (reviews.some(r => r.decision === 'SELECTED')) return 'SELECTED';
  return reviews.length ? 'DISCARDED' : 'TO_REVIEW';
}
