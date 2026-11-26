import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ listOps: vi.fn() }));
vi.mock('@/one/api', () => ({ currentUserId: async () => 'user-1', legacyActions: () => [], deleteLegacyAction: vi.fn(), rawCall: vi.fn() }));
vi.mock('@/one/offlineVault', () => ({
  listOps: m.listOps, vaultStatus: async () => 'unlocked', lastSyncedAt: async () => null,
  deleteOp: vi.fn(), enableVault: vi.fn(), lockVault: vi.fn(), MIN_PASSPHRASE: 12, resolveConflict: vi.fn(), syncNow: vi.fn(), unlockVault: vi.fn(), wipeVault: vi.fn(),
}));
import { OfflineCenter } from '@/one/OfflineCenter';
afterEach(() => { cleanup(); m.listOps.mockReset(); });

describe('OfflineCenter drafts read', () => {
  it('shows « Lecture impossible » instead of 0 drafts, then recovers on Réessayer', async () => {
    m.listOps.mockRejectedValueOnce(new Error('idb')).mockResolvedValueOnce([{ id: 'a', state: 'QUEUED', createdAt: '2026-11-26' }]);
    render(<OfflineCenter />);
    await act(async () => {});
    expect(screen.getByText('Lecture impossible')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await act(async () => {});
    expect(screen.queryByText('Lecture impossible')).toBeNull();
    expect(screen.getByText('1')).toBeTruthy();
  });
});
