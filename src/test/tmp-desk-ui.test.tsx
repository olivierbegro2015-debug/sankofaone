import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const calls: { path: string; opts?: { method?: string; body?: string } }[] = [];
let state: Record<string, unknown> = {};
vi.mock('../one/api', () => ({
  request: vi.fn(async (path: string, opts?: { method?: string; body?: string }) => {
    calls.push({ path, ...(opts ? { opts } : {}) });
    if (path === '/v2/desk/dossiers' && (!opts?.method || opts.method === 'GET')) return state.list;
    if (path.endsWith('/workspace')) return state.ws;
    if (path.endsWith('/payment')) return {};
    if (path.endsWith('/handover')) return { path: '/remise/TOKEN_abcdefghijklmnopqrstu', expiresAt: '2026-12-15T00:00:00Z' };
    if (path === '/v2/desk/agents') return [];
    if (path === '/v2/partner/contract') return { status: 'COUNTERSIGNED' };
    return {};
  }),
  currentUserId: vi.fn(async () => 'u1'),
}));
import { AgencyDeskApp } from '../one/AgencyDesk';

const base = { id: 'd1', businessId: 'b1', businessName: 'Awa Couture', legalForm: 'SARLU', city: 'Abidjan', activity: 'Couture', firstName: 'Awa', lastName: 'Koné', phone: '+2250700000000', agentName: 'Koffi', mine: true, recordId: null, recordStatus: null, stage: 'PAYMENT', paidAmount: null, paidAt: null, receiptReference: null, signedScanDocumentId: null, signedScanAt: null, handoverExpiresAt: null, claimedAt: null, createdAt: '2026-11-15T10:00:00Z' };
const session = { user: { id: 'u1', name: 'Koffi', email: 'k@x.ci' }, businesses: [], mode: 'development' as const, desk: 'AGENT' as const };
const desk = (role: string) => ({ applicationId: 'a1', organization: 'GUDE-PME', country: 'CI', profession: 'gude_pme', role, name: 'Koffi' });

describe('desk screens (throwaway check)', () => {
  beforeEach(() => { calls.length = 0; });
  it('agent: records the payment with the receipt number, no agents tab', async () => {
    state = { list: { desk: desk('AGENT'), fee: 20000, items: [base] }, ws: { business: { id: 'b1', name: 'Awa Couture', legalForm: 'SARLU', country: 'CI', city: 'Abidjan', activity: 'Couture', status: 'DRAFT', role: 'OWNER' }, records: [], documents: [], audit: [], connectors: [], journal: [] } };
    render(<AgencyDeskApp session={session} lang="fr" setLang={() => {}} onLogout={() => {}} />);
    await screen.findByText('Awa Koné');
    expect(screen.queryByText('Mes agents')).toBeNull();
    expect(screen.queryByText('Gérer')).toBeNull();
    fireEvent.click(screen.getByText(/Ouvrir/));
    const input = await screen.findByLabelText('Numéro du reçu');
    fireEvent.change(input, { target: { value: 'REC-0001' } });
    fireEvent.click(screen.getByText(/Enregistrer le paiement de/));
    await waitFor(() => expect(calls.some(c => c.path === '/v2/desk/dossiers/d1/payment')).toBe(true));
    const pay = calls.find(c => c.path === '/v2/desk/dossiers/d1/payment')!;
    expect(JSON.parse(pay.opts!.body!)).toEqual({ receiptReference: 'REC-0001' });
  });
  it('head: sees the agents tab and every dossier', async () => {
    state = { list: { desk: desk('HEAD'), fee: 20000, items: [{ ...base, mine: false }] } };
    render(<AgencyDeskApp session={{ ...session, desk: 'HEAD' }} lang="fr" setLang={() => {}} onLogout={() => {}} />);
    await screen.findByText('Awa Koné');
    expect(screen.getAllByText('Mes agents').length).toBeGreaterThan(0);
    expect(screen.getByText(/Agent : Koffi/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Ouvrir/));
    await screen.findByText(/seul son agent peut agir dessus/);
    expect(screen.queryByLabelText('Numéro du reçu')).toBeNull();
  });
  it('agent: creates the handover link once the company is created', async () => {
    const created = { ...base, stage: 'CREATED', paidAt: '2026-11-15T10:00:00Z', paidAmount: 20000, receiptReference: 'REC-1', signedScanAt: '2026-11-15T11:00:00Z', recordStatus: 'OFFICIAL_PROOF_RECORDED' };
    state = { list: { desk: desk('AGENT'), fee: 20000, items: [created] }, ws: { business: { id: 'b1', name: 'Awa Couture', legalForm: 'SARLU', country: 'CI', city: 'Abidjan', activity: 'Couture', status: 'DRAFT', role: 'OWNER' }, records: [{ id: 'r1', kind: 'formalizations', title: 'x', status: 'OFFICIAL_PROOF_RECORDED', data: {}, createdAt: '2026-11-15T10:00:00Z', updatedAt: '2026-11-15T12:00:00Z', businessId: 'b1', revision: 3 }], documents: [], audit: [], connectors: [], journal: [] } };
    render(<AgencyDeskApp session={session} lang="fr" setLang={() => {}} onLogout={() => {}} />);
    await screen.findByText('Awa Koné');
    fireEvent.click(screen.getByText(/Ouvrir/));
    fireEvent.click(await screen.findByText('Créer le lien de remise'));
    await screen.findByText(/\/remise\/TOKEN_abcdefghijklmnopqrstu/);
    expect(screen.getByText('Envoyer par WhatsApp').closest('a')!.getAttribute('href')).toContain('wa.me/2250700000000');
  });
});
