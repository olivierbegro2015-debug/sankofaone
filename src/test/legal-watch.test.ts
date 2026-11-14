import { describe, expect, it } from 'vitest';
import { concerns, isOfficialUrl, nextScope, normalizeUrl, parseDecision, searchQueries, sendDecision, watchScopes } from '../one/legalWatch';

const good = (o: Record<string, unknown> = {}) => parseDecision(JSON.stringify({ relevant: true, confidence: 0.9, category: 'fiscal', title: 'Prorogation des déclarations fiscales', summaryFr: 'La DGI proroge au 30 novembre le dépôt de plusieurs déclarations fiscales mensuelles des entreprises.', summaryLocal: '', actionFr: 'Vérifie tes échéances.', legalForms: ['SARL', 'XYZ'], publishedOn: '2026-11-10', reason: 'ok', ...o }), ['SARL', 'SARLU', 'SAS']);

describe('automatic legal & tax watch rules', () => {
  it('covers the 54 countries plus OHADA', () => { expect(watchScopes()).toHaveLength(55); });
  it('accepts only official government websites of the right country', () => {
    expect(isOfficialUrl('CI', 'https://www.finances.gouv.ci/communiques/1220')).toBe(true);
    expect(isOfficialUrl('CI', 'https://www.facebook.com/dgi/posts/1')).toBe(false);
    expect(isOfficialUrl('CI', 'https://www.gouv.sn/actualite')).toBe(false);
    expect(isOfficialUrl('CI', 'https://fakegouv.ci/x')).toBe(false);
    expect(isOfficialUrl('KE', 'https://www.kra.go.ke/news')).toBe(true);
    expect(isOfficialUrl('OHADA', 'https://www.ohada.org/actualites/x')).toBe(true);
  });
  it('searches official sites only, in the official language', () => {
    expect(searchQueries('CI').every(q => q.startsWith('site:'))).toBe(true);
    expect(searchQueries('AO')[0]).toContain('impostos');
  });
  it('sends only official, relevant, confident, recent items; forms limited to known ones', () => {
    const today = new Date('2026-11-14T12:00:00Z');
    const d = good();
    expect(d.legalForms).toEqual(['SARL']);
    expect(sendDecision('CI', 'https://www.dgi.gouv.ci/a', d, today).send).toBe(true);
    expect(sendDecision('CI', 'https://madisinvest.com/a', d, today).send).toBe(false);
    expect(sendDecision('CI', 'https://www.dgi.gouv.ci/a', good({ confidence: 0.5 }), today).send).toBe(false);
    expect(sendDecision('CI', 'https://www.dgi.gouv.ci/a', good({ relevant: false }), today).send).toBe(false);
    expect(sendDecision('CI', 'https://www.dgi.gouv.ci/a', good({ publishedOn: '2026-08-01' }), today).send).toBe(false);
    expect(sendDecision('AO', 'https://www.minfin.gov.ao/a', good(), today)).toMatchObject({ send: false, reason: 'Traduction manquante' });
    expect(parseDecision('pas du JSON', []).relevant).toBe(false);
  });
  it('targets the same country (all OHADA states for OHADA items) and the named company forms', () => {
    expect(concerns({ country: 'CI', legalForms: [] }, { country: 'CI', legalForm: 'SAS' })).toBe(true);
    expect(concerns({ country: 'CI', legalForms: ['SARL'] }, { country: 'CI', legalForm: 'SAS' })).toBe(false);
    expect(concerns({ country: 'CI', legalForms: [] }, { country: 'SN', legalForm: 'SAS' })).toBe(false);
    expect(concerns({ country: 'OHADA', legalForms: [] }, { country: 'SN', legalForm: 'SA' })).toBe(true);
    expect(concerns({ country: 'OHADA', legalForms: [] }, { country: 'GH', legalForm: 'SA' })).toBe(false);
  });
  it('rotates countries, never checked first, and dedupes links', () => {
    expect(nextScope({ OHADA: '2026-11-14', CI: '2026-11-13' }, ['OHADA', 'CI', 'SN'])).toBe('SN');
    expect(nextScope({ OHADA: '2026-11-14', CI: '2026-11-13', SN: '2026-11-14' }, ['OHADA', 'CI', 'SN'])).toBe('CI');
    expect(normalizeUrl('https://www.dgi.gouv.ci/a/?utm_source=x#top')).toBe(normalizeUrl('http://dgi.gouv.ci/a'));
  });
});

describe('AI triage answer', () => {
  it('keeps only valid result indexes', async () => {
    const { parseTriage } = await import('../one/legalWatch');
    expect(parseTriage('{"keep":[0,2,2,9,"1"]}', 3)).toEqual([0, 2, 1]);
    expect(parseTriage('n/a', 3)).toEqual([]);
  });
});
