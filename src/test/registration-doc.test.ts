import { describe, expect, it } from 'vitest';
import { addWithRegistration, registeredSub } from '@/one/registrationDoc';
describe('document d’immatriculation par pays', () => {
  it('pays OHADA : RCCM', () => { expect(addWithRegistration('CI', 'fr')).toContain('RCCM'); expect(addWithRegistration('GQ', 'es')).toContain('RCCM'); });
  it('hors OHADA : jamais RCCM', () => { for (const c of ['NG', 'MA', 'KE', 'AO', 'EG']) for (const l of ['fr', 'en', 'pt', 'es', 'ar']) { expect(addWithRegistration(c, l)).not.toContain('RCCM'); expect(registeredSub(c, l)).not.toContain('RCCM'); } });
});
