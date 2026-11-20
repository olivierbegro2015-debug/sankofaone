import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { analyzeSource, decodeText, detectFileFormat, parseAmount, parseDate, parseDelimited, type BalanceLine } from '@/one/efImport';
import { readXlsxGrid } from '@/one/efXlsx';
import { runEfChecks, efChecksSummary, type ChecksInput } from '@/one/efChecks';
import { MAIN_ACCOUNTS, mainAccount } from '@/one/syscohadaChart';
import { EF_RULEPACK } from '@/one/financialStatements';

const ok = (a: ReturnType<typeof analyzeSource>) => { if (!a.ok) throw new Error(a.message); return a; };
const csv = (rows: string[]) => parseDelimited(rows.join('\r\n'));
const BAL = ['N° compte;Intitulé;Solde débit;Solde crédit', '101000;Capital;;1 000 000', '521000;Banque;700 000;', '571000;Caisse;300 000;', 'Total;;1 000 000;1 000 000'];

const base = (over: Partial<ChecksInput> = {}): ChecksInput => ({ fiscalYear: 2025, regime: 'SMT', rulepack: EF_RULEPACK, expectedRulepack: EF_RULEPACK, firstFiscalYear: false, identity: { formed: true, taxpayerId: true }, ...over });
const bal = (lines: Partial<BalanceLine>[], extra: Partial<{ hasOpening: boolean; hasMovements: boolean; yearsSeen: number[]; currencyHints: string[] }> = {}) => ({
  lines: lines.map((l, i) => ({ r: i + 2, a: '', l: '', od: 0, oc: 0, md: 0, mc: 0, cd: 0, cc: 0, ...l })) as BalanceLine[],
  hasOpening: false, hasMovements: false, yearsSeen: [], currencyHints: [], ...extra,
});
const check = (list: ReturnType<typeof runEfChecks>, code: string) => list.find(c => c.code === code)!;

describe('États financiers lot 2 — lecture des fichiers', () => {
  it('amounts: French and English formats, signs; empty is not zero-by-guess and text is refused', () => {
    expect(parseAmount('1 234 567,50')).toBe(123456750);
    expect(parseAmount('1.234.567')).toBe(123456700);
    expect(parseAmount('1,234,567.25')).toBe(123456725);
    expect(parseAmount('(2 500)')).toBe(-250000);
    expect(parseAmount('2500-')).toBe(-250000);
    expect(parseAmount('12,5')).toBe(1250);
    expect(parseAmount(1500.5)).toBe(150050);
    expect(parseAmount('')).toBe('EMPTY');
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12,34,5')).toBeNull();
  });

  it('dates: dd/mm/yyyy, ISO and Excel serial numbers; impossible dates are refused', () => {
    expect(parseDate('31/12/2025')).toBe('2025-12-31');
    expect(parseDate('2025-03-01')).toBe('2025-03-01');
    expect(parseDate(45658)).toBe('2025-01-01');
    expect(parseDate('31/02/2025')).toBeNull();
  });

  it('Windows-1252 exports (Sage) are decoded, UTF-8 stays UTF-8', () => {
    expect(decodeText(new Uint8Array([0x49, 0x6e, 0x74, 0x69, 0x74, 0x75, 0x6c, 0xe9]))).toEqual({ text: 'Intitulé', encoding: 'WINDOWS-1252' });
    expect(decodeText(new TextEncoder().encode('Intitulé')).encoding).toBe('UTF-8');
  });

  it('old .xls / binary files are refused, xlsx and text are recognised', () => {
    expect(detectFileFormat(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).toBeNull();
    expect(detectFileFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe('XLSX');
    expect(detectFileFormat(new TextEncoder().encode('a;b'))).toBe('CSV');
  });

  it('a balance is read with its columns; the total row is skipped, not counted twice', () => {
    const a = ok(analyzeSource('BALANCE_N', csv(BAL)));
    expect(a.balance.map(l => l.a)).toEqual(['101000', '521000', '571000']);
    expect(a.totals.closeD).toBe(100000000);
    expect(a.totals.closeC).toBe(100000000);
    expect(a.skipped.some(s => /total/i.test(s.reason))).toBe(true);
  });

  it('a Sage export with a title line and a two-row header is understood', () => {
    const grid = csv(['Balance générale au 31/12/2025', ';;Mouvements;;Soldes;', 'Compte;Intitulé;Débit;Crédit;Débit;Crédit', '601000;Achats;500 000;;500 000;', '701000;Ventes;;500 000;;500 000']);
    const a = ok(analyzeSource('BALANCE_N', grid));
    expect(a.hasMovements).toBe(true);
    expect(a.closingSource).toBe('COLUMNS');
    expect(a.yearsSeen).toEqual([2025]);
  });

  it('an unreadable amount or account rejects the row (nothing imported silently)', () => {
    const a = ok(analyzeSource('BALANCE_N', csv([...BAL.slice(0, 3), '571000;Caisse;trois cents;'])));
    expect(a.rejects).toEqual([{ row: 4, reason: 'Montant illisible', value: 'trois cents' }]);
  });

  it('an account listed twice in a balance is a duplicate', () => {
    const a = ok(analyzeSource('BALANCE_N', csv([...BAL.slice(0, 3), '521000;Banque bis;1;'])));
    expect(a.rejects.some(r => r.reason === 'Compte en double dans la balance')).toBe(true);
  });

  it('swapped columns can be corrected by hand (same file, chosen mapping)', () => {
    const grid = csv(['A;B;C;D', '101000;Capital;;1000', '521000;Banque;1000;']);
    expect(analyzeSource('BALANCE_N', grid).ok).toBe(false);
    const a = ok(analyzeSource('BALANCE_N', grid, { headerRow: 0, columns: { account: 0, label: 1, closeD: 2, closeC: 3 } }));
    expect(a.totals.closeD).toBe(100000);
    expect(analyzeSource('BALANCE_N', grid, { headerRow: 0, columns: { account: 0, closeD: 9, closeC: 3 } }).ok).toBe(false);
  });

  it('a general ledger keeps date, journal, voucher and flags identical rows', () => {
    const a = ok(analyzeSource('GRAND_LIVRE', csv(['Date;Journal;N° pièce;Compte;Libellé écriture;Débit;Crédit', '02/01/2025;VT;F001;411000;Vente;100;', '02/01/2025;VT;F001;411000;Vente;100;'])));
    expect(a.ledger[0]).toMatchObject({ d: '2025-01-02', j: 'VT', p: 'F001', a: '411000', l: 'Vente', db: 10000 });
    expect(a.warnings).toHaveLength(1);
  });

  it('an Excel workbook is read without running anything', () => {
    const zip = new PizZip();
    zip.file('xl/workbook.xml', '<workbook><sheets><sheet name="Balance" sheetId="1" r:id="rId1"/></sheets></workbook>');
    zip.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
    zip.file('xl/sharedStrings.xml', '<sst><si><t>Compte</t></si><si><t>Solde débit</t></si><si><t>Solde crédit</t></si></sst>');
    zip.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2"><v>521000</v></c><c r="B2"><v>2500.5</v></c></row><row r="3"><c r="A3"><v>101000</v></c><c r="C3"><f>B2</f><v>2500.5</v></c></row></sheetData></worksheet>');
    const grid = readXlsxGrid(zip.generate({ type: 'uint8array' }));
    const a = ok(analyzeSource('BALANCE_N', grid));
    expect(a.totals).toMatchObject({ closeD: 250050, closeC: 250050 });
  });
});

describe('États financiers lot 2 — contrôles C01 à C12', () => {
  it('the chart has the 2-digit SYSCOHADA accounts, including 55 (electronic money)', () => {
    expect(MAIN_ACCOUNTS['55']).toMatch(/monnaie électronique/);
    expect(mainAccount('5551')).toBe('55');
    expect(mainAccount('2001')).toBeNull();
    expect(mainAccount('7401')).toBeNull();
  });

  it('there are always 12 checks, and future ones never show as passed', () => {
    const c = runEfChecks(base());
    expect(c.map(x => x.code)).toEqual(['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10', 'C11', 'C12']);
    expect(check(c, 'C03').status).toBe('NON_DISPONIBLE'); // lot 3 : calculé sur le bilan, jamais « réussi » sans balance
    expect(check(c, 'C10').status).toBe('A_VENIR');
  });

  it('C01 blocks an unbalanced trial balance', () => {
    const c = runEfChecks(base({ n: bal([{ a: '521000', cd: 1000 }, { a: '101000', cc: 900 }]) }));
    expect(check(c, 'C01').status).toBe('BLOQUANT');
    expect(efChecksSummary(c).ready).toBe(false);
  });

  it('C02 blocks unknown accounts', () => {
    expect(check(runEfChecks(base({ n: bal([{ a: '201000', cd: 10 }, { a: '101000', cc: 10 }]) })), 'C02').status).toBe('BLOQUANT');
  });

  it('C04 compares account 13 with the result of classes 6 to 8', () => {
    const lines = [{ a: '701000', cc: 1000 }, { a: '601000', cd: 600 }, { a: '131000', cc: 500 }, { a: '521000', cd: 100 }];
    expect(check(runEfChecks(base({ n: bal(lines) })), 'C04').status).toBe('BLOQUANT');
    expect(check(runEfChecks(base({ n: bal([{ a: '701000', cc: 1000 }, { a: '601000', cd: 600 }, { a: '521000', cd: 400 }]) })), 'C04').values?.[0]).toEqual(['Bénéfice', '4 FCFA']);
  });

  it('C05 compares the opening of N with the closing of N-1', () => {
    const n1 = bal([{ a: '521000', cd: 1000 }, { a: '101000', cc: 1000 }]);
    const good = bal([{ a: '521000', od: 1000, cd: 1000 }, { a: '101000', oc: 1000, cc: 1000 }], { hasOpening: true });
    const bad = bal([{ a: '521000', od: 900, cd: 900 }, { a: '101000', oc: 900, cc: 900 }], { hasOpening: true });
    expect(check(runEfChecks(base({ n: good, n1 })), 'C05').status).toBe('OK');
    expect(check(runEfChecks(base({ n: bad, n1 })), 'C05').status).toBe('BLOQUANT');
  });

  it('C06 does not apply to SMT (no normal-system cash-flow statement)', () => {
    expect(check(runEfChecks(base({ regime: 'SMT' })), 'C06').status).toBe('NON_APPLICABLE');
    expect(check(runEfChecks(base({ regime: 'NORMAL' })), 'C06').status).toBe('NON_DISPONIBLE');
  });

  it('C07 blocks balances on the wrong side; C08 blocks a negative cash box', () => {
    const c = runEfChecks(base({ n: bal([{ a: '281000', cd: 10 }, { a: '571000', cc: 10 }]) }));
    expect(check(c, 'C07').status).toBe('BLOQUANT');
    expect(check(c, 'C08').status).toBe('BLOQUANT');
  });

  it('C08 blocks a ledger that does not match the balance', () => {
    const n = bal([{ a: '521000', cd: 1000, md: 1000 }, { a: '701000', cc: 1000, mc: 1000 }], { hasMovements: true });
    const gl = { lines: [{ r: 2, d: '2025-01-02', j: 'BQ', p: 'P1', a: '521000', l: '', db: 900, cr: 0 }, { r: 3, d: '2025-01-02', j: 'BQ', p: 'P1', a: '701000', l: '', db: 0, cr: 900 }], currencyHints: [] };
    expect(check(runEfChecks(base({ n, gl })), 'C08').status).toBe('BLOQUANT');
  });

  it('C09 blocks without proof of registration or taxpayer number', () => {
    expect(check(runEfChecks(base({ identity: { formed: true, taxpayerId: false } })), 'C09').status).toBe('BLOQUANT');
    expect(check(runEfChecks(base({ identity: { formed: false, taxpayerId: true } })), 'C09').status).toBe('BLOQUANT');
  });

  it('C11: a missing N-1 is « non disponible » and blocks, never replaced by zero; a declared first year does not apply', () => {
    const c = runEfChecks(base({ n: bal([{ a: '521000', cd: 1 }, { a: '101000', cc: 1 }]) }));
    expect(check(c, 'C11')).toMatchObject({ status: 'BLOQUANT', message: expect.stringContaining('non disponible') });
    expect(check(c, 'C05').status).toBe('NON_DISPONIBLE');
    expect(check(runEfChecks(base({ firstFiscalYear: true })), 'C11').status).toBe('NON_APPLICABLE');
  });

  it('C12 blocks another currency and ledger entries outside the year', () => {
    expect(check(runEfChecks(base({ n: bal([], { currencyHints: ['Montants en EUR'] }) })), 'C12').status).toBe('BLOQUANT');
    const gl = { lines: [{ r: 2, d: '2024-12-31', j: 'OD', p: 'X', a: '521000', l: '', db: 1, cr: 0 }], currencyHints: [] };
    expect(check(runEfChecks(base({ gl })), 'C12').status).toBe('BLOQUANT');
  });

  it('a clean SMT file with a declared first year has no blocking point', () => {
    const n = bal([{ a: '521000', cd: 1000 }, { a: '101000', cc: 1000 }]);
    expect(efChecksSummary(runEfChecks(base({ n, firstFiscalYear: true }))).blocking).toBe(0);
  });
});
