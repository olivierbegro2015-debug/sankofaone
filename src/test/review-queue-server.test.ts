import { describe, expect, it, vi } from 'vitest';
import { reviewQueue } from '../one/reviewQueue.server';
import { parseQueueQuery } from '../one/operatorQueue';

describe('file paginée sans plafond de 5 000', () => {
  it('lit la dernière page et les totaux calculés sur tout le périmètre, puis seulement les dossiers de la page', async () => {
    const rpc = vi.fn(async () => ({ data: { page: 251, pageSize: 20, total: 5001, active: 5001, drafts: 8000, buckets: { STANDARD_CHECK: 5001, DONE: 9000 }, ids: ['oldest'], scanned: 22001, truncated: false }, error: null }));
    const select = vi.fn(() => ({ in: async (_key: string, ids: string[]) => ({ data: ids.map(id => ({ id, title: 'Ancien dossier' })), error: null }) }));
    const db = { rpc, from: () => ({ select }) } as never;
    const result = await reviewQueue(db, { global: false, countries: ['CI'] }, parseQueueQuery({ page: 251, filter: 'ACTIVE' }));
    expect(result.rows.map(r => r.id)).toEqual(['oldest']);
    expect(result.total).toBe(5001);
    expect(result.truncated).toBe(false);
    expect(result.counters.aControler).toBe(5001);
    expect(result.buckets.PROOF_TO_VERIFY).toBe(0);
    expect(rpc).toHaveBeenCalledWith('sankofa_review_queue', expect.objectContaining({ p_global: false, p_scope: ['CI'], p_page: 251 }));
    expect(select).toHaveBeenCalledOnce();
  });
  it('refuse un pays hors périmètre avant toute lecture', async () => {
    const rpc = vi.fn();
    await expect(reviewQueue({ rpc } as never, { global: false, countries: ['CI'] }, parseQueueQuery({ country: 'SN' }))).rejects.toThrow(/périmètre/);
    expect(rpc).not.toHaveBeenCalled();
  });
  it('ne remplace pas une erreur de lecture par une file vide', async () => {
    const db = { rpc: async () => ({ data: null, error: { message: 'Lecture indisponible' } }) } as never;
    await expect(reviewQueue(db, { global: true, countries: [] }, parseQueueQuery({}))).rejects.toThrow('Lecture indisponible');
  });
});
