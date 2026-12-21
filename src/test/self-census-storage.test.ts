import { describe, expect, it, vi } from 'vitest';
import { normalizeSelfCensus, censusDemographics } from '@/one/selfCensus';
import { censusDeskInCI, saveSelfCensus } from '@/one/selfCensus.server';

const input = { firstName: 'TEST', activity: 'activité fictive', commune: 'TEST', since: 'Y1_3', income: 'LT50', helpers: 0, hasIdCard: false, consentInfo: true, consentShare: true, consentDemographics: true, sex: 'FEMALE', ageBand: 'A25_34' };

function fakeDb(existing = false) {
  let stored: Record<string, unknown> = {};
  const chain: any = {
    select: vi.fn(() => chain), eq: vi.fn(() => chain), is: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => ({ data: existing ? { id: 'test' } : null, error: null })),
    insert: vi.fn(async (row: Record<string, unknown>) => { stored = row; return { error: null }; }),
    update: vi.fn((row: Record<string, unknown>) => { stored = row; return chain; }),
    then: (resolve: (v: unknown) => void) => resolve({ error: null }),
  };
  const db: any = { from: vi.fn(() => chain) };
  return { db, chain, row: () => stored };
}

describe('stockage du recensement facultatif', () => {
  it('un compte sans agence validée ne lit pas les statistiques du guichet', async () => {
    const db: any = { from: () => {
      const chain: any = { select: () => chain, eq: () => chain, in: () => chain, maybeSingle: async () => ({ data: null, error: null }) };
      return chain;
    } };
    expect(await censusDeskInCI(db, 'test')).toBe(false);
  });
  it('un agent actif dont l’agence n’est plus approuvée en CI est refusé', async () => {
    const calls: unknown[][] = [];
    const db: any = { from: (table: string) => {
      const chain: any = { select: () => chain, eq: (...args: unknown[]) => { calls.push(args); return chain; }, in: () => chain,
        maybeSingle: async () => ({ data: table === 'desk_agents' ? { application_id: 'test-agency' } : null, error: null }) };
      return chain;
    } };
    expect(await censusDeskInCI(db, 'test')).toBe(false);
    expect(calls).toContainEqual(['country', 'CI']); expect(calls).toContainEqual(['status', 'APPROVED']);
  });
  it('enregistre le oui daté et les catégories séparément de la fiche partagée', async () => {
    const f = fakeDb();
    await saveSelfCensus(f.db, { userId: 'test', waId: null }, normalizeSelfCensus(input), 'WEB');
    const row = f.row();
    expect(row['consent_demographics']).toBe(true);
    expect(row['sex']).toBe('FEMALE'); expect(row['age_band']).toBe('A25_34');
    expect(Number.isFinite(Date.parse(String(row['demographics_consented_at'])))).toBe(true);
    expect(row['answers']).not.toHaveProperty('sex'); expect(row['answers']).not.toHaveProperty('ageBand');
  });
  it('le retrait met les deux réponses et la date à null sur la même fiche', async () => {
    const f = fakeDb(true);
    await saveSelfCensus(f.db, { userId: 'test', waId: null }, normalizeSelfCensus({ ...input, consentDemographics: false }), 'WEB');
    expect(f.chain.update).toHaveBeenCalledTimes(1); expect(f.chain.insert).not.toHaveBeenCalled();
    expect(f.row()['sex']).toBeNull(); expect(f.row()['age_band']).toBeNull();
    expect(f.row()['demographics_consented_at']).toBeNull();
    expect(censusDemographics([f.row() as any]).bySex).toEqual([['Femme', 0], ['Homme', 0], ['Autre', 0]]);
  });
  it('WhatsApp sans accord ne conserve aucune réponse démographique', async () => {
    const f = fakeDb();
    await saveSelfCensus(f.db, { userId: null, waId: 'test' }, normalizeSelfCensus({ ...input, consentDemographics: false }), 'WHATSAPP');
    expect(f.row()['wa_id']).toBe('test'); expect(f.row()['sex']).toBeNull(); expect(f.row()['age_band']).toBeNull();
  });
});
describe('conservation des réponses inconnues', () => {
  it.each(['WEB', 'WHATSAPP'] as const)('%s garde UNKNOWN au lieu de zéro ou faux', async channel => {
    const f = fakeDb();
    await saveSelfCensus(f.db, channel === 'WEB' ? { userId: 'test', waId: null } : { userId: null, waId: 'test' }, normalizeSelfCensus({ ...input, helpers: 'UNKNOWN', hasIdCard: 'UNKNOWN' }), channel);
    expect(f.row()['answers']).toMatchObject({ helpers: 'UNKNOWN', hasIdCard: 'UNKNOWN' });
    expect(f.row()['orientation']).toMatchObject({ toClarify: true });
  });
});
