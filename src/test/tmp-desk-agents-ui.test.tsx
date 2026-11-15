import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const calls: { path: string; body?: string }[] = [];
const agents = [
  { id: 'a1', name: 'Koffi', email: 'koffi@gude.ci', status: 'ACTIVE', invitedAt: null, inviteExpiresAt: null, acceptedAt: '2026-11-10T10:00:00Z', createdAt: '2026-11-09T10:00:00Z', removedAt: null, removedReason: null, openDossiers: 3 },
  { id: 'a2', name: 'Awa', email: 'awa@gude.ci', status: 'ACTIVE', invitedAt: null, inviteExpiresAt: null, acceptedAt: '2026-11-10T10:00:00Z', createdAt: '2026-11-09T10:00:00Z', removedAt: null, removedReason: null, openDossiers: 0 },
  { id: 'a3', name: 'Yao', email: 'yao@gude.ci', status: 'INVITED', invitedAt: '2026-11-14T10:00:00Z', inviteExpiresAt: '2099-11-21T10:00:00Z', acceptedAt: null, createdAt: '2026-11-14T10:00:00Z', removedAt: null, removedReason: null, openDossiers: 0 },
];
vi.mock('../one/api', () => ({
  request: vi.fn(async (path: string, o: { body?: string } = {}) => {
    calls.push({ path, body: o.body });
    if (path === '/v2/desk/dossiers') return { desk: { applicationId: 'x', organization: 'GUDE-PME', country: 'CI', profession: 'gude_pme', role: 'HEAD', name: 'Chef' }, fee: 20000, items: [] };
    if (path === '/v2/desk/agents') return agents;
    if (path === '/v2/desk/agents/events') return [{ id: 'e1', agentName: 'Yao', action: 'INVITED', reason: null, reassigned: 0, by: 'HEAD', createdAt: '2026-11-14T10:00:00Z' }];
    if (path.endsWith('/deactivate')) return { ok: true, reassigned: 3 };
    return { ok: true };
  }),
}));
vi.mock('../one/v5/Shell', () => ({ C5Shell: ({ children, deskNav }: any) => <div>{deskNav}{children}</div>, C5Head: ({ title, sub }: any) => <h1>{title} {sub}</h1> }));
vi.mock('../one/PartnerContractCard', () => ({ PartnerContractCard: () => null }));
vi.mock('../one/v5/DossierExpress', () => ({ DossierExpress: () => null }));
vi.mock('../one/v5/DossierTrack', () => ({ DossierTrack: () => null }));

import { AgencyDeskApp, DeskInvitation } from '../one/AgencyDesk';

beforeEach(() => { calls.length = 0; });

describe('desk agents screen', () => {
  it('shows rules, requires confirmation, then removes with reason and heir', async () => {
    render(<AgencyDeskApp session={{ user: { id: 'u', name: 'Chef', email: 'c@x' }, businesses: [], mode: 'development', desk: 'HEAD' } as any} lang="fr" setLang={() => {}} onLogout={() => {}} />);
    fireEvent.click(await screen.findByText('Mes agents'));
    await screen.findByText('Les règles du responsable');
    expect(screen.getByText(/3 \/ 50/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Adresse e-mail/), { target: { value: 'new@gude.ci' } });
    fireEvent.click(screen.getByText('Envoyer l’invitation'));
    await screen.findByText(/Confirme que cette personne/);
    expect(calls.some(c => c.path === '/v2/desk/agents' && c.body)).toBe(false);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Envoyer l’invitation'));
    await screen.findByText(/Invitation envoyée/);
    expect(JSON.parse(calls.find(c => c.path === '/v2/desk/agents' && c.body)!.body!)).toEqual({ email: 'new@gude.ci', confirmMember: true });
    fireEvent.click(screen.getAllByText('Retirer l’accès')[0]);
    await screen.findByText(/3 dossier\(s\) en cours passe/);
    fireEvent.click(screen.getByText('Retirer l’accès maintenant'));
    await screen.findByText(/Choisis pourquoi/);
    fireEvent.change(screen.getByLabelText(/Pourquoi/), { target: { value: 'LEFT' } });
    fireEvent.change(screen.getByLabelText(/Qui reprend/), { target: { value: 'a2' } });
    await screen.findByText(/passe\(nt\) à Awa/);
    fireEvent.click(screen.getByText('Retirer l’accès maintenant'));
    await waitFor(() => expect(calls.some(c => c.path === '/v2/desk/agents/a1/deactivate')).toBe(true));
    expect(JSON.parse(calls.find(c => c.path.endsWith('/deactivate'))!.body!)).toEqual({ reason: 'LEFT', reassignTo: 'a2' });
    await screen.findByText(/Accès retiré\. 3/);
  });
  it('the invited agent must accept the rules', async () => {
    const onAccepted = vi.fn();
    render(<DeskInvitation invite={{ id: 'i1', organization: 'GUDE-PME', country: 'CI', expiresAt: '2099-01-01T00:00:00Z' }} onAccepted={onAccepted} onLater={() => {}} />);
    fireEvent.click(screen.getByText('Accepter et ouvrir le guichet'));
    await screen.findByText(/Lis et accepte/);
    expect(calls.length).toBe(0);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Accepter et ouvrir le guichet'));
    await waitFor(() => expect(onAccepted).toHaveBeenCalled());
    expect(calls[0]).toEqual({ path: '/v2/desk/invitations/i1/accept', body: JSON.stringify({ rulesAccepted: true }) });
  });
});
