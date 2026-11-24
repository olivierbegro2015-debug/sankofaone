import { describe, it, expect } from 'vitest';
import { readPages } from '@/one/pagedRead';
describe('lecture par pages', () => {
  it('lit 2 500 lignes au-delà du plafond de 1 000 par requête', async () => {
    const all = Array.from({ length: 2500 }, (_, i) => i);
    const rows = await readPages(async (a, b) => all.slice(a, Math.min(b + 1, a + 1000)));
    expect(rows.length).toBe(2500);
  });
});
