import { describe, it, expect } from 'vitest';
import { AUTO_CHECK_LABEL, exportNotice, recordStatusLabel } from './reviewStatus';

describe('libellés honnêtes V5.4', () => {
  it('un contrôle automatique n’est jamais présenté comme une revue humaine', () => {
    expect(recordStatusLabel({ status: 'APPROVED', data: { autoValidated: true } })).toBe(AUTO_CHECK_LABEL);
    expect(recordStatusLabel({ status: 'APPROVED', data: {} })).not.toBe(AUTO_CHECK_LABEL);
  });
  it('une facture préparée en Côte d’Ivoire est marquée non certifiée FNE', () => {
    expect(exportNotice('invoices', 'CI')).toBe('Document préparatoire — non certifié FNE');
    expect(exportNotice('invoices', 'SN')).not.toContain('FNE');
  });
  it('facture : brouillon, vérification interne et validation interne ne se confondent ni avec une certification ni avec un paiement', () => {
    expect(recordStatusLabel({ kind: 'invoices', status: 'DRAFT' })).toBe('Brouillon');
    expect(recordStatusLabel({ kind: 'invoices', status: 'IN_REVIEW' })).toBe('En vérification interne');
    expect(recordStatusLabel({ kind: 'invoices', status: 'APPROVED', data: {} })).toBe('Validée en interne');
    const auto = recordStatusLabel({ kind: 'invoices', status: 'APPROVED', data: { autoValidated: true } });
    expect(auto).toContain('contrôle automatique');
    for (const label of [auto, recordStatusLabel({ kind: 'invoices', status: 'APPROVED', data: {} })]) expect(label).not.toMatch(/certifi|officiel|pay/i);
  });
});
