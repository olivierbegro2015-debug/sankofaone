import { describe, expect, it } from 'vitest';
import { canonicalPath, canonicalUrl, organizationJsonLd } from '@/lib/seo';

describe('canonical addresses for Google', () => {
  it('uses the primary domain www.sankofaone.com', () => {
    expect(canonicalUrl('/simulateur')).toBe('https://www.sankofaone.com/simulateur');
  });
  it('merges upper- and lower-case country pages into one lowercase address', () => {
    expect(canonicalPath('/pays/ET')).toBe('/pays/et');
    expect(canonicalPath('/pays/et/')).toBe('/pays/et');
  });
  it('points the home page to the Côte d’Ivoire page it redirects to', () => {
    expect(canonicalPath('/')).toBe('/pays/ci');
  });
  it('gives no canonical to unknown countries, private or tokenised pages', () => {
    expect(canonicalPath('/pays/us')).toBeNull();
    expect(canonicalPath('/signer/abc123')).toBeNull();
    expect(canonicalPath('/api/public/whatsapp')).toBeNull();
  });
  it('describes only the organisation and the site', () => {
    const graph = JSON.parse(organizationJsonLd())['@graph'] as { '@type': string }[];
    expect(graph.map(g => g['@type'])).toEqual(['Organization', 'WebSite']);
  });
});
