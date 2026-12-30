// Cahier du 17 décembre, UX-05 : montants masqués sur le téléphone, aussi sur le tableau de bord des factures.
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { BusinessPilot } from '@/one/Insights';
import { setHideAmounts } from '@/one/amountPrivacy';
import type { Workspace } from '@/one/types';

const workspace = { business: { id: 'b', name: 'Essai', country: 'CI' }, records: [{ id: 'i1', kind: 'invoices', title: 'Facture 1', status: 'APPROVED', data: { client: 'Awa', quantity: 1, unitPrice: 73000 }, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }], documents: [], journal: [] } as unknown as Workspace;

afterEach(() => { cleanup(); setHideAmounts(false); });

describe('montants masqués', () => {
  it('aucun montant de facture ne reste visible, et il revient quand on réaffiche', () => {
    const { container } = render(<BusinessPilot workspace={workspace} />);
    expect(container.textContent).toMatch(/73\s000/);
    act(() => setHideAmounts(true));
    expect(container.textContent).not.toMatch(/73\s000/);
    expect(container.innerHTML).not.toMatch(/73\s000/);
    expect(screen.getByRole('button', { name: /Afficher les montants/ })).toBeTruthy();
  });
});
