import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ list: vi.fn(), assign: vi.fn(), mark: vi.fn() }));
vi.mock('@/one/selfCensus.functions', () => ({ listSelfCensusForDesk: mocks.list, assignSelfCensusCallback: mocks.assign, markSelfCensusCallback: mocks.mark }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (f: unknown) => f }));
vi.mock('@/one/api', () => ({ request: vi.fn() }));
import { SelfCensusPanel } from '@/one/desk/DeskDashboard';
const data = { canAssign: true, advisers: [{ userId: 'a', name: 'Koffi' }], total: 1, web: 1, whatsapp: 0, shared: [], byPath: [], byCommune: [], byIncome: [], demographics: { consented: 0, bySex: [], byAge: [], sexUnanswered: 0, ageUnanswered: 0 }, callbacks: [{ id: 'x', firstName: 'Awa', activity: 'Vente', commune: 'Abobo', unknown: ['Depuis quand'], contact: null, channel: 'WEB', at: '2026-12-21T14:00:00Z', assignee: null, assigneeName: '', dueAt: '2026-12-22T14:00:00Z' }] };
beforeEach(() => { vi.clearAllMocks(); mocks.list.mockResolvedValue(data); mocks.assign.mockResolvedValue({ ok: true }); mocks.mark.mockResolvedValue({ ok: true }); });
describe('écran de rappel (appels simulés)', () => {
  it('la direction choisit un conseiller puis attribue, sans révéler de numéro sans accord', async () => {
    render(<SelfCensusPanel />);
    await screen.findByRole('combobox', { name: 'Conseiller · Awa' });
    expect(screen.getByText(/24 heures après la création du rappel/)).toBeInTheDocument();
    expect(screen.getByText('N’a pas accepté d’être appelé : aucun numéro montré.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Conseiller · Awa' }), { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Attribuer le rappel' }));
    await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith({ data: { id: 'x', userId: 'a' } }));
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
  });
  it('un conseiller n’a pas de contrôle d’attribution mais peut terminer son rappel', async () => {
    mocks.list.mockResolvedValue({ ...data, canAssign: false, advisers: [] });
    render(<SelfCensusPanel />); await screen.findByRole('button', { name: 'Rappel fait' });
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rappel fait' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledWith({ data: { id: 'x' } }));
    await waitFor(() => expect(screen.queryByTestId('census-callbacks')).not.toBeInTheDocument());
  });
});
