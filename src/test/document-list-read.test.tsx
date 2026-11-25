import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/one/api', () => ({ request: mocks.request }));
import { SharesList } from '@/one/VaultShares';
import { SeriesSignatureList } from '@/one/SeriesSignature';

function deferred() {
  let resolve: (value: unknown) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
afterEach(() => { cleanup(); mocks.request.mockReset(); });

const cases = [
  { name: 'shares', endpoint: 'document-shares', render: (refreshKey: number) => <SharesList businessId="business" documents={[]} refreshKey={refreshKey} />,
    rows: (name: string) => [{ id: name, documentId: 'doc', recipient: name, expiresAt: '2099-12-01', maxDownloads: 3, downloadCount: 0, revokedAt: null, lastAccessAt: null }] },
  { name: 'signatures', endpoint: 'signature-requests', render: (refreshKey: number) => <SeriesSignatureList businessId="business" refreshKey={refreshKey} />,
    rows: (name: string) => [{ id: name, title: name, status: 'PENDING', createdAt: '2026-11-25', signers: [] }] },
];

for (const c of cases) describe(c.name, () => {
  it('can retry a failed read and retrieve the actual rows without any write', async () => {
    mocks.request.mockRejectedValueOnce(new Error('read failed')).mockResolvedValueOnce(c.rows('Recovered row'));
    render(c.render(0));
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await act(async () => {});
    expect(screen.getByText(/Recovered row/)).toBeTruthy();
    expect(mocks.request.mock.calls).toEqual([
      [`/v2/businesses/business/${c.endpoint}`], [`/v2/businesses/business/${c.endpoint}`],
    ]);
  });
  it('ignores an older response after a refresh', async () => {
    const old = deferred(); const current = deferred();
    mocks.request.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const view = render(c.render(0));
    view.rerender(c.render(1));
    await act(async () => current.resolve(c.rows('Current row')));
    await act(async () => old.resolve(c.rows('Obsolete row')));
    expect(screen.getByText(/Current row/)).toBeTruthy();
    expect(screen.queryByText(/Obsolete row/)).toBeNull();
  });
  it('ignores an older failure after a successful refresh', async () => {
    const old = deferred(); const current = deferred();
    mocks.request.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const view = render(c.render(0));
    view.rerender(c.render(1));
    await act(async () => current.resolve(c.rows('Current row')));
    await act(async () => old.reject(new Error('obsolete failure')));
    expect(screen.getByText(/Current row/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });
});