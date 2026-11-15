import { describe, expect, it } from 'vitest';
import { countersign, ensureContract, signAsPartner } from '@/one/partnerContract.server';

/** Minimal in-memory stand-in for the database table and the private bucket. */
function fakeDb() {
  const rows: any[] = []; const files = new Map<string, Uint8Array>(); let t = 0;
  const query = () => {
    const filters: [string, unknown][] = [];
    const q: any = {
      select: () => q, order: () => q,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      then: (res: (v: unknown) => void) => res({ data: rows.filter(r => filters.every(([k, v]) => r[k] === v)).sort((a, b) => a.created_at.localeCompare(b.created_at)), error: null }),
      insert: async (r: any) => {
        if (rows.some(x => (r.kind === 'DRAFT' && x.kind === 'DRAFT' && x.user_id === r.user_id && x.fingerprint === r.fingerprint) || (r.parent_id && x.parent_id === r.parent_id && x.kind === r.kind))) return { error: { message: 'duplicate key' } };
        rows.push({ id: crypto.randomUUID(), created_at: new Date(Date.UTC(2026, 10, 15, 0, 0, t++)).toISOString(), signed_at: null, signer_name: null, ...r }); return { error: null };
      },
    };
    return q;
  };
  const db: any = {
    from: () => query(),
    storage: { from: () => ({ upload: async (p: string, b: Uint8Array) => { files.set(p, b); return { error: null }; }, download: async (p: string) => ({ data: { arrayBuffer: async () => files.get(p)!.slice().buffer }, error: null }) }) },
  };
  return { db, rows };
}
const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 227, 85, 242, 156, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
const app = { id: 'a1', user_id: 'u1', profession: 'notaire', organization: 'Étude Test', country: 'SN', registration_number: 'N-1', phone: '+221770000000', status: 'PENDING' };
const person = { id: 'u1', name: 'Awa Diop', email: 'awa@example.com' };

describe('convention : production, signature, contresignature', () => {
  it('is produced once, signed by the partner, then countersigned by Legalis Africa', async () => {
    const { db, rows } = fakeDb();
    expect((await ensureContract(db, app, person)).state.status).toBe('TO_SIGN');
    expect((await ensureContract(db, app, person)).state.status).toBe('TO_SIGN');
    expect(rows.filter(r => r.kind === 'DRAFT')).toHaveLength(1);
    await expect(countersign(db, app, person, { id: 'admin', name: 'Olivier BEGRO', email: 'o@example.com' })).rejects.toThrow(/signer sa convention/);
    expect((await signAsPartner(db, app, person, 'Awa Diop', PNG)).status).toBe('SIGNED');
    await expect(signAsPartner(db, app, person, 'Awa Diop', PNG)).rejects.toThrow(/déjà signée/);
    expect((await countersign(db, app, person, { id: 'admin', name: 'Olivier BEGRO', email: 'o@example.com' })).status).toBe('COUNTERSIGNED');
    expect(rows.map(r => r.kind)).toEqual(['DRAFT', 'PARTNER_SIGNED', 'COUNTERSIGNED']);
    expect(rows[0].legal_basis).toBe('OHADA');
  });
  it('a changed application produces a new agreement to sign', async () => {
    const { db } = fakeDb();
    await ensureContract(db, app, person); await signAsPartner(db, app, person, 'Awa Diop', PNG);
    expect((await ensureContract(db, { ...app, organization: 'Nouvelle étude' }, person)).state.status).toBe('TO_SIGN');
  });
});
