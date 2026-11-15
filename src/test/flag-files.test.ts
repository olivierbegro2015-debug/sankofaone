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

// Platform-country flags are embedded for instant display; they must stay identical to the public files.
describe('embedded flags', () => {
  it('cover the 54 platform countries and match public/flags', async () => {
    const { INLINE_FLAGS } = await import('../one/flagsInline');
    const { FLAG_COLORS } = await import('../one/flags');
    expect(Object.keys(INLINE_FLAGS).sort()).toEqual(Object.keys(FLAG_COLORS).sort());
    expect(Object.keys(INLINE_FLAGS)).toHaveLength(54);
    for (const [c, svg] of Object.entries(INLINE_FLAGS)) {
      const file = readFileSync(resolve(__dirname, `../../public/flags/${c}.svg`), 'utf8').trim().replace(/>\s+</g, '><');
      expect(svg).toBe(file);
    }
  });
  it('are served without a network request', async () => {
    const { flagSrc } = await import('../one/FlagImage');
    expect(flagSrc('CI').startsWith('data:image/svg+xml,')).toBe(true);
    expect(flagSrc('FR')).toBe('/flags/FR.svg');
  });
});
