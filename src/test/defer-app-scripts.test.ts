import { describe, expect, it } from 'vitest';
import { deferAppScripts } from '@/lib/deferAppScripts';

const PAGE = '<html><head><link rel="stylesheet" href="/assets/styles-a.css"/><link rel="modulepreload" href="/assets/index-a.js"/><link rel="modulepreload" href="/assets/chunk-b.js"/></head><body><main>Bonjour</main><script type="module" async="" src="/assets/index-a.js"></script></body></html>';

describe('app code loads after the first paint', () => {
  it('removes early code downloads and the direct app script tag', () => {
    const out = deferAppScripts(PAGE);
    expect(out).not.toContain('rel="modulepreload"');
    expect(out).not.toContain('<script type="module" async="" src="/assets/index-a.js">');
  });

  it('still loads the same app code and its parts', () => {
    const out = deferAppScripts(PAGE);
    expect(out).toContain('"/assets/index-a.js"');
    expect(out).toContain('["/assets/chunk-b.js"]');
    expect(out).toContain('<link rel="stylesheet" href="/assets/styles-a.css"/>');
    expect(out).toContain('<main>Bonjour</main>');
  });

  it('leaves pages without built app code unchanged', () => {
    const dev = '<html><head></head><body><script type="module" src="/src/main.tsx"></script></body></html>';
    expect(deferAppScripts(dev)).toBe(dev);
  });
});
