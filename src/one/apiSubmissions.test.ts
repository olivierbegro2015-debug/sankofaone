import { describe, expect, it } from 'vitest';
import { canonical, maskEmail, maskPhoneE164, parseSubmission } from './apiSubmissions';

const base = () => ({ kind: 'LEAD', externalRef: 'A-1', country: 'CI', person: { firstName: 'Awa', lastName: 'Koné', phone: '+2250707070707' }, activity: 'Vente', city: 'Abidjan', consent: { given: true, textVersion: 'v1', collectedAt: '2026-11-11T10:00:00Z', method: 'WEB_FORM', evidenceRef: 'f/1' } });
const NOW = Date.parse('2026-11-11T12:00:00Z');

describe('validation des envois partenaires', () => {
  it('accepte un prospect complet avec consentement', () => { expect(parseSubmission(base(), NOW).ok).toBe(true); });
  it('exige consent.given = true', () => { expect(parseSubmission({ ...base(), consent: { ...base().consent, given: false } }, NOW).ok).toBe(false); });
  it('refuse les champs inconnus et les pièces', () => {
    expect(parseSubmission({ ...base(), extra: 1 }, NOW).ok).toBe(false);
    const r = parseSubmission({ ...base(), dossier: { companyName: 'X Y', legalForm: 'SARL', document: 'x' } }, NOW);
    expect(r.ok === false && r.errors[0]).toContain('dossier.document');
  });
  it('exige un téléphone ou un e-mail valide', () => {
    expect(parseSubmission({ ...base(), person: { firstName: 'Awa', lastName: 'Koné' } }, NOW).ok).toBe(false);
    expect(parseSubmission({ ...base(), person: { firstName: 'Awa', lastName: 'Koné', email: 'pas-un-mail' } }, NOW).ok).toBe(false);
  });
  it('refuse un consentement de plus de 30 jours ou futur', () => {
    expect(parseSubmission({ ...base(), consent: { ...base().consent, collectedAt: '2026-10-01T00:00:00Z' } }, NOW).ok).toBe(false);
    expect(parseSubmission({ ...base(), consent: { ...base().consent, collectedAt: '2026-11-12T00:00:00Z' } }, NOW).ok).toBe(false);
  });
  it('refuse le statut d’entreprenant proposé par un partenaire et les balises', () => {
    expect(parseSubmission({ ...base(), kind: 'DOSSIER', dossier: { companyName: 'Awa', legalForm: 'ENTREPRENANT' } }, NOW).ok).toBe(false);
    expect(parseSubmission({ ...base(), activity: '<script>x</script>' }, NOW).ok).toBe(false);
  });
  it('hache de façon stable et masque le contact', () => {
    expect(canonical({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(canonical({ a: [2, { c: 2, d: 1 }], b: 1 }));
    expect(maskPhoneE164('+2250707070707')).toBe('+225 ••••••• 707');
    expect(maskEmail('awa@example.com')).toBe('a•••@example.com');
  });
});
