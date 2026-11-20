import { describe, expect, it } from 'vitest';
import { buildStatements, statementsBlocking } from '@/one/efStatements';
import type { BalanceLine } from '@/one/efImport';

// Montants en centimes ; solde débiteur = cd, créditeur = cc.
const L = (a: string, d: number, c = 0, od = 0, oc = 0): BalanceLine => ({ r: 0, a, l: a, od: od * 100, oc: oc * 100, md: 0, mc: 0, cd: d * 100, cc: c * 100 });
// Balance équilibrée : capital 1 000 000, matériel 600 000 amorti 100 000, stock 50 000, clients 200 000,
// fournisseurs 150 000, banque 670 000, caisse 30 000 ; ventes 2 000 000, achats 900 000, variation stock -50 000,
// loyers 300 000, salaires 400 000, impôts 50 000, dotations 100 000 → résultat 300 000.
const N = [
  L('101000', 0, 1_000_000), L('244000', 600_000), L('284400', 0, 100_000), L('311000', 50_000), L('411000', 200_000),
  L('401000', 0, 150_000), L('521000', 670_000), L('571000', 30_000),
  L('701000', 0, 2_000_000), L('601000', 900_000), L('603100', 0, 50_000), L('622000', 300_000), L('661000', 400_000), L('641000', 50_000), L('681000', 100_000),
];
const v = (s: ReturnType<typeof buildStatements>, table: string, code: string, col = 0) => s.tables.find(t => t.key === table)!.rows.find(r => r.code === code)!.values[col];

describe('États du système normal', () => {
  const s = buildStatements({ regime: 'NORMAL', fiscalYear: 2025, firstFiscalYear: false, n: { lines: N, hasOpening: false }, n1: null });
  it('actif = passif = 1 450 000 FCFA', () => {
    expect(s.controls.actif).toBe(1_450_000_00);
    expect(s.controls.passif).toBe(1_450_000_00);
    expect(s.controls.balanced).toBe(true);
  });
  it('résultat net 300 000 FCFA, repris au passif (CJ)', () => {
    expect(v(s, 'RESULTAT', 'XI')).toBe(300_000_00);
    expect(v(s, 'PASSIF', 'CJ')).toBe(300_000_00);
    expect(s.controls.resultMatches).toBe(true);
  });
  it('matériel : brut 600 000, amortissements 100 000, net 500 000', () => {
    expect([v(s, 'ACTIF', 'AM', 0), v(s, 'ACTIF', 'AM', 1), v(s, 'ACTIF', 'AM', 2)]).toEqual([600_000_00, 100_000_00, 500_000_00]);
  });
  it('marge commerciale = ventes - achats + variation de stock = 1 150 000', () => {
    expect(v(s, 'RESULTAT', 'XA')).toBe(1_150_000_00);
  });
  it('N-1 absent : « non disponible » (null), jamais 0', () => {
    expect(v(s, 'ACTIF', 'BZ', 3)).toBeNull();
    expect(v(s, 'PASSIF', 'DZ', 1)).toBeNull();
    expect(s.tables.some(t => t.key === 'TFT')).toBe(false);
  });
  it('premier exercice : tableau des flux produit, trésorerie de fin = banque + caisse', () => {
    const f = buildStatements({ regime: 'NORMAL', fiscalYear: 2025, firstFiscalYear: true, n: { lines: N, hasOpening: false }, n1: null });
    expect(v(f, 'TFT', 'ZA')).toBe(0);
    expect(f.controls.tftCash?.balanceSheet).toBe(700_000_00);
    expect(v(f, 'TFT', 'ZH')).toBe(700_000_00); // flux reconstitués = trésorerie du bilan
  });
  it('un compte inconnu bloque la production', () => {
    const b = buildStatements({ regime: 'NORMAL', fiscalYear: 2025, firstFiscalYear: false, n: { lines: [...N, L('741000', 0, 10), L('571100', 10)], hasOpening: false }, n1: null });
    expect(statementsBlocking(b)).toBe(true);
  });
  it('une balance déséquilibrée bloque (actif ≠ passif)', () => {
    const b = buildStatements({ regime: 'NORMAL', fiscalYear: 2025, firstFiscalYear: false, n: { lines: [...N, L('571000', 5_000)], hasOpening: false }, n1: null });
    expect(b.controls.balanced).toBe(false);
    expect(statementsBlocking(b)).toBe(true);
  });
});

describe('États du SMT', () => {
  it('bilan SMT équilibré et résultat H = 300 000 FCFA', () => {
    const s = buildStatements({ regime: 'SMT', fiscalYear: 2025, firstFiscalYear: true, n: { lines: N, hasOpening: false }, n1: null });
    expect(v(s, 'ACTIF', 'GZ')).toBe(1_450_000_00);
    expect(v(s, 'PASSIF', 'HZ')).toBe(1_450_000_00);
    expect(v(s, 'RESULTAT', 'KZC')).toBe(300_000_00);
    expect(s.controls.resultMatches).toBe(true);
  });
  it('premier exercice : recettes = ventes - créances clients (2 000 000 - 200 000)', () => {
    const s = buildStatements({ regime: 'SMT', fiscalYear: 2025, firstFiscalYear: true, n: { lines: N, hasOpening: false }, n1: null });
    expect(v(s, 'RESULTAT', 'KA')).toBe(1_800_000_00);
    expect(v(s, 'RESULTAT', 'VB')).toBe(200_000_00);
    expect(v(s, 'RESULTAT', 'VC')).toBe(150_000_00);
  });
  it('sans N-1 ni ouverture : variations « non disponibles » (null)', () => {
    const s = buildStatements({ regime: 'SMT', fiscalYear: 2025, firstFiscalYear: false, n: { lines: N, hasOpening: false }, n1: null });
    expect(v(s, 'RESULTAT', 'VB')).toBeNull();
    expect(v(s, 'RESULTAT', 'KZC')).toBe(300_000_00);
  });
});
