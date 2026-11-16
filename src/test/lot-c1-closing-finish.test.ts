import { describe, expect, it } from 'vitest';
import { paymentAllowedAt } from '@/one/corporateChange';
import { lifeStages } from '@/one/lifeStage.server';
import { trustPassport } from '@/one/guidance';
import type { RecordItem } from '@/one/types';

const fakeDb = (rows: { business_id: string; change_type: string; status: string }[], error: unknown = null) => {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  Object.assign(chain, { select: self, in: self, eq: () => Promise.resolve({ data: error ? null : rows, error }) });
  return { from: () => chain } as never;
};

describe('fin de la fermeture : étape de vie partout', () => {
  it('une entreprise radiée ne peut plus rien payer', () => {
    for (const p of ['FORMALISATION', 'TPE', 'PME', 'UPGRADE']) expect(paymentAllowedAt('CLOSED', p)).not.toBeNull();
  });
  it('en fermeture, seuls les frais de création sont refusés', () => {
    expect(paymentAllowedAt('DISSOLVED', 'FORMALISATION')).not.toBeNull();
    expect(paymentAllowedAt('DISSOLVED', 'TPE')).toBeNull();
    expect(paymentAllowedAt('ACTIVE', 'FORMALISATION')).toBeNull();
  });
  it('l’étape vient seulement des modifications inscrites', async () => {
    const st = await lifeStages(fakeDb([
      { business_id: 'a', change_type: 'DISSOLUTION', status: 'APPLIED' },
      { business_id: 'b', change_type: 'DISSOLUTION', status: 'APPLIED' }, { business_id: 'b', change_type: 'CLOTURE', status: 'APPLIED' },
    ]), ['a', 'b', 'c']);
    expect([st.get('a'), st.get('b'), st.get('c')]).toEqual(['DISSOLVED', 'CLOSED', 'ACTIVE']);
  });
  it('une lecture impossible n’affiche jamais « active » par défaut', async () => {
    await expect(lifeStages(fakeDb([], { code: '500' }), ['a'])).rejects.toThrow();
  });
});

describe('passeport de confiance', () => {
  const form = (status: string): RecordItem => ({ id: 'f', businessId: 'b', kind: 'formalizations', title: 't', status, data: {}, createdAt: '', updatedAt: '' } as RecordItem);
  it('avant la preuve officielle, c’est le dossier qui est vérifié, pas l’existence de l’entreprise', () => {
    expect(trustPassport([form('APPROVED')], []).find(i => i.id === 'company')).toMatchObject({ label: 'Dossier de création', level: 'VERIFIED' });
    expect(trustPassport([form('OFFICIAL_PROOF_RECORDED')], []).find(i => i.id === 'company')).toMatchObject({ label: 'Existence de l’entreprise', level: 'OFFICIAL' });
  });
});
