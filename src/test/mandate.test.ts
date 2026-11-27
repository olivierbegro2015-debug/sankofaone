import { describe, it, expect } from 'vitest';
import { mandateTasks, seatProofLabel } from '@/one/mandate';
describe('mandat et siège', () => {
  it('le mandat suit les options choisies', () => {
    const base = mandateTasks('CI', 'SARL', {});
    expect(base.some(t => /DFE/.test(t))).toBe(false);
    const all = mandateTasks('CI', 'SARL', { dfeRequested: 'oui', importExportRequested: 'oui', circuit: 'notarie' });
    expect(all.some(t => /DFE/.test(t))).toBe(true);
    expect(all.some(t => /import-export/.test(t))).toBe(true);
    expect(all.some(t => /notaire/.test(t))).toBe(true);
  });
  it('hors Côte d’Ivoire, pas de CEPICI', () => expect(mandateTasks('SN', 'SARL', {}).join(' ')).not.toMatch(/CEPICI/));
  it('justificatif du siège selon le local', () => {
    expect(seatProofLabel({ hasLandlord: 'oui' })).toMatch(/bail/);
    expect(seatProofLabel({ hasLandlord: 'non', seatTenure: 'HEBERGE' })).toMatch(/hébergement/);
    expect(seatProofLabel({ hasLandlord: 'non', seatTenure: 'PROPRIETAIRE' })).toMatch(/propriété/);
    expect(seatProofLabel({ hasLandlord: 'non', seatTenure: 'DOMICILIE' })).toMatch(/domiciliation/);
  });
});
