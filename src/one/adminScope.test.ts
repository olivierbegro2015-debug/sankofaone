import { describe, it, expect } from 'vitest';
import { adminScope, assertGlobalAdmin } from './adminScope';

const reader = (rows: { scope: string }[] | null, error: unknown = null) => ({
  from: () => ({ select: () => ({ eq: async () => ({ data: rows, error }) }) }),
}) as never;

describe('adminScope', () => {
  it('ALL is the only global scope', () => expect(adminScope(['ALL'])).toEqual({ global: true, countries: [] }));
  it('CI admin is limited to Côte d’Ivoire', () => expect(adminScope(['CI'])).toEqual({ global: false, countries: ['CI'] }));
  it('local admin restricted to its country', () => expect(adminScope(['SN'])).toEqual({ global: false, countries: ['SN'] }));
  it('several countries stay a list, never global', () => expect(adminScope(['CI', 'SN', 'CI'])).toEqual({ global: false, countries: ['CI', 'SN'] }));
  it('ALL plus CI stays global', () => expect(adminScope(['ALL', 'CI']).global).toBe(true));
  it('lowercase or invalid codes grant nothing', () => expect(adminScope(['all', 'ci', 'CIV'])).toEqual({ global: false, countries: [] }));
  it('no scope means no country', () => expect(adminScope([])).toEqual({ global: false, countries: [] }));
});

describe('assertGlobalAdmin', () => {
  it('accepts ALL', async () => { await expect(assertGlobalAdmin(reader([{ scope: 'ALL' }]), 'u')).resolves.toBeUndefined(); });
  it('refuses a CI-only admin', async () => { await expect(assertGlobalAdmin(reader([{ scope: 'CI' }]), 'u')).rejects.toThrow(/globale/); });
  it('refuses when the scope read fails', async () => { await expect(assertGlobalAdmin(reader(null, new Error('x')), 'u')).rejects.toThrow(); });
});
