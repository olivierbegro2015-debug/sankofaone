// Un paiement d’états financiers réservé sans page de paiement doit pouvoir être repris par le dirigeant, et par lui seul.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const start = vi.fn(async (_: unknown) => ({ ok: false as const, message: 'essai' }));
vi.mock('@/one/payments.functions', () => ({ startEfPayment: (a: unknown) => start(a) }));

import { EfPaymentCard, type EfPayment } from '@/one/EfStatementsView';

const pending: EfPayment = { amount: 75000, correctionsIncluded: 1, paidAt: null, pending: true, open: true, blocker: '' };
afterEach(() => { cleanup(); start.mockClear(); });

describe('reprise du paiement des états financiers', () => {
  it('le dirigeant reprend le paiement du même dossier', async () => {
    render(<EfPaymentCard businessId="b" caseId="c" payment={pending} isOwner />);
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre mon paiement' }));
    await waitFor(() => expect(start).toHaveBeenCalledWith({ data: { businessId: 'b', caseId: 'c' } }));
  });
  it('un membre non dirigeant ou un dossier payé n’a pas ce bouton', () => {
    render(<EfPaymentCard businessId="b" caseId="c" payment={pending} isOwner={false} />);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();
    render(<EfPaymentCard businessId="b" caseId="c" payment={{ ...pending, pending: false, paidAt: '2026-12-30T00:00:00Z' }} isOwner />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
