import { beforeEach, describe, expect, it, vi } from 'vitest';
type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ rows: [] as Row[], fail: false, reads: 0 }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate: (data: unknown) => unknown = data => data;
  const chain = {
    inputValidator: (validator: (data: unknown) => unknown) => { validate = validator; return chain; },
    handler: (handler: (args: { data: unknown }) => unknown) => async (options: { data: unknown }) => handler({ data: validate(options.data) }),
  }; return chain;
} }));
vi.mock('@tanstack/react-start/server', () => ({ getRequest: () => ({ headers: new Headers({ 'cf-connecting-ip': '203.0.113.9' }) }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  from: () => ({
    select: () => { state.reads++; throw new Error('Public request must not read private history'); },
    insert: async (row: Row) => { if (!state.fail) state.rows.push(row); return { error: state.fail ? { message: 'unavailable' } : null }; },
  }),
} }));
const { requestDataDeletion } = await import('@/one/dataDeletion.functions');
const call = (data: unknown) => (requestDataDeletion as unknown as (options: { data: unknown }) => Promise<Row>)({ data });
const input = { fullName: 'Test local', email: 'test@example.invalid', channels: ['account'], lang: 'fr', hp: '', elapsedMs: 3000 };
beforeEach(() => { state.rows = []; state.fail = false; state.reads = 0; });
describe('demande de suppression publique : aucune activité réseau divulguée', () => {
  it('enregistre aussi les demandes après cinq demandes du même réseau, sans lire son historique', async () => {
    for (let i = 0; i < 7; i++) {
      const result = await call({ ...input, email: `test-${i}@example.invalid` });
      expect(result['ok']).toBe(true);
      expect(result['reference']).toBe(state.rows[i]?.['reference']);
    }
    expect(state.rows).toHaveLength(7); expect(state.reads).toBe(0);
    expect(new Set(state.rows.map(row => row['reference'])).size).toBe(7);
    expect(state.rows.every(row => !row['deleted_at'])).toBe(true);
  });
  it('préserve la demande WhatsApp seule et normalise le numéro', async () => {
    const result = await call({ ...input, email: '', whatsapp: '+225 0701969965', channels: ['whatsapp'], lang: 'en' });
    expect(result['ok']).toBe(true); expect(state.rows[0]?.['whatsapp']).toBe('+2250701969965');
  });
  it('conserve les pièges anti-robot sans créer de demande', async () => {
    expect((await call({ ...input, hp: 'robot' }))['ok']).toBe(true);
    expect((await call({ ...input, elapsedMs: 100 }))['ok']).toBe(true);
    expect(state.rows).toHaveLength(0); expect(state.reads).toBe(0);
  });
  it('ne prétend pas avoir enregistré une demande si l’écriture échoue', async () => {
    state.fail = true; vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await call(input)).toEqual({ ok: false, reason: 'error' }); expect(state.rows).toHaveLength(0);
    vi.restoreAllMocks();
  });
  it('refuse une demande sans canal permettant de vérifier l’identité', async () => {
    await expect(call({ ...input, email: '', whatsapp: '' })).rejects.toThrow();
    expect(state.rows).toHaveLength(0);
  });
});