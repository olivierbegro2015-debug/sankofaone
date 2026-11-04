import { describe, expect, it } from 'vitest';
import { createEngine } from '../one/engine.server';

const businessId = '11111111-1111-4111-8111-111111111111';
function database(role = 'OWNER') {
  const writes: string[] = [];
  return {
    writes,
    rpc: async () => ({ data: false, error: null }),
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ error: null, data: table === 'memberships'
          ? { role, businesses: { id: businessId, name: 'Test', country: 'CI', legal_form: 'SARL' } }
          : { id: 'record', business_id: businessId, kind: 'formalizations', status: 'IN_REVIEW', data: {} } }),
        update: () => { writes.push(table); throw new Error('Unexpected write'); },
        insert: () => { writes.push(table); throw new Error('Unexpected write'); },
      };
      return query;
    },
  };
}
const actor = { id: 'test-user', name: 'Test', email: 'test@example.com' };

describe('Server compliance boundaries', () => {
  it('rejects client self-approval before any database write', async () => {
    const db = database();
    const engine = createEngine(db as never, actor);
    await expect(engine.handle('PATCH', `/v2/businesses/${businessId}/formalizations/record`, { status: 'APPROVED' }))
      .rejects.toMatchObject({ status: 403, code: 'STAFF_REVIEW_REQUIRED' });
    expect(db.writes).toEqual([]);
  });
  it('rejects a non-staff call to the global review endpoint', async () => {
    const db = database();
    await expect(createEngine(db as never, actor).handle('POST', '/v2/admin/review', {}))
      .rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(db.writes).toEqual([]);
  });
  it.each([
    ['GET', '/v2/admin/overview'],
    ['GET', '/v2/admin/dashboard'],
    ['GET', '/v2/admin/review'],
    ['POST', '/v2/admin/dossier'],
  ])('denies non-admin %s %s before reading or writing private data', async (method, path) => {
    let accessed = false;
    const db = {
      rpc: async () => ({ data: false, error: null }),
      from: () => { accessed = true; throw new Error('Private data must not be accessed'); },
    };
    await expect(createEngine(db as never, actor).handle(method, path, {}))
      .rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(accessed).toBe(false);
  });
  it('rejects an unsupported country before creating a business', async () => {
    const db = database();
    await expect(createEngine(db as never, actor).handle('POST', '/v2/businesses', {
      name: 'Test', legalForm: 'SARL', activity: 'Conseil', city: 'Test', country: 'ZZ',
    })).rejects.toMatchObject({ code: 'UNSUPPORTED_COUNTRY' });
    expect(db.writes).toEqual([]);
  });
});