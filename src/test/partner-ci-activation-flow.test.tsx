import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AdminPartners } from '@/one/AdminPartners';
import { adminRoutes } from '@/one/engineAdmin.server';
import { partnerRoutes } from '@/one/enginePartner.server';
import { currentPartnerVerification } from '@/one/partnerVerification';
import type { EngineContext } from '@/one/engineContext.server';

// All persistence, signatures and notifications are confined to this process.
const isolated = vi.hoisted(() => ({ request: vi.fn(), countersign: vi.fn(), notify: vi.fn() }));
vi.mock('@/one/api', () => ({ request: isolated.request, setDemoRoute: vi.fn() }));
vi.mock('@/one/partnerContract.server', () => ({ countersign: isolated.countersign }));
vi.mock('@/one/notify.server', () => ({ notifyUsers: isolated.notify }));
vi.mock('@/one/PartnerView', () => ({ PartnerView: () => null, PROFESSION_LABELS: { editeur_logiciel: 'Éditeur logiciel' } }));
vi.mock('@/one/AdminPartnerCommissions', () => ({ AdminPartnerCommissions: () => null }));

const adminId = '11111111-1111-4111-8111-111111111111';
const base = {
  id: '22222222-2222-4222-8222-222222222222', user_id: '33333333-3333-4333-8333-333333333333',
  country: 'CI', profession: 'editeur_logiciel', organization: 'DOSSIER FICTIF — AUCUN AGRÉMENT RÉEL',
  registration_number: 'TEST NON OFFICIEL', status: 'PENDING', updated_at: '2026-12-06T00:00:00.000Z',
  verification: null as unknown,
};
function fixture(signed = true) {
  let app = { ...base };
  let contractStatus = signed ? 'SIGNED' : 'DRAFT';
  const writes: { table: string; patch: Record<string, unknown> }[] = [];
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let patch: Record<string, unknown> | null = null;
    let single = false;
    const query = {
      select: () => query,
      eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
      update: (value: Record<string, unknown>) => { patch = value; return query; },
      maybeSingle: () => { single = true; return query; },
      then: (resolve: (value: { data: unknown; error: null }) => unknown) => {
        let data: unknown = [];
        if (table === 'admin_scopes') data = [{ scope: 'ALL' }];
        if (table === 'profiles') data = { id: app.user_id, name: 'Partenaire fictif', email: 'test@example.invalid' };
        if (table === 'partner_applications') {
          const matches = filters.every(([key, value]) => app[key as keyof typeof app] === value);
          if (patch && matches) { writes.push({ table, patch }); app = { ...app, ...patch }; }
          data = matches ? (single ? app : [app]) : (single ? null : []);
        }
        return Promise.resolve(resolve({ data, error: null }));
      },
    };
    return query;
  };
  const db = { from, rpc: vi.fn(async () => ({ data: true, error: null })) };
  const ctx = { db, actor: { id: adminId, name: 'Administrateur fictif', email: 'admin@example.invalid' }, q: async (query: PromiseLike<{ data: unknown }>) => (await query).data } as unknown as EngineContext;
  isolated.countersign.mockImplementation(async () => {
    if (contractStatus !== 'SIGNED') throw Object.assign(new Error('La convention doit être signée.'), { code: 'CONTRACT_NOT_SIGNED' });
    contractStatus = 'COUNTERSIGNED';
  });
  isolated.request.mockImplementation(async (path: string, options?: { method?: string; body?: string }) => {
    if (path === '/v2/admin/partners' && !options?.method) return [{
      ...app, name: 'Partenaire fictif', email: 'test@example.invalid', registrationNumber: app.registration_number,
      phone: 'TEST', createdAt: base.updated_at,
      contract: { status: contractStatus, fileId: null, signedAt: signed ? base.updated_at : null, signerName: 'Signataire fictif', countersignedAt: null },
    }];
    if (options?.method !== 'POST') throw new Error(`Lecture inattendue : ${path}`);
    return adminRoutes(ctx, 'POST', path.replace('/v2/', '').split('/'), JSON.parse(options.body ?? '{}'));
  });
  return { ctx, writes, app: () => app, contract: () => contractStatus };
}
beforeEach(() => vi.clearAllMocks());

async function fillVerification(source = 'Référence fictive — test isolé uniquement') {
  fireEvent.change(screen.getByLabelText('Organisme ou registre consulté'), { target: { value: 'REGISTRE FICTIF' } });
  fireEvent.change(screen.getByLabelText('Source du contrôle : lien ou référence du justificatif'), { target: { value: source } });
  fireEvent.change(screen.getByLabelText('Date du contrôle'), { target: { value: '2026-12-05' } });
  fireEvent.change(screen.getByLabelText('Résultat du contrôle'), { target: { value: 'Simulation locale uniquement — aucune inscription vérifiée dans le monde réel.' } });
  fireEvent.click(screen.getByLabelText('J’ai vérifié l’inscription ou l’agrément auprès de la source indiquée.'));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le contrôle' }));
}

it('parcourt le contrôle puis l’activation fictive et relit les états sans créer de prestation', async () => {
  const f = fixture();
  const view = render(<AdminPartners />);
  await screen.findByText(base.organization);
  expect((screen.getByRole('button', { name: 'Activer et contresigner' }) as HTMLButtonElement).disabled).toBe(true);
  await expect(partnerRoutes(f.ctx, 'POST', ['partner', 'services'], { title: 'Prestation fictive' })).rejects.toThrow(/non actif/);
  await fillVerification();
  await waitFor(() => expect(currentPartnerVerification(f.app(), f.app().verification)?.checkedBy).toBe(adminId));
  expect(f.app().status).toBe('PENDING');
  expect(isolated.countersign).not.toHaveBeenCalled();
  await waitFor(() => expect((screen.getByRole('button', { name: 'Activer et contresigner' }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Activer et contresigner' }));
  await waitFor(() => expect(f.app().status).toBe('APPROVED'));
  expect(f.contract()).toBe('COUNTERSIGNED');
  expect(isolated.countersign).toHaveBeenCalledOnce();
  expect(isolated.notify).toHaveBeenCalledOnce();
  view.unmount();
  render(<AdminPartners />);
  await screen.findByText(base.organization);
  expect(screen.queryByRole('button', { name: 'Activer et contresigner' })).toBeNull();
  expect(currentPartnerVerification(f.app(), f.app().verification)?.source).toBe('Référence fictive — test isolé uniquement');
  expect(f.writes.map(w => w.table)).toEqual(['partner_applications', 'partner_applications']);
});

it('ne peut pas activer sans convention signée, même après contrôle', async () => {
  const f = fixture(false);
  render(<AdminPartners />);
  await screen.findByText(base.organization);
  await fillVerification();
  await waitFor(() => expect(currentPartnerVerification(f.app(), f.app().verification)).not.toBeNull());
  expect((screen.getByRole('button', { name: 'Activer et contresigner' }) as HTMLButtonElement).disabled).toBe(true);
  await expect(adminRoutes(f.ctx, 'POST', ['admin', 'partners', base.id], { decision: 'APPROVED', verified: true })).rejects.toThrow(/signée/);
  expect(f.app().status).toBe('PENDING');
  expect(f.contract()).toBe('DRAFT');
  expect(isolated.notify).not.toHaveBeenCalled();
});

it('un contrôle incomplet échoue et laisse l’activation fermée', async () => {
  const f = fixture();
  render(<AdminPartners />);
  await screen.findByText(base.organization);
  await fillVerification('x');
  await screen.findByRole('alert');
  expect(f.app().verification).toBeNull();
  expect(f.app().status).toBe('PENDING');
  expect(f.writes).toHaveLength(0);
  expect(isolated.countersign).not.toHaveBeenCalled();
  expect((screen.getByRole('button', { name: 'Activer et contresigner' }) as HTMLButtonElement).disabled).toBe(true);
});