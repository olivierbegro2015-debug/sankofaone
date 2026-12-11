import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DeskTariffs } from '@/one/desk/DeskTariffs';
import { CampaignSharingPanel } from '@/one/desk/DeskSharing';
import { PartnerContractCard } from '@/one/PartnerContractCard';
import { request } from '@/one/api';

vi.mock('@/one/api', () => ({ request: vi.fn() }));
vi.mock('@/one/v5/Shell', () => ({ C5Head: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/one/SignatureDialog', () => ({ SignatureDialog: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('reprise des lectures du guichet et de la convention', () => {
  it('relit la grille sans envoyer de proposition de tarif', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Lecture impossible.')).mockResolvedValueOnce({ effective: { mode: 'ENTREPRENEUR', lines: [], version: null }, items: [], canPropose: false });
    render(<DeskTariffs organization="GUICHET FICTIF" />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Frais du guichet' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/desk/tariffs', { fresh: true });
  });
  it('relit les accords sans exporter ni partager de données', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Lecture impossible.')).mockResolvedValueOnce({ items: [], canManage: false, neverShared: '' });
    render(<CampaignSharingPanel campaigns={[]} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/desk/sharing', { fresh: true });
  });
  it('récupère la convention sans signer ni télécharger le document', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Convention indisponible.')).mockResolvedValueOnce({ status: 'SIGNED', basis: 'OHADA', country: 'CI', lang: 'fr', signedAt: null, countersignedAt: null });
    render(<PartnerContractCard />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Convention signée, en attente de la contresignature de Legalis Africa' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/partner/contract', { fresh: true });
  });
});