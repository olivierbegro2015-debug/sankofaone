import { describe, it, expect } from 'vitest';
import { adminScope } from './adminScope';
describe('adminScope', () => {
  it('super admin is global', () => expect(adminScope(['ALL']).global).toBe(true));
  it('Côte d’Ivoire admin is global', () => expect(adminScope(['CI']).global).toBe(true));
  it('local admin restricted to its country', () => expect(adminScope(['SN'])).toEqual({ global: false, countries: ['SN'] }));
  it('no scope means no country', () => expect(adminScope([])).toEqual({ global: false, countries: [] }));
});
