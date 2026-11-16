// États financiers, lot 2 : lecture minimale d'un classeur Excel (.xlsx) — première feuille, valeurs seulement.
// Aucune formule ni macro n'est exécutée ; un fichier trop gros une fois décompressé est refusé (protection contre les fichiers piégés).
import PizZip from 'pizzip';
import type { Grid } from './efImport';

const MAX_XML = 40 * 1024 * 1024;
const MAX_CELLS = 600_000;

const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
  const k = e.toLowerCase();
  if (k === 'amp') return '&'; if (k === 'lt') return '<'; if (k === 'gt') return '>'; if (k === 'quot') return '"'; if (k === 'apos') return '\'';
  const code = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
  return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
});
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g)].map(m => decode(m[1] ?? '')).join('');
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

export class XlsxError extends Error {}

function read(zip: PizZip, path: string): string | null {
  const f = zip.file(path);
  if (!f) return null;
  const size = (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (typeof size === 'number' && size > MAX_XML) throw new XlsxError('Le classeur est trop volumineux.');
  const text = f.asText();
  if (text.length > MAX_XML) throw new XlsxError('Le classeur est trop volumineux.');
  return text;
}

export function readXlsxGrid(bytes: Uint8Array): Grid {
  let zip: PizZip;
  try { zip = new PizZip(bytes); } catch { throw new XlsxError('Ce fichier Excel est illisible. Enregistre-le de nouveau au format .xlsx ou .csv.'); }
  const workbook = read(zip, 'xl/workbook.xml');
  if (!workbook) throw new XlsxError('Ce fichier n’est pas un classeur Excel (.xlsx).');
  // Première feuille du classeur, d'après ses relations ; sinon sheet1.xml.
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const firstSheet = workbook.match(/<sheet\b[^>]*\br:id="([^"]+)"/);
  const rels = read(zip, 'xl/_rels/workbook.xml.rels');
  if (firstSheet && rels) {
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => r.includes(`Id="${firstSheet[1]}"`));
    const target = rel?.match(/Target="([^"]+)"/)?.[1];
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = read(zip, sheetPath);
  if (!sheet) throw new XlsxError('La première feuille du classeur est introuvable.');
  const sharedXml = read(zip, 'xl/sharedStrings.xml');
  const shared = sharedXml ? [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]!)) : [];
  const grid: Grid = [];
  let cells = 0;
  for (const rm of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rowNo = Number(rm[1]!.match(/\br="(\d+)"/)?.[1] ?? grid.length + 1) - 1;
    if (rowNo < 0 || rowNo > 200_000) continue;
    const row: (string | number)[] = [];
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (++cells > MAX_CELLS) throw new XlsxError('Le classeur contient trop de cellules.');
      const attrs = cm[1]!; const inner = cm[2] ?? '';
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const j = ref ? colIndex(ref) : row.length;
      if (j < 0 || j > 200) continue;
      const t = attrs.match(/\bt="([^"]+)"/)?.[1] ?? 'n';
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let value: string | number = '';
      if (t === 's') value = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') value = texts(inner);
      else if (t === 'str' || t === 'e') value = decode(v ?? '');
      else if (t === 'b') value = v === '1' ? 'VRAI' : 'FAUX';
      else if (v !== undefined && v !== '') { const n = Number(v); value = Number.isFinite(n) ? n : decode(v); }
      while (row.length < j) row.push('');
      row[j] = value;
    }
    while (grid.length < rowNo) grid.push([]);
    grid[rowNo] = row;
  }
  return grid;
}
