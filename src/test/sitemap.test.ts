import { describe, expect, it } from 'vitest';
import { buildSitemap, sitemapPaths } from '@/lib/sitemap';
import { botAccess } from '@/lib/botAccess';

describe('sitemap', () => {
  it('lists every platform country page on www.sankofaone.com', () => {
    const xml = buildSitemap('https://www.sankofaone.com');
    expect(xml).toContain('<loc>https://www.sankofaone.com/pays/ci</loc>');
    expect(xml).toContain('<loc>https://www.sankofaone.com/pays/zw</loc>');
    expect(sitemapPaths().filter(p => p.startsWith('/pays/'))).toHaveLength(54);
  });
  it('never lists API, tokenised or private routes', () => {
    for (const p of sitemapPaths()) expect(p).not.toMatch(/^\/(api|lovable|suivi|partage|signer|reprise|lot|entreprise)\b/);
  });
  it('is readable by ChatGPT agents', () => {
    expect(botAccess('OAI-SearchBot', 'GET', '/sitemap.xml')).toBe('allow');
  });
});
