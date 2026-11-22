import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shareImageUrl } from '@/lib/seo';
import { PLATFORM_COUNTRY_CODES } from '@/lib/homeRedirect';

describe('Image d’aperçu des pages pays', () => {
  it('pointe vers la photo du pays sur l’adresse principale', () => {
    expect(shareImageUrl('NG')).toBe('https://www.sankofaone.com/og/ng.jpg');
    expect(shareImageUrl('ci')).toBe('https://www.sankofaone.com/og/ci.jpg');
  });
  it('existe pour chaque pays de la plateforme', () => {
    for (const code of PLATFORM_COUNTRY_CODES) {
      const file = new URL(shareImageUrl(code)).pathname;
      expect(existsSync(`public${file}`), code).toBe(true);
    }
  });
});
