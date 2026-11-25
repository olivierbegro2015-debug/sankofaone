import { describe, it, expect } from 'vitest';
import * as sim from '@/one/simulator';
describe('CI associations legal basis', () => {
  it('cites Ordinance 2024-368, never the repealed 1960 law', () => {
    const src = JSON.stringify(sim);
    expect(src).not.toContain('60-315');
    expect(src).toContain('2024-368');
    expect(src).not.toContain('Régime national des fondations');
  });
});
