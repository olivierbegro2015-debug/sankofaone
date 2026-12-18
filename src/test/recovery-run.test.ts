import { describe, expect, it, vi } from 'vitest';

const notifyUsers = vi.fn(async (_db: unknown, users: string[]) => users);
vi.mock('../one/automation.server', () => ({ acquire: async () => ({ ok: true }), release: async () => {} }));
vi.mock('../one/notify.server', () => ({ notifyUsers: (...a: [unknown, string[]]) => notifyUsers(...a) }));
vi.mock('../one/email/activityEmails.server', () => ({ sendActivityEmail: async () => 'SENT' }));

const NOW = Date.parse('2026-11-15T12:00:00Z');
const iso = (d: number) => new Date(NOW - d * 864e5).toISOString();
const TABLES: Record<string, unknown[]> = {
  records: [{ id: 'r1', business_id: 'b1', title: 'Création · Boutique Awa', status: 'DRAFT', updated_at: iso(2.5), data: { companyName: 'Boutique Awa', activity: 'Vente', address: 'Abidjan', manager: 'Awa K.', legalForm: 'SARLU' }, businesses: { name: 'Boutique Awa', country: 'CI', legal_form: 'SARLU' } }],
  documents: [], payments: [],
  memberships: [{ business_id: 'b1', user_id: 'off' }, { business_id: 'b1', user_id: 'on' }, { business_id: 'b1', user_id: 'recent' }],
  recovery_preferences: [{ user_id: 'off', reminders_enabled: false }, { user_id: 'on', reminders_enabled: true }],
  notifications: [{ user_id: 'recent', created_at: iso(2) }],
};
function fakeDb() {
  return { from(table: string) {
    const q: any = { select: () => q, eq: () => q, in: () => q, gte: () => q, order: () => q, limit: () => q, range: () => q, like: () => q,
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: TABLES[table] ?? [], error: null }).then(ok) };
    return q;
  } };
}

describe('F12 Recovery — daily reminder run', () => {
  it('skips people who switched reminders off or were reminded less than 5 days ago, and names what is missing', async () => {
    const { runReminders } = await import('../one/reminders.server');
    const out = await runReminders(fakeDb() as never, NOW);
    expect(out.sent).toBe(1);
    expect(notifyUsers).toHaveBeenCalledTimes(1);
    const [, users, payload] = notifyUsers.mock.calls[0] as unknown as [unknown, string[], { body: string }];
    expect(users).toEqual(['on']);
    expect(payload.body).toContain('Il reste : Ajoute ta CNI ou ton passeport.');
  });
});
