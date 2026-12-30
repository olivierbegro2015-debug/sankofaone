import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/one/api', () => ({ request: mocks.request }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => vi.fn() }));
vi.mock('@/one/payments.functions', () => ({ startPayment: vi.fn(), refreshMyPayments: vi.fn() }));
vi.mock('@/one/QuoteCard', () => ({ QuoteCard: () => null }));
vi.mock('@/one/exchange.functions', () => ({ getRates: vi.fn() }));
vi.mock('@/one/vat.functions', () => ({ getVatRate: vi.fn(async () => ({ rateBp: 0 })) }));
vi.mock('@/one/funnelTrack', () => ({ trackUx: vi.fn() }));

import { Subscriptions } from '@/one/Subscriptions';

function deferred() {
  let resolve: (value: unknown) => void = () => {};
  let reject: (reason: Error) => void = () => {};
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const subscription = (businessName: string, plan: 'TPE' | 'PME') => ({
  businessName, plan, expiresAt: '2026-12-25', history: [], isOwner: true,
});

afterEach(() => { cleanup(); mocks.request.mockReset(); });

describe('subscription reads stay attached to the selected business', () => {
  it('clears the old subscription while the selected business is still loading', async () => {
    const old = deferred(); const current = deferred();
    mocks.request.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const view = render(<Subscriptions businessId="old-business" />);
    await act(async () => old.resolve(subscription('Old business', 'TPE')));
    expect(screen.getByText('Old business')).toBeTruthy();
    view.rerender(<Subscriptions businessId="current-business" />);
    expect(screen.queryByText('Old business')).toBeNull();
    // The « Au mois » / « À l’année » switch stays usable; every payment button waits for the new business.
    const buttons = screen.getAllByRole('button').filter(b => !b.hasAttribute('aria-pressed'));
    expect(buttons.length).toBe(2);
    for (const button of buttons) expect(button.hasAttribute('disabled')).toBe(true);
    await act(async () => current.resolve(subscription('Current business', 'PME')));
    expect(screen.getByText('Current business')).toBeTruthy();
  });

  it('ignores an older business response arriving after the current one', async () => {
    const old = deferred(); const current = deferred();
    mocks.request.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const view = render(<Subscriptions businessId="old-business" />);
    view.rerender(<Subscriptions businessId="current-business" />);
    await act(async () => current.resolve(subscription('Current business', 'PME')));
    await act(async () => old.resolve(subscription('Old business', 'TPE')));
    expect(screen.getByText('Current business')).toBeTruthy();
    expect(screen.queryByText('Old business')).toBeNull();
    expect(screen.getByText(/^PME —/)).toBeTruthy();
  });

  it('does not show a previous business failure after the new business loads', async () => {
    const old = deferred(); const current = deferred();
    mocks.request.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const view = render(<Subscriptions businessId="old-business" />);
    view.rerender(<Subscriptions businessId="current-business" />);
    await act(async () => current.resolve(subscription('Current business', 'PME')));
    await act(async () => old.reject(new Error('Offline')));
    expect(screen.getByText('Current business')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});