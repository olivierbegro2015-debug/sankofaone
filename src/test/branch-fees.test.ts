import { describe, it, expect } from 'vitest';
import { formalizationFee } from '@/one/simulator';
import { readFileSync } from 'node:fs';
describe('tarifs succursale et société étrangère', () => {
  it('succursale 100 000, bureau étranger 150 000', () => {
    expect(formalizationFee('SUCCURSALE')).toBe(100_000);
    expect(formalizationFee('BUREAU_REP')).toBe(150_000);
    expect(formalizationFee('FILIALE_ETR')).toBe(150_000);
  });
  it('le paiement serveur demande les mêmes montants', () => {
    const sql = readFileSync('drizzle/migrations/0140_foreign_subsidiary_fee.sql', 'utf8');
    expect(sql).toContain("WHEN 'SUCCURSALE' THEN 100000");
    expect(sql).toContain("WHEN 'BUREAU_REP' THEN 150000");
    expect(sql).toContain("WHEN 'FILIALE_ETR' THEN 150000");
  });
});
import { piecesListFinal } from '@/one/legalStructures';
describe('validation juridique de la liste filiale étrangère', () => {
  it('reste provisoire tant qu’aucun juriste ne l’a validée', () => {
    expect(piecesListFinal('FILIALE_ETR')).toBe(false);
    expect(piecesListFinal('SUCCURSALE')).toBe(true);
  });
});
