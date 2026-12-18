import { describe, expect, it, vi, beforeEach } from 'vitest';
import { currentPartnerVerification, partnerActivationError, partnerIdentityKey, verificationDateValid, verificationInput } from '@/one/partnerVerification';
import { adminRoutes } from '@/one/engineAdmin.server';
import { partnerRoutes } from '@/one/enginePartner.server';
import type { EngineContext } from '@/one/engineContext.server';

const mocks = vi.hoisted(() => ({ countersign: vi.fn(async () => ({ status: 'COUNTERSIGNED' })), ensureContract: vi.fn(async () => ({})), notify: vi.fn(async () => {}) }));
vi.mock('@/one/partnerContract.server', () => ({ countersign: mocks.countersign, ensureContract: mocks.ensureContract }));
vi.mock('@/one/notify.server', () => ({ notifyUsers: mocks.notify }));
const adminId = '11111111-1111-4111-8111-111111111111';
const candidate = { id: '22222222-2222-4222-8222-222222222222', user_id: '33333333-3333-4333-8333-333333333333', country: 'CI', profession: 'editeur_logiciel', organization: 'Entreprise d’essai', registration_number: 'EXEMPLE NON OFFICIEL', status: 'PENDING', updated_at: '2026-12-06T00:00:00.000Z', verification: null as unknown };
const input = { issuer: 'Registre consulté', source: 'Référence de contrôle exemple', checkedOn: '2026-12-05', note: 'Contrôle local de test uniquement', confirmed: true as const };
const verification = { ...input, identity: partnerIdentityKey(candidate), checkedBy: adminId, recordedAt: '2026-12-06T00:00:00.000Z' };

function context(options: { admin?: boolean; global?: boolean; conflict?: boolean; verification?: unknown; country?: string } = {}) {
  let app = { ...candidate, country: options.country ?? 'CI', verification: options.verification ?? null };
  const writes: { table: string; patch: Record<string, unknown> }[] = [];
  const from = (table: string) => {
    const filters: [string, unknown][] = []; let patch: Record<string, unknown> | null = null; let one = false;
    const query = {
      select: (_columns?: string) => query,
      in: (_key: string, _values: unknown[]) => query, order: (_key: string) => query, range: (_from: number, _to: number) => query,
      eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
      update: (value: Record<string, unknown>) => { patch = value; return query; },
      upsert: (value: Record<string, unknown>, _options?: unknown) => { patch = value; return query; },
      maybeSingle: () => { one = true; return query; }, single: () => { one = true; return query; },
      then: (resolve: (value: { data: unknown; error: null }) => unknown) => {
        if (table === 'admin_scopes') return Promise.resolve(resolve({ data: [{ scope: options.global === false ? 'CI' : 'ALL' }], error: null }));
        if (table === 'businesses' || table === 'memberships') return Promise.resolve(resolve({ data: [], error: null }));
        if (table === 'profiles') return Promise.resolve(resolve({ data: { id: app.user_id, name: 'Essai', email: 'essai@example.com' }, error: null }));
        if (table === 'partner_applications') {
          if (patch) {
            if (options.conflict || filters.some(([k, v]) => app[k as keyof typeof app] !== v)) return Promise.resolve(resolve({ data: one ? null : [], error: null }));
            writes.push({ table, patch }); app = { ...app, ...patch }; return Promise.resolve(resolve({ data: one ? app : [app], error: null }));
          }
          return Promise.resolve(resolve({ data: one ? app : [app], error: null }));
        }
        return Promise.resolve(resolve({ data: [], error: null }));
      },
    };
    return query;
  };
  const db = { from, rpc: vi.fn(async () => ({ data: options.admin !== false, error: null })) };
  const ctx = { db, actor: { id: adminId, name: 'Administrateur test', email: 'admin@example.com' }, q: async (query: PromiseLike<{ data: unknown }>) => (await query).data } as unknown as EngineContext;
  return { ctx, writes, app: () => app };
}
beforeEach(() => { vi.clearAllMocks(); });
describe('Vérification et activation CI', () => {
  it('CI ne peut pas être activée sans contrôle enregistré', () => { expect(partnerActivationError(candidate, null)).toBeTruthy(); });
  it('le contrôle porte sur la candidature exacte', () => {
    expect(currentPartnerVerification(candidate, verification)).toEqual(verification);
    for (const changed of [{ country: 'SN' }, { profession: 'banque' }, { organization: 'Autre' }, { registration_number: 'Autre' }]) expect(currentPartnerVerification({ ...candidate, ...changed }, verification)).toBeNull();
  });
  it('un contrôle ne peut pas être enregistré sans confirmation', () => { expect(verificationInput.safeParse({ ...input, confirmed: false }).success).toBe(false); });
  it('la date réelle ne peut pas être future ou impossible', () => {
    expect(verificationDateValid('2026-12-05', '2026-12-06')).toBe(true);
    expect(verificationDateValid('2026-12-07', '2026-12-06')).toBe(false);
    expect(verificationDateValid('2026-02-30', '2026-12-06')).toBe(false);
  });
  it('enregistrer le contrôle laisse la candidature en attente, puis une décision explicite active', async () => {
    const c = context();
    await adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id, 'verify'], input);
    expect(c.app().status).toBe('PENDING'); expect(mocks.countersign).not.toHaveBeenCalled();
    expect(currentPartnerVerification(c.app(), c.app().verification)?.checkedBy).toBe(adminId);
    await adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id], { decision: 'APPROVED', verified: true });
    expect(c.app().status).toBe('APPROVED'); expect(mocks.countersign).toHaveBeenCalledOnce();
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
  it('un client ne peut pas enregistrer le contrôle', async () => {
    const c = context({ admin: false });
    await expect(adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id, 'verify'], input)).rejects.toThrow(/réservé/);
    expect(c.writes).toHaveLength(0);
  });
  it('un administrateur pays ne peut pas enregistrer le contrôle', async () => {
    const c = context({ global: false });
    await expect(adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id, 'verify'], input)).rejects.toThrow(/globaux/);
    expect(c.writes).toHaveLength(0);
  });
  it('une case cochée ne remplace pas la source de contrôle avant activation', async () => {
    const c = context();
    await expect(adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id], { decision: 'APPROVED', verified: true })).rejects.toThrow(/Enregistre/);
    expect(c.writes).toHaveLength(0); expect(mocks.countersign).not.toHaveBeenCalled();
  });
  it('le raccourci de contresignature exige aussi le contrôle', async () => {
    const c = context();
    await expect(adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id, 'countersign'], {})).rejects.toThrow(/Enregistre/);
    expect(mocks.countersign).not.toHaveBeenCalled();
  });
  it('un contrôle concurrent n’écrase pas une nouvelle candidature', async () => {
    const c = context({ conflict: true });
    await expect(adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id, 'verify'], input)).rejects.toThrow(/changé/);
    expect(c.writes).toHaveLength(0);
  });
  it('hors CI la validation existante reste inchangée', async () => {
    const c = context({ country: 'SN' });
    await adminRoutes(c.ctx, 'POST', ['admin', 'partners', candidate.id], { decision: 'APPROVED', verified: true });
    expect(c.app().status).toBe('APPROVED');
  });
  it('les prestations restent fermées avant activation', async () => {
    const c = context({ verification });
    await expect(partnerRoutes(c.ctx, 'POST', ['partner', 'services'], { title: 'Essai' })).rejects.toThrow(/non actif/);
    expect(c.writes).toHaveLength(0);
  });
  it('une candidature modifiée efface le contrôle précédent', async () => {
    const c = context({ verification });
    await partnerRoutes(c.ctx, 'POST', ['partner', 'apply'], { profession: 'editeur_logiciel', country: 'CI', organization: 'Entreprise modifiée', registrationNumber: 'AUTRE EXEMPLE', phone: '+2250000000000' });
    expect(c.writes[0]?.patch['verification']).toBeNull();
    expect(c.app().status).toBe('PENDING');
    expect(partnerActivationError(c.app(), c.app().verification)).toBeTruthy();
  });
});