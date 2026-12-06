// DJELI Voice Studio : import de phrases (CSV, TSV, JSON), doublons et export du corpus. Pur et partagé navigateur/serveur.
import { phraseError, type PhraseInput } from './nativeVoice';

export const IMPORT_MAX_ROWS = 200;
export type ImportFormat = 'csv' | 'tsv' | 'json';
export interface ImportResult { rows: PhraseInput[]; errors: { line: number; message: string }[]; duplicates: { line: number; transcription: string }[] }

const ALIASES: Record<string, keyof PhraseInput> = {
  intent: 'intent', intention: 'intent', role: 'role', dialect: 'dialect', variante: 'dialect',
  transcription: 'transcription', texte: 'transcription', translation_fr: 'translationFr', translationfr: 'translationFr', traduction: 'translationFr', traduction_fr: 'translationFr', notes: 'notes',
};
/** Texte comparé pour les doublons : casse, accents, ponctuation et espaces ignorés. */
export function normText(v: unknown): string {
  return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
function splitLine(line: string, sep: string): string[] {
  if (sep === '\t') return line.split('\t');
  const out: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
function tableRows(text: string, sep: string): Record<string, string>[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const head = splitLine(lines[0]!, sep).map(h => h.trim().toLowerCase());
  return lines.slice(1).map(l => { const cells = splitLine(l, sep); return Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? '').trim()])); });
}

export function parsePhraseImport(text: string, format: ImportFormat, lang: string, existing: string[] = []): ImportResult {
  let raw: Record<string, unknown>[];
  if (format === 'json') {
    try { const j = JSON.parse(text); raw = Array.isArray(j) ? j : Array.isArray(j?.phrases) ? j.phrases : []; } catch { return { rows: [], errors: [{ line: 0, message: 'Fichier JSON illisible.' }], duplicates: [] }; }
  } else {
    const first = text.split(/\r?\n/)[0] ?? '';
    raw = tableRows(text, format === 'tsv' ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',');
  }
  if (raw.length > IMPORT_MAX_ROWS) return { rows: [], errors: [{ line: 0, message: `${IMPORT_MAX_ROWS} lignes au plus par fichier.` }], duplicates: [] };
  const seen = new Set(existing.map(normText));
  const res: ImportResult = { rows: [], errors: [], duplicates: [] };
  raw.forEach((r, i) => {
    const line = i + 2 - (format === 'json' ? 1 : 0);
    const p: PhraseInput = { lang, intent: '', role: 'DJELI', transcription: '', translationFr: '' };
    for (const [k, v] of Object.entries(r && typeof r === 'object' ? r : {})) { const key = ALIASES[k.trim().toLowerCase()]; if (key && key !== 'lang') (p as unknown as Record<string, unknown>)[key] = typeof v === 'string' ? v.trim() : v; }
    const err = phraseError(p);
    if (err) { res.errors.push({ line, message: err }); return; }
    const n = normText(p.transcription);
    if (seen.has(n)) { res.duplicates.push({ line, transcription: String(p.transcription) }); return; }
    seen.add(n); res.rows.push(p);
  });
  return res;
}

// ——— Export du corpus ———
export interface ExportItem { recordingId: string; lang: string; dialect: string; intent: string; transcription: string; translationFr: string; speakerRef: string; durationMs: number | null; mime: string; sha256: string; rightsType: string }
/** Seules les voix validées dont le locuteur a autorisé l'entraînement ET l'usage commercial, sans retrait. Aucune donnée d'identité. */
export function exportEligible(sp: { consent_training: boolean; consent_commercial: boolean; withdrawn_at: string | null } | undefined, state: string): boolean {
  return Boolean(sp && state === 'VALIDATED' && sp.consent_training && sp.consent_commercial && !sp.withdrawn_at);
}
const cell = (v: unknown) => { const raw = String(v ?? ''); const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function corpusCsv(items: ExportItem[]): string {
  const cols: (keyof ExportItem)[] = ['recordingId', 'lang', 'dialect', 'intent', 'transcription', 'translationFr', 'speakerRef', 'durationMs', 'mime', 'sha256', 'rightsType'];
  return [cols.join(','), ...items.map(i => cols.map(c => cell(i[c])).join(','))].join('\n');
}
