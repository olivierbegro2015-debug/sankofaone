import { describe, expect, it } from 'vitest';
import { clientOnlyMenu, partnerOnlyMenu } from '@/one/navAccess';

describe('partner menu', () => {
  it('an approved partner or state-desk agent sees only the lower menu', () => {
    expect(partnerOnlyMenu({ isPartner: true, isAdmin: false, desk: null })).toBe(true);
  });
  it('an admin who is also a partner keeps every menu', () => {
    expect(partnerOnlyMenu({ isPartner: true, isAdmin: true })).toBe(false);
  });
  it('a client keeps every menu', () => {
    expect(partnerOnlyMenu({ isPartner: false })).toBe(false);
    expect(partnerOnlyMenu(null)).toBe(false);
  });
});

describe('client menu (23 déc. 2026)', () => {
  it('a person or plain company (has a company, no partner file, no desk) loses « Partenaires » and « Guichet numérique »', () => {
    expect(clientOnlyMenu({ businesses: [{}] })).toBe(true);
  });
  it('admins, partners, applicants and desk accounts are not client-only', () => {
    expect(clientOnlyMenu({ businesses: [{}], isAdmin: true })).toBe(false);
    expect(clientOnlyMenu({ businesses: [{}], isPartner: true })).toBe(false);
    expect(clientOnlyMenu({ businesses: [{}], partnerStatus: 'PENDING' })).toBe(false);
    expect(clientOnlyMenu({ businesses: [{}], desk: 'AGENT' })).toBe(false);
  });
  it('a new account without a company can still open the partner path', () => {
    expect(clientOnlyMenu({ businesses: [] })).toBe(false);
    expect(clientOnlyMenu(null)).toBe(false);
  });
});
