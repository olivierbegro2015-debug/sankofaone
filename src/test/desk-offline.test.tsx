// @vitest-environment jsdom
// Mode agent hors connexion du guichet : brouillons chiffrés sur le téléphone, envoi sans double création,
// et aucun changement à l'écran tant que l'envoi en ligne fonctionne.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
vi.mock('@/one/api.functions', () => ({ sankofaApi: vi.fn() }));
vi.mock('@/one/api', async () => {
  class ApiRequestError extends Error { constructor(message: string, public status: number, public code?: string) { super(message); } }
  return { ApiRequestError, request: (...a: unknown[]) => request(...a) };
});
vi.mock('../api', async () => await import('@/one/api'));

import { ApiRequestError } from '@/one/api';
import { DeskCensusForm } from '@/one/desk/DeskCensusForm';
import { __resetVaultForTests, censusDraftCount, enableVault, listCensusDrafts, lockVault, saveCensusDraft, sendCensusDrafts } from '@/one/offlineVault';
import { CENSUS_DRAFT_MAX, nextCensusState, sanitizeCensusDraft, type CensusDraft, type CensusSendResult } from '@/one/desk/offlineCensus';

const U = '11111111-1111-4111-8111-111111111111';
const PASS = 'une phrase longue 2026';
const DESK = 'CI|gude_pme|GUDE-PME';
const draft = (id: string, extra: Partial<CensusDraft> = {}): CensusDraft => ({
  id, userId: U, deskKey: DESK, savedAt: '2026-11-15T10:00:00.000Z', updatedAt: '2026-11-15T10:00:00.000Z', state: 'QUEUED',
  a: { firstName: 'Awa', lastName: 'Koné', usualName: 'Maman Awa', phone: '0701020304', regionLabel: '', city: 'Abidjan', commune: 'Adjamé', district: '', location: '', language: 'Dioula', channel: 'DESK' },
  b: { trade: 'Vente de pagnes', sector: 'COMMERCE', startedOn: '2021', existing: true, workers: '2', partners: 'ALONE', revenueBand: '', hasRccm: false, hasDfe: false, otherProof: '', needsLicense: false, need: 'FORMALIZATION' },
  c: { infoGiven: true, mandate: false, mandateReference: '', campaignId: '' }, ...extra,
});
const hex = (n: number) => n.toString(16).padStart(32, '0');
const created = (id: string): CensusSendResult => ({ ok: true, result: { created: { id, reference: 'REC-CI-26000001', name: 'Maman Awa' }, duplicates: [] } });

beforeEach(async () => { request.mockReset(); await __resetVaultForTests(); indexedDB.deleteDatabase('sankofa-offline-vault'); });

describe('règles des brouillons de recensement', () => {
  it('ne garde que les champs du formulaire', () => {
    const d = sanitizeCensusDraft({ ...draft(hex(1)), idNumber: 'CI0001', a: { ...draft(hex(1)).a, idNumber: 'CI0001' } });
    expect(JSON.stringify(d)).not.toContain('CI0001');
    expect(sanitizeCensusDraft({ ...draft(hex(1)), id: 'pas-un-id' })).toBeNull();
  });
  it('pas de réseau = rien n’est parti ; coupure = à renvoyer ; refus = à corriger', () => {
    expect(nextCensusState({ ok: false, status: 0, code: 'OFFLINE' })).toBe('QUEUED');
    expect(nextCensusState({ ok: false, status: 0, code: 'UNKNOWN_RESULT' })).toBe('UNKNOWN_RESULT');
    expect(nextCensusState({ ok: false, status: 503 })).toBe('UNKNOWN_RESULT');
    expect(nextCensusState({ ok: false, status: 400, code: 'INVALID_INPUT' })).toBe('REJECTED');
    expect(nextCensusState({ ok: true, result: { created: null, duplicates: [] } })).toBe('DUPLICATES');
  });
});

describe('coffre du téléphone', () => {
  it('chiffre le brouillon et refuse la lecture coffre verrouillé', async () => {
    await enableVault(U, PASS);
    await saveCensusDraft(draft(hex(1)));
    const raw = await new Promise<unknown[]>(res => { const r = indexedDB.open('sankofa-offline-vault', 1); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; }; });
    expect(JSON.stringify(raw)).not.toContain('Maman Awa');
    expect(JSON.stringify(raw)).not.toContain('0701020304');
    lockVault();
    expect(await censusDraftCount(U)).toBe(1);
    await expect(listCensusDrafts(U)).rejects.toMatchObject({ code: 'LOCKED' });
  }, 20000);

  it('renvoyer après une coupure garde le même identifiant : un seul recensement, puis effacé du téléphone', async () => {
    await enableVault(U, PASS);
    await saveCensusDraft(draft(hex(2)));
    const ids: string[] = [];
    const cut = await sendCensusDrafts(U, DESK, async body => { ids.push(body.clientRequestId); return { ok: false, status: 0, code: 'UNKNOWN_RESULT' }; });
    expect(cut.created).toEqual([]);
    expect((await listCensusDrafts(U))[0]!.state).toBe('UNKNOWN_RESULT');
    const ok = await sendCensusDrafts(U, DESK, async body => { ids.push(body.clientRequestId); return created('c1'); });
    expect(ok.created.map(c => c.reference)).toEqual(['REC-CI-26000001']);
    expect(ids).toEqual([hex(2), hex(2)]);
    expect(await censusDraftCount(U)).toBe(0);
  }, 20000);

  it('pas de réseau : le brouillon reste prêt ; doublon possible : attend l’agent puis s’enregistre sur confirmation', async () => {
    await enableVault(U, PASS);
    await saveCensusDraft(draft(hex(3)));
    const off = await sendCensusDrafts(U, DESK, async () => ({ ok: false, status: 0, code: 'OFFLINE', message: 'Pas de connexion' }));
    expect(off.stopped).toBeTruthy();
    expect((await listCensusDrafts(U))[0]!.state).toBe('QUEUED');
    await sendCensusDrafts(U, DESK, async () => ({ ok: true, result: { created: null, duplicates: [{ id: 'x', reference: 'REC-CI-26000009', name: 'Awa Koné', commune: 'Adjamé', status: 'RECENSE', reasons: ['PHONE'] }] } }));
    expect((await listCensusDrafts(U))[0]!.state).toBe('DUPLICATES');
    const auto = vi.fn(async () => created('c2'));
    await sendCensusDrafts(U, DESK, auto);
    expect(auto).not.toHaveBeenCalled(); // « Tout envoyer » ne passe pas outre un doublon possible
    const confirmed = vi.fn(async (body: { confirmNotDuplicate: boolean }) => { expect(body.confirmNotDuplicate).toBe(true); return created('c2'); });
    const r = await sendCensusDrafts(U, DESK, confirmed, { only: hex(3), confirmNotDuplicate: true });
    expect(r.created).toHaveLength(1);
    expect(await censusDraftCount(U)).toBe(0);
  }, 20000);

  it('un brouillon d’un autre guichet n’est jamais envoyé', async () => {
    await enableVault(U, PASS);
    await saveCensusDraft(draft(hex(4), { deskKey: 'SN|agence_pme|ADEPME' }));
    const send = vi.fn(async () => created('c3'));
    await sendCensusDrafts(U, DESK, send);
    expect(send).not.toHaveBeenCalled();
    expect(await censusDraftCount(U)).toBe(1);
  }, 20000);

  it(`limite à ${CENSUS_DRAFT_MAX} recensements gardés`, async () => {
    await enableVault(U, PASS);
    for (let i = 0; i < CENSUS_DRAFT_MAX; i++) await saveCensusDraft(draft(hex(100 + i)));
    await expect(saveCensusDraft(draft(hex(999)))).rejects.toMatchObject({ code: 'QUOTA' });
  }, 60000);
});

function fill() {
  fireEvent.change(screen.getByLabelText('Ou nom sous lequel il est connu'), { target: { value: 'Maman Awa' } });
  fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Abidjan' } });
  fireEvent.change(screen.getByLabelText('Commune'), { target: { value: 'Adjamé' } });
  fireEvent.click(screen.getByRole('button', { name: /Continuer/ }));
  fireEvent.change(screen.getByLabelText('Métier ou activité principale'), { target: { value: 'Vente de pagnes' } });
  fireEvent.change(screen.getByLabelText('Secteur'), { target: { value: 'COMMERCE' } });
  fireEvent.click(screen.getByRole('button', { name: /Continuer/ }));
  fireEvent.click(screen.getAllByRole('checkbox')[0]!);
}
const offline = { userId: U, deskKey: DESK, onDrafts: () => {} };

describe('écran de recensement', () => {
  it('en ligne : rien ne change, aucune proposition de garder sur le téléphone', async () => {
    request.mockRejectedValue(new ApiRequestError('Ce nom est invalide.', 400, 'INVALID_INPUT'));
    render(<DeskCensusForm country="CI" organization="GUDE-PME" agentName="Koffi" campaigns={[]} onDone={() => {}} onAgain={() => {}} onOpen={() => {}} offline={offline} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le recensement/ }));
    expect(await screen.findByText('Ce nom est invalide.')).toBeInTheDocument();
    expect(screen.queryByText('Pas de réseau ?')).toBeNull();
  });

  it('sans réseau : propose de garder le recensement chiffré, avec le même identifiant d’envoi', async () => {
    request.mockRejectedValue(new ApiRequestError('Pas de connexion : rien n’a été envoyé.', 0, 'OFFLINE'));
    render(<DeskCensusForm country="CI" organization="GUDE-PME" agentName="Koffi" campaigns={[]} onDone={() => {}} onAgain={() => {}} onOpen={() => {}} offline={offline} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le recensement/ }));
    expect(await screen.findByText('Pas de réseau ?')).toBeInTheDocument();
    const pass = await screen.findAllByLabelText(/Phrase secrète|La même phrase/, undefined, { timeout: 10000 });
    fireEvent.change(pass[0]!, { target: { value: PASS } });
    fireEvent.change(pass[1]!, { target: { value: PASS } });
    fireEvent.click(screen.getByRole('button', { name: /Activer le coffre/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Garder sur ce téléphone/ }, { timeout: 15000 }));
    expect(await screen.findByText('Gardé sur ce téléphone')).toBeInTheDocument();
    const [kept] = await listCensusDrafts(U);
    expect(kept!.id).toBe(JSON.parse(request.mock.calls[0]![1].body).clientRequestId);
    expect(kept!.a.usualName).toBe('Maman Awa');
  }, 30000);
});
