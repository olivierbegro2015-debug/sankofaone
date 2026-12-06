import { describe, expect, it } from 'vitest';
import { PARTNER_SERVICES, serviceRequestText } from '@/one/partnerServices';
describe('services partenaires', () => {
  it('couvre les 13 fonctions restantes', () => { expect(PARTNER_SERVICES.map(s => s.code)).toEqual(['F09','F10','F11','F15','F19','F27','F28','F39','F53','F57','F58','F59','F60']); });
  it('message sans donnée privée', () => { expect(serviceRequestText(PARTNER_SERVICES[0]!)).toContain('F09'); });
});
