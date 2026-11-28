import { describe, it, expect } from 'vitest';
import { candidateError, transitionError } from '@/one/voiceRecruit';
const sp = { lang: 'dyu', withdrawnAt: null, consentRecord: true, consentStore: true, hasEvidence: true };
describe('recrutement des locuteurs natifs', () => {
  it('exige un pseudonyme', () => { expect(candidateError({ pseudonym: 'A' })).toBeTruthy(); expect(candidateError({ pseudonym: 'Awa' })).toBeNull(); });
  it('impose l’ordre des étapes', () => { expect(transitionError('TO_CONTACT', 'SIGNED', 'dyu', sp)).toBeTruthy(); expect(transitionError('SIGNED', 'REFUSED', 'dyu')).toBeTruthy(); });
  it('langue vérifiée seulement si majeur et natif', () => {
    expect(transitionError('INTERVIEW', 'LANGUAGE_OK', 'dyu', null, { adult: true })).toBeTruthy();
    expect(transitionError('INTERVIEW', 'LANGUAGE_OK', 'dyu', null, { adult: true, nativeSinceChildhood: true })).toBeNull();
  });
  it('signé seulement avec un consentement enregistré, même langue, preuve jointe', () => {
    expect(transitionError('LANGUAGE_OK', 'SIGNED', 'dyu', null)).toBeTruthy();
    expect(transitionError('LANGUAGE_OK', 'SIGNED', 'dyu', { ...sp, hasEvidence: false })).toBeTruthy();
    expect(transitionError('LANGUAGE_OK', 'SIGNED', 'dyu', { ...sp, lang: 'bci' })).toBeTruthy();
    expect(transitionError('LANGUAGE_OK', 'SIGNED', 'dyu', { ...sp, withdrawnAt: '2026-11-28' })).toBeTruthy();
    expect(transitionError('LANGUAGE_OK', 'SIGNED', 'dyu', sp)).toBeNull();
  });
});
