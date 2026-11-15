import { describe, expect, it } from 'vitest';
import '@/one/entreprenantTerms';
import { curatedText } from '@/one/appI18n';
import { compileDict, translateWith } from '@/one/domTranslate';
import en from '@/one/i18n/ui.en.json';
import pt from '@/one/i18n/ui.pt.json';
import es from '@/one/i18n/ui.es.json';
import ar from '@/one/i18n/ui.ar.json';

// Public pages opened from a country must show their text in that country's official language.
const PARTNER_TYPES = ['Comptes et financement', 'Billets pour les missions', 'Organisation des acteurs du commerce', 'Union des commerçants',
  'Ouverture de compte, dépôt du capital et financement : reçois, avec l’accord de l’entrepreneur, un dossier d’entreprise déjà constitué.',
  'Reçois les demandes de billets d’avion des entreprises de ton pays, envoie ton devis et indique la référence du billet émis.',
  'Accompagne les commerçants membres de la FENACCI vers la formalisation et la gestion de leur entreprise.',
  'Accompagne les commerçants membres de l’UCCI vers la formalisation et la gestion de leur entreprise.',
  'Guichet unique des PME', 'Oriente les PME accompagnées par le GUDE-PME vers la formalisation, la gestion et le financement de leur entreprise.'];
const DICTS = { en, pt, es, ar } as const;

describe('public pages in the official language', () => {
  it('translates the bank, travel agency, FENACCI and UCCI partner types in every non-French language', () => {
    for (const [lang, raw] of Object.entries(DICTS)) for (const fr of PARTNER_TYPES) expect((raw as { exact: Record<string, string> }).exact[fr], `${lang}: ${fr}`).toBeTruthy();
  });
  it('lets the page translator use curated rows missing from the machine dictionary', () => {
    const fr = 'Sankofa One ne prépare pas de dossier pour ce statut : il t’oriente vers e-Entreprenant (pde.ci), qui te délivre ta carte d’entreprenant.';
    const empty = compileDict({ exact: {}, patterns: [] });
    expect(translateWith(empty, fr, 'pt')).toBe(curatedText('pt', fr));
    expect(translateWith(empty, fr, 'pt')).not.toBe(fr);
    expect(translateWith(empty, fr)).toBeNull();
    expect(curatedText('fr', fr)).toBeNull();
  });
});

describe('first display already in the visitor language', async () => {
  const { parseVisitorCookie } = await import('@/one/visitorPrefs');
  const { resolveUiLang } = await import('@/one/useUiLang');
  it('the remembered country page language is read back from the cookie', () => {
    expect(parseVisitorCookie('AO-pt')).toEqual({ country: 'AO', lang: 'pt' });
    expect(parseVisitorCookie('XX-pt')).toEqual({});
    expect(parseVisitorCookie('AO-de')).toEqual({});
  });
  it('a page without a country uses the last country page language before French', () => {
    expect(resolveUiLang(undefined, null, null, 'pt')).toBe('pt');
    expect(resolveUiLang(undefined, null, null)).toBe('fr');
    expect(resolveUiLang('AO', null, null, 'fr')).toBe('pt');
  });
});
