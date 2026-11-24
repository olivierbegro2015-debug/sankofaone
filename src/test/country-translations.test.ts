import { describe, expect, it } from 'vitest';
import { autoTranslationTargets } from '@/one/countryContent';
import { COUNTRIES } from '@/one/countries';
import bundled from '@/one/countryTranslations.server.json';

describe('pièces traduites pour chaque pays', () => {
  it('chaque pays et chaque langue a sa traduction prête', async () => {
    const missing: string[] = [];
    for (const c of COUNTRIES) for (const l of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      const source = autoTranslationTargets(c.code, l).slice(0, 80);
      if (!source.length) continue;
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(source)))), b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
      if (!(bundled as Record<string, unknown>)[`cc:${c.code}:${l}:${digest}`]) missing.push(`${c.code}:${l}`);
    }
    expect(missing).toEqual([]);
  });
});
