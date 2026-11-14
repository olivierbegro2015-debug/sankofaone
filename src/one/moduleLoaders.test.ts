import { describe, expect, it } from 'vitest';
import { likelyModules, shouldSkipPrefetch } from './moduleLoaders';

const base = { formed: false, hasBusiness: true, isAdmin: false, isPartner: false, hasPlan: false };
describe('background module downloads', () => {
  it('a company still being created preloads the express dossier first', () => {
    expect(likelyModules(base)[0]).toBe('express');
  });
  it('a formed company preloads its records and documents', () => {
    expect(likelyModules({ ...base, formed: true, hasPlan: true }).slice(0, 3)).toEqual(['records', 'recordDialog', 'documents']);
  });
  it('an account without company preloads only the company form', () => {
    expect(likelyModules({ ...base, hasBusiness: false })).toEqual(['firstBusiness']);
  });
  it('never more than 6 modules', () => {
    expect(likelyModules({ ...base, formed: true, isPartner: true }).length).toBeLessThanOrEqual(6);
  });
  it('skips background downloads on data saver and 2G', () => {
    expect(shouldSkipPrefetch({ saveData: true })).toBe(true);
    expect(shouldSkipPrefetch({ effectiveType: '2g' })).toBe(true);
    expect(shouldSkipPrefetch({ effectiveType: '4g' })).toBe(false);
    expect(shouldSkipPrefetch(undefined)).toBe(false);
  });
});
