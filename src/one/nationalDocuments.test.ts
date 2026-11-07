import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';

describe('national creation documents', () => {
  it('cover every country except Côte d’Ivoire, which has its own detailed journey', () => {
    const missing = COUNTRIES.filter(c => c.code !== 'CI' && !NATIONAL_DOCUMENTS[c.code]).map(c => c.code);
    expect(missing).toEqual([]);
    expect(COUNTRIES).toHaveLength(54);
  });
  it('each list names its authority, an https source and at least three documents', () => {
    for (const [code, entry] of Object.entries(NATIONAL_DOCUMENTS)) {
      expect(entry!.url, code).toMatch(/^https:\/\//);
      expect(entry!.authority.length, code).toBeGreaterThan(3);
      // Sudan publishes no list online and Libya only one procedural step: nothing is invented to fill them.
      expect(entry!.documents.length, code).toBeGreaterThanOrEqual(code === 'SD' ? 0 : code === 'LY' ? 2 : 3);
    }
  });
});
