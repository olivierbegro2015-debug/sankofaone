import { describe, expect, it } from 'vitest';
import { botAccess } from '@/lib/botAccess';

const CHATGPT_USER = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';
const OAI_SEARCH = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot';
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.1; +https://openai.com/gptbot';
const BROWSER = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';

describe('ChatGPT reading agents on public pages', () => {
  it('allows tutorial reads without allowing writes or training crawlers', () => {
    expect(botAccess(CHATGPT_USER, 'GET', '/tutoriels')).toBe('allow');
    expect(botAccess(OAI_SEARCH, 'HEAD', '/tutoriels')).toBe('allow');
    expect(botAccess(CHATGPT_USER, 'POST', '/tutoriels')).toBe('deny');
    expect(botAccess(GPTBOT, 'GET', '/tutoriels')).toBe('deny');
  });
  it.each([CHATGPT_USER, OAI_SEARCH])('may GET the home page and the simulator (%#)', ua => {
    expect(botAccess(ua, 'GET', '/')).toBe('allow');
    expect(botAccess(ua, 'GET', '/simulateur')).toBe('allow');
  });
  it('may read the listed public pages, country pages and their static assets', () => {
    for (const p of ['/pays', '/pays/CI', '/pays/ma', '/entreprenant', '/osc', '/partenaires', '/whatsapp', '/mentions-legales', '/confidentialite', '/cgu', '/cgv', '/developpeurs', '/djeli', '/annuaire', '/olivier-begro', '/assets/index-abc.js', '/favicon.png']) {
      expect(botAccess(CHATGPT_USER, 'GET', p), p).toBe('allow');
    }
    expect(botAccess(OAI_SEARCH, 'HEAD', '/pays/CI')).toBe('allow');
  });
});

describe('ChatGPT reading agents stay refused elsewhere', () => {
  it.each([CHATGPT_USER, OAI_SEARCH])('are refused on the public API (%#)', ua => {
    expect(botAccess(ua, 'GET', '/api/public/v1/countries')).toBe('deny');
  });
  it('are refused on private, tokenised, platform and server-function routes', () => {
    for (const p of ['/entreprise/123', '/reprise/abcdefghijklmnopqrstu', '/suivi/abc', '/signer/abc', '/partage/abc', '/lot/abc', '/reset-password', '/lovable/email/auth/webhook', '/_serverFn/abc', '/pays/CIV', '/pays/../api']) {
      expect(botAccess(CHATGPT_USER, 'GET', p), p).toBe('deny');
    }
  });
  it('cannot write, even on a public page', () => {
    expect(botAccess(CHATGPT_USER, 'POST', '/simulateur')).toBe('deny');
  });
});

describe('other robots and ordinary visitors', () => {
  it('keeps GPTBot (training) refused on public pages, but lets it read robots.txt', () => {
    expect(botAccess(GPTBOT, 'GET', '/')).toBe('deny');
    expect(botAccess(GPTBOT, 'GET', '/simulateur')).toBe('deny');
    expect(botAccess(GPTBOT, 'GET', '/robots.txt')).toBe('allow');
  });
  it('leaves an ordinary browser unchanged, including private routes and the API', () => {
    expect(botAccess(BROWSER, 'GET', '/')).toBe('allow');
    expect(botAccess(BROWSER, 'GET', '/suivi/abc')).toBe('allow');
    expect(botAccess(BROWSER, 'POST', '/api/public/v1/submissions')).toBe('allow');
    expect(botAccess(null, 'GET', '/pays/CI')).toBe('allow');
  });
});
