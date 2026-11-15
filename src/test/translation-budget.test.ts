import { describe, expect, it, vi } from 'vitest';

const cached = new Map<string, unknown>();
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: (_c: string, key: string) => ({ maybeSingle: async () => ({ data: cached.has(key) ? { content: cached.get(key) } : null }) }) }),
      upsert: async (row: { cache_key: string; content: unknown }) => { cached.set(row.cache_key, row.content); return { error: null }; },
    }),
    rpc: async () => ({ data: true, error: null }),
  },
}));

describe('traduction automatique des pages pays', () => {
  it('un visiteur non autorisé ne déclenche aucun appel IA quand la traduction n’existe pas encore', async () => {
    const { sharedTranslation } = await import('@/one/aiBudget.server');
    const produce = vi.fn(async () => ({ a: 'b' }));
    expect(await sharedTranslation('cc:XX:en:1', produce, async () => false)).toBeNull();
    expect(produce).not.toHaveBeenCalled();
  });
  it('une personne autorisée produit la traduction, que le visiteur lit ensuite sans appel IA', async () => {
    const { sharedTranslation } = await import('@/one/aiBudget.server');
    expect(await sharedTranslation('cc:XX:pt:1', async () => ({ a: 'c' }), async () => true)).toEqual({ a: 'c' });
    const produce = vi.fn(async () => ({ a: 'z' }));
    expect(await sharedTranslation('cc:XX:pt:1', produce, async () => false)).toEqual({ a: 'c' });
    expect(produce).not.toHaveBeenCalled();
  });
});
