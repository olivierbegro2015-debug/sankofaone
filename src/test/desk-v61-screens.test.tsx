// Guichet V6.1 : les écrans principaux s'affichent et envoient ce que le moteur attend (moteur simulé).
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/one/api', () => ({ request: (...a: unknown[]) => request(...a) }));
vi.mock('../api', () => ({ request: (...a: unknown[]) => request(...a) }));

import { DeskCensusForm } from '@/one/desk/DeskCensusForm';
import { DeskCensusList } from '@/one/desk/DeskCensusList';
import { DeskCensusDetail } from '@/one/desk/DeskCensusDetail';
import { orientationFor } from '@/one/desk/census';
import type { CensusDetail, DeskProfile } from '@/one/desk/types';

const profile: DeskProfile = { role: 'INTAKE_AGENT', roleLabel: 'Agent de recensement', isHead: false, unit: null, actions: ['census.create', 'dossier.hold'], scope: 'OWN', desk: { organization: 'GUDE-PME', country: 'CI', profession: 'gude_pme', name: 'Koffi' } };
const item = { id: 'c1', reference: 'REC-CI-26000001', name: 'Maman Awa', usualName: 'Maman Awa', commune: 'Adjamé', city: 'Abidjan', sector: 'COMMERCE', trade: 'Vente de pagnes', status: 'RECENSE' as const, statusAt: '2026-11-15T10:00:00Z', abandoned: false, duplicateOf: null, duplicateSuspects: 0, agentName: 'Koffi', mine: true, regionId: null, siteId: null, campaignId: null, createdAt: '2026-11-15T10:00:00Z', late: false, risks: [] as never[] };

beforeEach(() => request.mockReset());

describe('écrans du guichet', () => {
  it('recenser en 3 écrans puis afficher l’accusé avec la référence', async () => {
    request.mockResolvedValue({ created: item, duplicates: [], replayed: false });
    render(<DeskCensusForm country="CI" organization="GUDE-PME" agentName="Koffi" campaigns={[]} onDone={() => {}} onAgain={() => {}} onOpen={() => {}} />);
    fireEvent.change(screen.getByLabelText('Ou nom sous lequel il est connu'), { target: { value: 'Maman Awa' } });
    fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Abidjan' } });
    fireEvent.change(screen.getByLabelText('Commune'), { target: { value: 'Adjamé' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuer/ }));
    fireEvent.change(screen.getByLabelText('Métier ou activité principale'), { target: { value: 'Vente de pagnes' } });
    fireEvent.change(screen.getByLabelText('Secteur'), { target: { value: 'COMMERCE' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuer/ }));
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le recensement/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('expliqué');
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('checkbox')[0]!);
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le recensement/ }));
    expect((await screen.findAllByText(/REC-CI-26000001/)).length).toBeGreaterThan(0);
    const body = JSON.parse(request.mock.calls[0]![1].body);
    expect(body).toMatchObject({ usualName: 'Maman Awa', commune: 'Adjamé', sector: 'COMMERCE', infoGiven: true });
    expect(body.clientRequestId).toMatch(/^[0-9a-f]{32}$/);
  });

  it('la liste cherche côté serveur et affiche les compteurs', async () => {
    request.mockResolvedValue({ page: 1, pageSize: 25, total: 1, counters: { RECENSE: 1 }, items: [item] });
    render(<DeskCensusList profile={profile} units={[]} onOpen={() => {}} onNew={() => {}} />);
    expect(await screen.findByText(/Maman Awa/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Recensé · 1/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Chercher/), { target: { value: '0701' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chercher' }));
    await waitFor(() => expect(JSON.parse(request.mock.calls.at(-1)![1].body).q).toBe('0701'));
  });

  it('le contrôleur juridique voit le contrôle automatique séparé et peut renvoyer le dossier', async () => {
    const detail: CensusDetail = {
      ...item, status: 'CONTROLE_JURIDIQUE' as never, firstName: 'Awa', lastName: 'Koné', phone: null, regionLabel: '', district: '', location: '', language: 'Dioula', channel: 'DESK', startedOn: '', existing: true, workers: 2, partners: 'ALONE', revenueBand: null,
      hasRccm: false, hasDfe: false, otherProof: '', needsLicense: false, need: 'FORMALIZATION', infoGivenAt: '2026-11-15T10:00:00Z', legalBasis: 'INFORMED_MANDATE', mandateAt: '2026-11-15T10:00:00Z', mandateReference: null,
      proposedSituation: 'INFORMAL', situation: 'INFORMAL', situationNote: null, diagnosedAt: '2026-11-15T10:00:00Z', path: 'FORMALIZE', pathLabel: null, form: 'SARLU', orientationValidatedAt: '2026-11-15T10:00:00Z',
      orientation: orientationFor('INFORMAL', {}, { code: 'CI', ohada: true, authority: 'CEPICI' }), instructionAt: null, complementRequestedAt: null, complementNote: null, complementResolvedAt: null, refusalAt: null, refusalNote: null,
      deliveredAt: null, followupStartedAt: null, abandonedAt: null, abandonReason: null, milestones: {}, blockers: [], country: 'CI',
      dossier: { id: 'd1', businessId: 'b1', recordId: 'r1', recordStatus: 'IN_REVIEW', signedScanAt: null, claimedAt: null, handoverExpiresAt: null, reviewNote: null, reviewType: null },
      followup: [], charges: [{ id: 'ch1', type: 'SERVICE', label: 'Honoraires SANKOFA ONE', payer: 'AGENCY', amount: 20_000, status: 'DUE', receiptReference: null, settlementReference: null, paidAt: null, tariffVersion: 1 }],
      can: { holder: false, supervise: false, review: true, pay: false, actions: [] }, events: [],
    };
    request.mockImplementation((path?: string, opts?: { method?: string; body?: string }) => {
      if (String(path).endsWith('/review')) return Promise.resolve({ recordStatus: 'IN_REVIEW', fields: { companyName: 'AWA PAGNES SARLU' }, idDocumentId: null, automatic: [{ label: 'Pièce d’identité lisible', ok: true }], documents: [] });
      if (opts?.method === 'POST') return Promise.resolve({ ...detail, status: 'PIECES_MANQUANTES', can: { ...detail.can, review: false } });
      return Promise.resolve(detail);
    });
    render(<DeskCensusDetail id="c1" organization="GUDE-PME" lang="fr" onBack={() => {}} />);
    expect(await screen.findByText('AWA PAGNES SARLU')).toBeInTheDocument();
    expect(screen.getByText('Contrôle automatique')).toBeInTheDocument();
    expect(screen.getByText(/Payé par GUDE-PME/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Renvoyer pour compléments/ }));
    await waitFor(() => expect(request.mock.calls.some(c => c[0] === '/v2/desk/census/c1/legal-review' && JSON.parse(c[1].body).decision === 'RETURNED')).toBe(true));
  });
});
