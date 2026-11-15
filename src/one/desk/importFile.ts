// Guichet V6.1 : import d'un fichier de recensement (CSV ou Excel déjà lu en lignes). Pure and browser-safe:
// every line is either kept with its line number or reported with its reason — never dropped silently.
import { censusError, type CensusInput } from './census';

export const IMPORT_MAX_LINES = 10_000;
export const IMPORT_CHUNK = 50;
/** Accepted column names (lower-case, accents removed) → census field. The first row is the header. */
export const IMPORT_COLUMNS: { field: keyof CensusInput; names: string[]; example: string }[] = [
  { field: 'firstName', names: ['prenom', 'prenoms', 'first name'], example: 'Awa' },
  { field: 'lastName', names: ['nom', 'nom de famille', 'last name'], example: 'Koné' },
  { field: 'usualName', names: ['nom usage', 'nom d usage', 'surnom', 'nom connu'], example: '' },
  { field: 'phone', names: ['telephone', 'tel', 'phone', 'whatsapp'], example: '+225 07 00 00 00 00' },
  { field: 'regionLabel', names: ['region'], example: 'Abidjan' },
  { field: 'city', names: ['ville', 'city'], example: 'Abidjan' },
  { field: 'commune', names: ['commune'], example: 'Adjamé' },
  { field: 'district', names: ['quartier'], example: 'Williamsville' },
  { field: 'location', names: ['lieu', 'repere', 'localisation'], example: 'Marché' },
  { field: 'language', names: ['langue'], example: 'Dioula' },
  { field: 'trade', names: ['activite', 'metier'], example: 'Vente de pagnes' },
  { field: 'sector', names: ['secteur'], example: 'COMMERCE' },
  { field: 'startedOn', names: ['debut', 'annee de debut', 'date de debut'], example: '2021' },
  { field: 'existing', names: ['existe', 'activite existante'], example: 'oui' },
  { field: 'workers', names: ['personnes', 'employes', 'travailleurs'], example: '2' },
  { field: 'partners', names: ['associes'], example: 'seul' },
  { field: 'hasRccm', names: ['rccm'], example: 'non' },
  { field: 'hasDfe', names: ['dfe', 'nif', 'numero fiscal'], example: 'non' },
  { field: 'needsLicense', names: ['agrement'], example: 'non' },
  { field: 'need', names: ['besoin'], example: 'FORMALIZATION' },
];
const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const YES = new Set(['oui', 'o', 'yes', 'y', '1', 'vrai', 'true', 'x']);
const NO = new Set(['non', 'n', 'no', '0', 'faux', 'false', '']);
const bool = (v: string) => YES.has(norm(v)) ? true : NO.has(norm(v)) ? false : undefined;

/** Reads a CSV text (comma or semicolon, quotes, BOM) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

export type ImportLine = { line: number; data: CensusInput };
export type ImportIssue = { line: number; reason: string };
export type ImportPlan = { lines: ImportLine[]; issues: ImportIssue[]; missing: string[]; unknown: string[] };

/** Maps the header, then checks every line with the same rules as the census form. Line numbers match the file. */
export function planImport(rows: readonly (readonly unknown[])[], today: string): ImportPlan {
  const header = (rows[0] ?? []).map(norm);
  const index = new Map<keyof CensusInput, number>();
  const unknown: string[] = [];
  header.forEach((h, i) => { const col = IMPORT_COLUMNS.find(c => c.names.includes(h)); if (col && !index.has(col.field)) index.set(col.field, i); else if (h) unknown.push(String(rows[0]![i])); });
  const missing = ['city', 'commune', 'trade', 'sector'].filter(f => !index.has(f as keyof CensusInput));
  if (!index.has('usualName') && !(index.has('firstName') && index.has('lastName'))) missing.unshift('firstName');
  const lines: ImportLine[] = [], issues: ImportIssue[] = [];
  if (missing.length) return { lines, issues, missing, unknown };
  const body = rows.slice(1);
  if (body.length > IMPORT_MAX_LINES) { issues.push({ line: IMPORT_MAX_LINES + 2, reason: `Le fichier dépasse ${IMPORT_MAX_LINES.toLocaleString('fr-FR')} lignes : coupe-le en plusieurs fichiers.` }); }
  body.slice(0, IMPORT_MAX_LINES).forEach((cells, k) => {
    const line = k + 2;
    const get = (f: keyof CensusInput) => { const i = index.get(f); return i === undefined ? '' : String(cells[i] ?? '').trim(); };
    const workers = get('workers');
    const partners = norm(get('partners'));
    const data: CensusInput = {
      firstName: get('firstName'), lastName: get('lastName'), usualName: get('usualName'), phone: get('phone') || undefined, regionLabel: get('regionLabel'), city: get('city'),
      commune: get('commune'), district: get('district'), location: get('location'), language: get('language') || 'Français', channel: 'CAMPAIGN',
      trade: get('trade'), sector: get('sector').toUpperCase(), startedOn: get('startedOn'), existing: index.has('existing') ? bool(get('existing')) : true,
      workers: workers === '' ? 1 : Number(workers), partners: partners === '' || partners.startsWith('seul') ? 'ALONE' : partners.startsWith('plusieurs') || partners.startsWith('avec') ? 'SEVERAL' : partners,
      hasRccm: bool(get('hasRccm')), hasDfe: bool(get('hasDfe')), needsLicense: bool(get('needsLicense')), otherProof: '', need: get('need').toUpperCase() || 'FORMALIZATION', infoGiven: true,
    };
    const err = censusError(data, today);
    if (err) issues.push({ line, reason: err }); else lines.push({ line, data });
  });
  return { lines, issues, missing, unknown };
}
/** Template file (header + one example line) the agency fills in Excel. */
export const importTemplate = () => [IMPORT_COLUMNS.map(c => c.names[0]!), IMPORT_COLUMNS.map(c => c.example)];
