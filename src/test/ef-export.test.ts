import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { PDFDocument } from 'pdf-lib';
import { buildStatements } from '@/one/efStatements';
import { amountText, statementsPdf, statementsXlsx } from '@/one/efExport.server';
import type { BalanceLine } from '@/one/efImport';

const L = (a: string, d: number, c = 0): BalanceLine => ({ r: 0, a, l: a, od: 0, oc: 0, md: 0, mc: 0, cd: d * 100, cc: c * 100 });
const N = [L('101000', 0, 1_000_000), L('244000', 600_000), L('284400', 0, 100_000), L('311000', 50_000), L('411000', 200_000), L('401000', 0, 150_000), L('521000', 670_000), L('571000', 30_000),
  L('701000', 0, 2_000_000), L('601000', 900_000), L('603100', 0, 50_000), L('622000', 300_000), L('661000', 400_000), L('641000', 50_000), L('681000', 100_000)];
const meta = { businessName: 'Entreprise Test', taxpayerId: null, fiscalYear: 2025, version: 1, createdAt: '2026-11-20T10:00:00Z', firstFiscalYear: false };

describe('Fichiers des états (lot 3)', () => {
  const s = buildStatements({ regime: 'NORMAL', fiscalYear: 2025, firstFiscalYear: false, n: { lines: N, hasOpening: false }, n1: null });
  it('N-1 absent s’écrit « n.d. », jamais 0', () => {
    expect(amountText(null)).toBe('n.d.');
    expect(amountText(300_000_00)).toBe('300 000');
  });
  it('l’Excel contient la mention projet non validé et la valeur « non disponible » pour N-1', () => {
    const zip = new PizZip(statementsXlsx(s, meta));
    expect(zip.file('xl/worksheets/sheet1.xml')!.asText()).toContain('PROJET NON VALIDÉ');
    const actif = zip.file('xl/worksheets/sheet2.xml')!.asText();
    expect(actif).toContain('non disponible');
    expect(actif).toContain('<v>1450000</v>'); // total actif net BZ en FCFA
  });
  it('le PDF se relit et a plusieurs pages', async () => {
    const pdf = await PDFDocument.load(await statementsPdf(s, meta));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});
