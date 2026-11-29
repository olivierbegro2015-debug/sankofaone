import { describe, expect, it, vi } from 'vitest';
import { staffChangeRoutes } from '@/one/corporateChange.server';

describe('réduction : délai appliqué côté serveur', () => {
  it('refuse la finalisation sans publication ni opposition vérifiée, avant toute écriture', async () => {
    const rpc = vi.fn();
    const row = { id: '11111111-1111-4111-8111-111111111111', business_id: '22222222-2222-4222-8222-222222222222', country: 'CI', status: 'FILED', revision: 1, change_type: 'REDUCTION', answers: { cause: 'REFUND' } };
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }) }), rpc };
    const ctx = { db, q: async (p: Promise<{ data: unknown }>) => (await p).data, actor: { id: 'staff' } };
    await expect(staffChangeRoutes(ctx as never, { global: true, countries: [] }, 'POST', ['admin', 'changes', row.id, 'apply'], { revision: 1, authenticityChecked: true, proofDocumentId: '33333333-3333-4333-8333-333333333333', note: 'Vérification' })).rejects.toThrow(/30 jours/);
    expect(rpc).not.toHaveBeenCalled();
  });
});