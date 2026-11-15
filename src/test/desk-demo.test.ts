import { describe, expect, it } from 'vitest';
import { demoDesk, demoDeskRoute, DEMO_REFUSED } from '@/one/desk/demo';
import type { CensusDetail, CensusPage, DeskProfile } from '@/one/desk/types';

describe('visite du guichet en mode test', () => {
  it('refuse toute écriture, même hors du guichet', async () => {
    const route = demoDeskRoute('NATIONAL_ADMIN');
    await expect(route('POST', '/v2/desk/census', {})).rejects.toThrow(DEMO_REFUSED);
    await expect(route('POST', '/v2/businesses/abc/documents', {})).rejects.toThrow(DEMO_REFUSED);
    await expect(route('POST', '/v2/desk/tariffs', {})).rejects.toThrow(DEMO_REFUSED);
  });
  it('ne répond pas à la place des lectures hors du guichet', () => {
    expect(demoDeskRoute('NATIONAL_ADMIN')('GET', '/v2/session', undefined)).toBeUndefined();
  });
  it('ne charge jamais la vraie convention partenaire', async () => {
    await expect(demoDeskRoute('NATIONAL_ADMIN')('GET', '/v2/partner/contract', undefined)).rejects.toThrow(/Mode test/);
  });
  it('l’agent d’accueil voit seulement ses propres dossiers', async () => {
    const page = await demoDeskRoute('INTAKE_AGENT')('GET', '/v2/desk/census', {}) as CensusPage;
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every(i => i.mine)).toBe(true);
    const all = await demoDeskRoute('NATIONAL_ADMIN')('GET', '/v2/desk/census', {}) as CensusPage;
    expect(all.items.length).toBeGreaterThan(page.items.length);
  });
  it('seul le contrôleur juridique contrôle, et seulement un dossier en contrôle', () => {
    const legal = demoDesk('LEGAL_REVIEWER').details;
    expect(legal.filter(d => d.can.review).map(d => d.status)).toEqual(['CONTROLE_JURIDIQUE']);
    expect(demoDesk('NATIONAL_ADMIN').details.some(d => d.can.review)).toBe(false);
  });
  it('les actes à signer restent bloqués par la signature et le paiement', async () => {
    const d = await demoDeskRoute('NATIONAL_ADMIN')('GET', '/v2/desk/census/demo-census-6', undefined) as CensusDetail;
    expect(d.status).toBe('ACTES_A_SIGNER');
    expect(d.blockers).toEqual(['SIGNATURE', 'PAYMENT']);
  });
  it('le profil suit le rôle choisi et porte le nom d’exemple', async () => {
    const p = await demoDeskRoute('FINANCE_OFFICER')('GET', '/v2/desk/profile', undefined) as DeskProfile;
    expect(p.role).toBe('FINANCE_OFFICER');
    expect(p.isHead).toBe(false);
    expect(p.actions).toContain('payment.record');
    expect(p.desk.organization).toMatch(/exemple/);
    expect(demoDesk('FINANCE_OFFICER').details.every(d => d.reference.startsWith('TEST-'))).toBe(true);
  });
});
