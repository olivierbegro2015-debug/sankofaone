import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Every country of the local catalogue must have its bundled flag image.
describe('flag images', () => {
  it('exist for every country in the catalogue', () => {
    const src = readFileSync(resolve(__dirname, '../one/countryData.ts'), 'utf8');
    const codes = [...src.matchAll(/^([A-Z]{2})\|/gm)].map((m) => m[1]);
    expect(codes).toContain('ZW');
    const missing = codes.filter((c) => !existsSync(resolve(__dirname, `../../public/flags/${c}.svg`)));
    expect(missing).toEqual([]);
  });
});
