import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PartnerApi } from '@/one/PartnerApi';
import { PartnerClientele } from '@/one/PartnerClientele';
import { PartnerBatches } from '@/one/PartnerBatches';
import { request } from '@/one/api';

vi.mock('@/one/api', () => ({ request: vi.fn() }));
vi.mock('@/one/appI18n', () => ({ L: (s: string) => s, appLocale: () => 'fr-FR', addTranslations: vi.fn() }));
vi.mock('@/one/CountrySearchSelect', () => ({ CountrySearchSelect: () => null }));
vi.mock('@/one/loadError', () => ({ reportLoadError: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('reprise des écrans partenaires après panne de lecture', () => {
  it('relit les lots sans générer de liens ni inscrire des entrepreneurs', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Connexion interrompue')).mockResolvedValueOnce([]);
    render(<PartnerBatches />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion interrompue');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/partner/batches', { fresh: true });
  });
  it('affiche l’erreur et relit uniquement les données API au clic', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Connexion interrompue')).mockResolvedValueOnce({ apps: [], requests: [] });
    render(<PartnerApi country="CI" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion interrompue');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Demander un accès API' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/partner/api', { fresh: true });
  });
  it('permet de récupérer la clientèle sans créer de client ni lien', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('Connexion interrompue')).mockResolvedValueOnce({ country: 'CI', code: '', rateBp: 0, clients: [], commissions: { due: 0, paid: 0, items: [] }, owned: [] });
    render(<PartnerClientele onCreateClient={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion interrompue');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: 'Apporter des clients' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith('/v2/partner/clientele', { fresh: true });
  });
});