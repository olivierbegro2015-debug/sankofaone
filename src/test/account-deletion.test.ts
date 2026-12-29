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
  return { from: builder, storage: { from: () => ({ remove: async () => ({ error: null }) }) }, auth: { admin: { deleteUser: async () => ({ error: null }) } } } as never;
}

describe('suppression de compte', () => {
  it('ne se dit terminée que si la fin est bien enregistrée', async () => {
    expect(await runAccountDeletion(fakeDb(false), 'u1', 'a@b.ci')).toBeNull();
    expect(await runAccountDeletion(fakeDb(true), 'u1', 'a@b.ci')).toBe('completed_mark');
  });
});

describe('fermeture de compte : données personnelles (audit, scénario 25)', () => {
  it('efface le code secret, les calculs, le recensement et la photo de la Carte Jeunes, mais garde le carnet et les dossiers', async () => {
    const deleted: string[] = [], files: string[] = [];
    const db: any = {
      from: (table: string) => {
        let del = false;
        const res = () => ({ data: table === 'youth_card_links' && !del ? { card_image_path: 'u1/carte.jpg' } : table === 'whatsapp_contacts' && !del ? { wa_id: '2250700000000' } : null, error: null });
        const b: any = { select: () => b, eq: () => b, maybeSingle: () => Promise.resolve(res()), delete: () => { del = true; deleted.push(table); return b; }, upsert: () => Promise.resolve({ error: null }), update: () => b, then: (ok: any, ko: any) => Promise.resolve(res()).then(ok, ko) };
        return b;
      },
      storage: { from: () => ({ remove: async (p: string[]) => { files.push(...p); return { error: null }; } }) },
      auth: { admin: { deleteUser: async () => ({ error: null }) } },
    };
    expect(await runAccountDeletion(db, 'u1', 'a@b.ci')).toBeNull();
    for (const t of ['whatsapp_pins', 'management_saves', 'pnri_transition_saves', 'informal_self_census', 'youth_card_links', 'login_devices', 'email_login_challenges']) expect(deleted, t).toContain(t);
    expect(files).toEqual(['u1/carte.jpg']);
    for (const t of ['carnet_ops', 'records', 'documents', 'youth_card_events']) expect(deleted, t).not.toContain(t);
  });
});

