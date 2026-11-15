import { describe, expect, it } from 'vitest';
import { runAccountDeletion } from '../one/accountDeletion.server';

// Minimal fake database: every call succeeds except the update that would mark the deletion complete.
function fakeDb(failCompletion: boolean) {
  const builder = (table: string) => {
    let payload: Record<string, unknown> | null = null;
    const res = () => ({ data: table === 'account_deletions' && !payload ? { attempts: 0, auth_deleted_at: null } : null, error: failCompletion && payload && 'completed_at' in payload ? { message: 'down' } : null });
    const b: any = {
      select: () => b, eq: () => b, maybeSingle: () => Promise.resolve(res()), delete: () => b,
      upsert: () => Promise.resolve({ error: null }),
      update: (p: Record<string, unknown>) => { payload = p; return b; },
      then: (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(res()).then(ok, ko),
    };
    return b;
  };
  return { from: builder, auth: { admin: { deleteUser: async () => ({ error: null }) } } } as never;
}

describe('suppression de compte', () => {
  it('ne se dit terminée que si la fin est bien enregistrée', async () => {
    expect(await runAccountDeletion(fakeDb(false), 'u1', 'a@b.ci')).toBeNull();
    expect(await runAccountDeletion(fakeDb(true), 'u1', 'a@b.ci')).toBe('completed_mark');
  });
});
