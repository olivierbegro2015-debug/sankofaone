// États financiers, lot 2 : lecture des balances et du grand livre (CSV, texte, Excel, exports Sage et autres logiciels).
// Règles pures (navigateur pour l'aperçu, serveur pour l'import réel) : rien n'est corrigé ni deviné en silence.
// Montants en centimes entiers ; une cellule vide vaut « pas de montant », un texte illisible fait refuser l'import.
import { cleanAccount } from './syscohadaChart';

export const EF_IMPORT_VERSION = 'EF-IMPORT-2026-11-1';
export const EF_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const EF_MAX_LINES = { BALANCE: 10_000, GRAND_LIVRE: 30_000 } as const;
export type EfSourceKind = 'BALANCE_N' | 'BALANCE_N1' | 'GRAND_LIVRE';
export const EF_SOURCE_KINDS: EfSourceKind[] = ['BALANCE_N', 'BALANCE_N1', 'GRAND_LIVRE'];
export const EF_SOURCE_LABEL: Record<EfSourceKind, string> = { BALANCE_N: 'Balance de l’exercice', BALANCE_N1: 'Balance de l’exercice précédent (N-1)', GRAND_LIVRE: 'Grand livre de l’exercice' };
export const isEfSourceKind = (v: unknown): v is EfSourceKind => typeof v === 'string' && (EF_SOURCE_KINDS as string[]).includes(v);
export type Cell = string | number;
export type Grid = Cell[][];

// ---------- Fichiers texte ----------
const CP1252: Record<number, string> = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };
/** UTF-8 si le fichier est valide en UTF-8, sinon Windows-1252 (exports Sage et Excel « CSV »). */
export function decodeText(bytes: Uint8Array): { text: string; encoding: 'UTF-8' | 'WINDOWS-1252' } {
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''), encoding: 'UTF-8' }; }
  catch { let s = ''; for (const b of bytes) s += b >= 0x80 && b <= 0x9f ? CP1252[b] ?? '' : String.fromCharCode(b); return { text: s, encoding: 'WINDOWS-1252' }; }
}
/** XLSX (zip) ou texte ; un autre fichier binaire (ancien .xls, PDF, image) est refusé. */
export function detectFileFormat(bytes: Uint8Array): 'XLSX' | 'CSV' | null {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'XLSX';
  const head = bytes.subarray(0, 4096);
  if (head.includes(0)) return null;
  return 'CSV';
}
/** CSV / texte : séparateur détecté (; , tabulation ou |), guillemets respectés. */
export function parseDelimited(text: string): string[][] {
  const sample = text.split(/\r?\n/).slice(0, 30);
  const count = (sep: string) => sample.reduce((n, l) => n + (l.split('"').filter((_, i) => i % 2 === 0).join('').split(sep).length - 1), 0);
  const sep = [';', '\t', ',', '|'].map(s => [s, count(s)] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; continue; }
    if (ch === '"' && cell === '') { quoted = true; continue; }
    if (ch === sep) { row.push(cell); cell = ''; continue; }
    if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// ---------- Montants et dates ----------
/** Centimes entiers ; 'EMPTY' pour une cellule vide ; null si le texte n'est pas un montant. */
export function parseAmount(raw: Cell | undefined | null): number | 'EMPTY' | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && Math.abs(raw) < 1e15 ? Math.round(raw * 100) : null;
  let s = String(raw ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(/(fcfa|xof|cfa|f)$/i, '');
  if (s === '' || s === '-' || s === '—') return 'EMPTY';
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { negative = !negative; s = s.slice(0, -1); }
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1); } else if (s.startsWith('+')) s = s.slice(1);
  if (/^\d+(\.\d+)?e[+-]?\d+$/i.test(s)) { const n = Number(s); return Number.isFinite(n) && n < 1e15 ? Math.round((negative ? -n : n) * 100) : null; }
  if (!/^[\d.,']+$/.test(s) || !/\d/.test(s)) return null;
  s = s.replace(/'/g, '');
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  let normalized: string;
  if (lastDot >= 0 && lastComma >= 0) { const dec = lastDot > lastComma ? '.' : ','; const other = dec === '.' ? ',' : '.'; normalized = s.split(other).join('').replace(dec, '.'); if (normalized.split('.').length > 2) return null; }
  else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2 || /^[1-9]\d{0,2}$/.test(parts[0]!) && parts.slice(1).every(p => p.length === 3)) {
      if (!(/^\d{1,3}$/.test(parts[0]!) && parts.slice(1).every(p => /^\d{3}$/.test(p)))) return null;
      normalized = parts.join(''); // séparateur de milliers
    } else normalized = parts.join('.');
  } else normalized = s;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n >= 1e15) return null;
  return Math.round((negative ? -n : n) * 100);
}
const pad = (n: number) => String(n).padStart(2, '0');
/** Date ISO (aaaa-mm-jj) ou null : jj/mm/aaaa, jj-mm-aaaa, jj.mm.aaaa, jj/mm/aa, aaaa-mm-jj, ou numéro de série Excel. */
export function parseDate(raw: Cell | undefined | null): string | null {
  if (typeof raw === 'number') {
    if (!Number.isInteger(Math.floor(raw)) || raw < 20000 || raw > 80000) return null;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(raw) * 864e5);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(raw ?? '').trim().replace(/\s.*$/, '');
  let y: number, m: number, d: number, mt: RegExpMatchArray | null;
  if ((mt = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) { y = +mt[1]!; m = +mt[2]!; d = +mt[3]!; }
  else if ((mt = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) { d = +mt[1]!; m = +mt[2]!; y = +mt[3]!; if (y < 100) y += 2000; }
  else if (/^\d{5}$/.test(s)) return parseDate(Number(s));
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

// ---------- Colonnes ----------
export type BalanceRole = 'account' | 'label' | 'openD' | 'openC' | 'movD' | 'movC' | 'closeD' | 'closeC' | 'closeSigned';
export type LedgerRole = 'date' | 'journal' | 'piece' | 'account' | 'label' | 'debit' | 'credit';
export type Role = BalanceRole | LedgerRole;
export const ROLE_LABEL: Record<Role, string> = {
  account: 'Numéro de compte', label: 'Intitulé', openD: 'Ouverture débit', openC: 'Ouverture crédit', movD: 'Mouvements débit', movC: 'Mouvements crédit',
  closeD: 'Solde débit', closeC: 'Solde crédit', closeSigned: 'Solde (un seul chiffre, positif = débiteur)', date: 'Date', journal: 'Journal', piece: 'N° de pièce', debit: 'Débit', credit: 'Crédit',
};
export const BALANCE_ROLES: BalanceRole[] = ['account', 'label', 'openD', 'openC', 'movD', 'movC', 'closeD', 'closeC', 'closeSigned'];
export const LEDGER_ROLES: LedgerRole[] = ['date', 'journal', 'piece', 'account', 'label', 'debit', 'credit'];
export const rolesFor = (kind: EfSourceKind): Role[] => kind === 'GRAND_LIVRE' ? LEDGER_ROLES : BALANCE_ROLES;

export const normHeader = (v: Cell | undefined) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const isDebit = (h: string) => /\b(debit|debiteur|debiteurs|db|dr)\b/.test(h);
const isCredit = (h: string) => /\b(credit|crediteur|crediteurs|cr)\b/.test(h);
const isLabel = (h: string) => /\b(intitule|libelle|designation|nom)\b/.test(h);
const isAccount = (h: string) => !isLabel(h) && !/\btiers\b/.test(h) && (/\b(compte|comptes|account|cpt)\b/.test(h) || /^(n|no|numero|num)$/.test(h));

function roleOf(h: string, kind: EfSourceKind): Role | null {
  if (!h) return null;
  if (kind === 'GRAND_LIVRE') {
    if (/\bdate\b/.test(h)) return 'date';
    if (/\b(journal|jnl|jl)\b/.test(h)) return 'journal';
    if (isLabel(h)) return 'label';
    if (/\b(piece|pieces|reference|ref|ecriture)\b/.test(h)) return 'piece';
    if (/\bsolde\b/.test(h)) return null;
    if (isDebit(h)) return 'debit';
    if (isCredit(h)) return 'credit';
    if (isAccount(h)) return 'account';
    if (isLabel(h)) return 'label';
    return null;
  }
  const open = /\b(ouverture|nouveau|nouveaux|anouveau|report|initial|initiaux|debut)\b/.test(h);
  const close = /\b(solde|soldes|fin|final|finaux|cloture)\b/.test(h);
  if (isDebit(h)) return open ? 'openD' : close ? 'closeD' : 'movD';
  if (isCredit(h)) return open ? 'openC' : close ? 'closeC' : 'movC';
  if (close && !open) return 'closeSigned';
  if (isAccount(h)) return 'account';
  if (isLabel(h)) return 'label';
  return null;
}
/** En-tête sur deux lignes (« Mouvements » fusionné au-dessus de « Débit | Crédit ») : la ligne du dessus est reportée vers la droite. */
function headerTexts(grid: Grid, r: number): string[][] {
  const row = (grid[r] ?? []).map(normHeader);
  const above = r > 0 ? grid[r - 1] ?? [] : [];
  const carried: string[] = []; let last = '';
  for (let j = 0; j < Math.max(row.length, above.length); j++) { const v = normHeader(above[j]); if (v) last = v; carried.push(last); }
  return [row, row.map((h, j) => `${carried[j] ?? ''} ${h}`.trim())];
}
function assign(headers: string[], kind: EfSourceKind): Partial<Record<Role, number>> {
  const out: Partial<Record<Role, number>> = {};
  headers.forEach((h, j) => { const role = roleOf(h, kind); if (role && out[role] === undefined) out[role] = j; });
  return out;
}
const hasAmounts = (c: Partial<Record<Role, number>>, kind: EfSourceKind) => kind === 'GRAND_LIVRE'
  ? c.debit !== undefined && c.credit !== undefined
  : (c.closeD !== undefined && c.closeC !== undefined) || c.closeSigned !== undefined || (c.movD !== undefined && c.movC !== undefined);
const score = (c: Partial<Record<Role, number>>) => Object.keys(c).length;

/** Ligne d'en-tête et colonnes reconnues dans les 20 premières lignes, ou null. */
export function detectColumns(grid: Grid, kind: EfSourceKind): { headerRow: number; columns: Partial<Record<Role, number>> } | null {
  let best: { headerRow: number; columns: Partial<Record<Role, number>> } | null = null;
  for (let r = 0; r < Math.min(grid.length, 20); r++) {
    for (const headers of headerTexts(grid, r)) {
      const columns = assign(headers, kind);
      if (columns.account === undefined || !hasAmounts(columns, kind)) continue;
      if (!best || score(columns) > score(best.columns)) best = { headerRow: r, columns };
    }
    if (best) break;
  }
  return best;
}

// ---------- Lignes ----------
/** Ligne de balance (centimes). Le solde est toujours rangé en débit OU en crédit. */
export type BalanceLine = { r: number; a: string; l: string; od: number; oc: number; md: number; mc: number; cd: number; cc: number };
export type LedgerLine = { r: number; d: string; j: string; p: string; a: string; l: string; db: number; cr: number };
export type Issue = { row: number; reason: string; value?: string };
export type SourceTotals = { lines: number; openD: number; openC: number; movD: number; movC: number; closeD: number; closeC: number };
export type Analysis =
  | { ok: true; kind: EfSourceKind; headerRow: number; columns: Partial<Record<Role, number>>; headers: string[]; balance: BalanceLine[]; ledger: LedgerLine[]; rejects: Issue[]; skipped: Issue[]; warnings: Issue[]; totals: SourceTotals; hasOpening: boolean; hasMovements: boolean; closingSource: 'COLUMNS' | 'SIGNED' | 'COMPUTED' | null; yearsSeen: number[]; currencyHints: string[] }
  | { ok: false; code: 'EMPTY' | 'NO_COLUMNS' | 'TOO_MANY_LINES' | 'BAD_COLUMNS'; message: string };

const TOTAL_ROW = /\b(total|totaux|sous total|s total|report|a reporter|reporte|cumul|classe)\b/;
const CURRENCY = /(^|[^a-z])(eur|euro|euros|usd|dollar|dollars|gbp|ngn|ghs|cdf|mad|dzd|tnd|egp|kes)([^a-z]|$)|[€$£]/i;
const cellText = (v: Cell | undefined) => String(v ?? '').trim();

export function analyzeSource(kind: EfSourceKind, grid: Grid, override?: { headerRow: number; columns: Partial<Record<Role, number>> }): Analysis {
  const rows = grid.filter(r => r.some(c => cellText(c) !== ''));
  if (!rows.length) return { ok: false, code: 'EMPTY', message: 'Le fichier est vide.' };
  let headerRow: number, columns: Partial<Record<Role, number>>;
  if (override) {
    const width = Math.max(...grid.slice(0, 40).map(r => r.length));
    const allowed = rolesFor(kind);
    const bad = !Number.isInteger(override.headerRow) || override.headerRow < 0 || override.headerRow >= Math.min(grid.length, 40)
      || Object.entries(override.columns).some(([role, j]) => !allowed.includes(role as Role) || !Number.isInteger(j) || (j as number) < 0 || (j as number) >= width)
      || new Set(Object.values(override.columns)).size !== Object.values(override.columns).length;
    if (bad || override.columns.account === undefined || !hasAmounts(override.columns, kind)) return { ok: false, code: 'BAD_COLUMNS', message: 'Choisis au moins la colonne du numéro de compte et les colonnes des montants.' };
    ({ headerRow, columns } = override);
  } else {
    const found = detectColumns(grid, kind);
    if (!found) return { ok: false, code: 'NO_COLUMNS', message: 'Les colonnes du compte et des montants n’ont pas été trouvées. Choisis-les toi-même.' };
    ({ headerRow, columns } = found);
  }
  const headers = (grid[headerRow] ?? []).map(cellText);
  const yearsSeen = [...new Set(grid.slice(0, headerRow + 1).flatMap(r => r.flatMap(c => [...cellText(c).matchAll(/\b(20\d{2})\b/g)].map(m => Number(m[1])))))].sort();
  const currencyHints = [...new Set(grid.slice(0, headerRow + 1).flatMap(r => r.map(cellText).filter(t => CURRENCY.test(t))))].slice(0, 5);
  const rejects: Issue[] = [], skipped: Issue[] = [], warnings: Issue[] = [];
  const balance: BalanceLine[] = [], ledger: LedgerLine[] = [];
  const amountCols = (kind === 'GRAND_LIVRE' ? ['debit', 'credit'] : ['openD', 'openC', 'movD', 'movC', 'closeD', 'closeC', 'closeSigned']) as Role[];
  const amt = (row: Cell[], role: Role, rowNo: number): number => {
    const j = columns[role]; if (j === undefined) return 0;
    const v = parseAmount(row[j]);
    if (v === null) { rejects.push({ row: rowNo, reason: 'Montant illisible', value: cellText(row[j]).slice(0, 40) }); return 0; }
    return v === 'EMPTY' ? 0 : v;
  };
  for (let i = headerRow + 1; i < grid.length; i++) {
    const row = grid[i] ?? []; const rowNo = i + 1;
    if (!row.some(c => cellText(c) !== '')) continue;
    const rawAccount = cellText(row[columns.account!]);
    const label = columns.label !== undefined ? cellText(row[columns.label]).slice(0, 120) : '';
    const anyAmount = amountCols.some(r => columns[r] !== undefined && parseAmount(row[columns[r]!]) !== 'EMPTY');
    const account = cleanAccount(rawAccount);
    if (!account) {
      if (!anyAmount) { skipped.push({ row: rowNo, reason: 'Ligne sans compte ni montant (titre)' }); continue; }
      if (TOTAL_ROW.test(normHeader(rawAccount)) || TOTAL_ROW.test(normHeader(label)) || rawAccount === '') { skipped.push({ row: rowNo, reason: 'Ligne de total, non reprise', value: (rawAccount || label).slice(0, 40) }); continue; }
      rejects.push({ row: rowNo, reason: 'Numéro de compte illisible', value: rawAccount.slice(0, 40) }); continue;
    }
    if (account.length <= 2 && TOTAL_ROW.test(normHeader(label))) { skipped.push({ row: rowNo, reason: 'Ligne de total, non reprise', value: `${account} ${label}`.slice(0, 40) }); continue; }
    if (kind === 'GRAND_LIVRE') {
      if (columns.date !== undefined && cellText(row[columns.date]) === '' && TOTAL_ROW.test(normHeader(label))) { skipped.push({ row: rowNo, reason: 'Ligne de total, non reprise', value: label.slice(0, 40) }); continue; }
      const before = rejects.length;
      const db = amt(row, 'debit', rowNo), cr = amt(row, 'credit', rowNo);
      const date = columns.date !== undefined ? parseDate(row[columns.date]) : null;
      if (columns.date !== undefined && !date) rejects.push({ row: rowNo, reason: 'Date illisible', value: cellText(row[columns.date]).slice(0, 20) });
      if (rejects.length > before) continue;
      ledger.push({ r: rowNo, d: date ?? '', j: columns.journal !== undefined ? cellText(row[columns.journal]).slice(0, 20) : '', p: columns.piece !== undefined ? cellText(row[columns.piece]).slice(0, 40) : '', a: account, l: label, db, cr });
    } else {
      const before = rejects.length;
      const od = amt(row, 'openD', rowNo), oc = amt(row, 'openC', rowNo), md = amt(row, 'movD', rowNo), mc = amt(row, 'movC', rowNo);
      let net: number;
      if (columns.closeD !== undefined || columns.closeC !== undefined) net = amt(row, 'closeD', rowNo) - amt(row, 'closeC', rowNo);
      else if (columns.closeSigned !== undefined) net = amt(row, 'closeSigned', rowNo);
      else net = od - oc + md - mc;
      if (rejects.length > before) continue;
      balance.push({ r: rowNo, a: account, l: label, od, oc, md, mc, cd: net > 0 ? net : 0, cc: net < 0 ? -net : 0 });
    }
  }
  const limit = kind === 'GRAND_LIVRE' ? EF_MAX_LINES.GRAND_LIVRE : EF_MAX_LINES.BALANCE;
  if (balance.length + ledger.length > limit) return { ok: false, code: 'TOO_MANY_LINES', message: `Le fichier dépasse ${limit.toLocaleString('fr-FR')} lignes. Écris à l’équipe pour un import accompagné.` };
  if (kind !== 'GRAND_LIVRE') {
    const seen = new Map<string, number>();
    for (const l of balance) { const first = seen.get(l.a); if (first !== undefined) rejects.push({ row: l.r, reason: 'Compte en double dans la balance', value: `${l.a} (ligne ${first})` }); else seen.set(l.a, l.r); }
    const accounts = [...seen.keys()];
    for (const a of accounts) if (accounts.some(b => b !== a && b.startsWith(a))) { const l = balance.find(x => x.a === a)!; if (l.cd || l.cc) warnings.push({ row: l.r, reason: 'Compte et sous-comptes à la fois : vérifie qu’il ne s’agit pas d’un sous-total', value: a }); }
  } else {
    const keys = new Map<string, number>();
    for (const l of ledger) { const k = [l.d, l.j, l.p, l.a, l.l, l.db, l.cr].join('|'); const first = keys.get(k); if (first !== undefined) warnings.push({ row: l.r, reason: 'Ligne identique à une autre : doublon possible', value: `ligne ${first}` }); else keys.set(k, l.r); }
  }
  const sum = (f: (l: BalanceLine) => number) => balance.reduce((n, l) => n + f(l), 0);
  const totals: SourceTotals = kind === 'GRAND_LIVRE'
    ? { lines: ledger.length, openD: 0, openC: 0, movD: ledger.reduce((n, l) => n + l.db, 0), movC: ledger.reduce((n, l) => n + l.cr, 0), closeD: 0, closeC: 0 }
    : { lines: balance.length, openD: sum(l => l.od), openC: sum(l => l.oc), movD: sum(l => l.md), movC: sum(l => l.mc), closeD: sum(l => l.cd), closeC: sum(l => l.cc) };
  const hasOpening = columns.openD !== undefined && columns.openC !== undefined;
  const hasMovements = kind === 'GRAND_LIVRE' || (columns.movD !== undefined && columns.movC !== undefined);
  const closingSource = kind === 'GRAND_LIVRE' ? null : columns.closeD !== undefined || columns.closeC !== undefined ? 'COLUMNS' : columns.closeSigned !== undefined ? 'SIGNED' : 'COMPUTED';
  return { ok: true, kind, headerRow, columns, headers, balance, ledger, rejects, skipped, warnings, totals, hasOpening, hasMovements, closingSource, yearsSeen, currencyHints };
}

/** Montant affiché (FCFA, sans centimes s'ils sont nuls). */
export function fcfa(cents: number): string {
  const v = cents / 100;
  return `${v.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} FCFA`;
}
