// Saisie simple : « Enregistrer » valide tout de suite pour le dirigeant (moteur simulé, aucune donnée réelle).
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/one/api', () => ({ request: (...a: unknown[]) => request(...a) }));
vi.mock('../api', () => ({ request: (...a: unknown[]) => request(...a) }));
vi.mock('@/one/receipt.functions', () => ({ readReceipt: vi.fn() }));

import { LedgerView } from '@/one/LedgerView';
import type { Business, DocumentItem, LedgerEntry } from '@/one/types';

const biz = (role: 'OWNER' | 'ASSISTANT') => ({ id: 'b1', name: 'TEST', country: 'CI', role } as unknown as Business);
const docs = [{ id: 'd1', name: 'Reçu test.pdf' } as DocumentItem];
const fill = () => {
  fireEvent.change(screen.getByPlaceholderText('118000'), { target: { value: '10000' } });
  const select = screen.getAllByRole('combobox').find(s => (s as HTMLSelectElement).querySelector('option[value="d1"]'))!;
  fireEvent.change(select, { target: { value: 'd1' } });
};
const statuses = () => request.mock.calls.filter(c => c[1]?.method === 'PATCH').map(c => JSON.parse(c[1].body).status);

describe('saisie simple des écritures', () => {
  beforeEach(() => { request.mockReset(); request.mockImplementation((_p: string, o?: { method?: string }) => Promise.resolve(o?.method === 'POST' ? { id: 'e1', status: 'DRAFT' } : {})); });

  it('le dirigeant enregistre et valide en un clic', async () => {
    render(<LedgerView business={biz('OWNER')} entries={[]} documents={docs} onRefresh={() => {}} />);
    fill();
    fireEvent.click(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
    await waitFor(() => expect(statuses()).toEqual(['IN_REVIEW', 'APPROVED']));
    await screen.findByText('Enregistré et validé : il compte dans tes chiffres.');
  });

  it('case décochée : l’écriture reste en brouillon', async () => {
    render(<LedgerView business={biz('OWNER')} entries={[]} documents={docs} onRefresh={() => {}} />);
    fill();
    fireEvent.click(screen.getByRole('checkbox', { name: /Valider tout de suite/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
    await screen.findByText('Gardé en brouillon. Valide-le dans le journal pour qu’il compte.');
    expect(statuses()).toEqual([]);
  });

  it('un assistant demande seulement la revue', async () => {
    render(<LedgerView business={biz('ASSISTANT')} entries={[]} documents={docs} onRefresh={() => {}} />);
    fill();
    fireEvent.click(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
    await waitFor(() => expect(statuses()).toEqual(['IN_REVIEW']));
  });

  it('« Tout valider » valide chaque écriture en attente après confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const entries = [{ id: 'a', status: 'DRAFT', label: 'A', date: '2026-11-01', lines: [], documentId: 'd1' }, { id: 'b', status: 'IN_REVIEW', label: 'B', date: '2026-11-02', lines: [], documentId: 'd1' }] as unknown as LedgerEntry[];
    render(<LedgerView business={biz('OWNER')} entries={entries} documents={docs} onRefresh={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tout valider' }));
    await waitFor(() => expect(statuses()).toEqual(['IN_REVIEW', 'APPROVED', 'APPROVED']));
  });
});
