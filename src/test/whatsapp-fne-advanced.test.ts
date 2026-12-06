// No provider calls, fiscal keys or production data: existing engine responses are simulated.
import { describe, expect, it, vi } from 'vitest';
import { executeAdvanced } from '../one/whatsappAdvanced.server';
import { startNative, type WaDraft } from '../one/whatsappNative';
import { transactionTurn, readTransaction } from '../one/whatsappTransaction';
import { INITIAL_STATE } from '../one/whatsappBot';
import { taxPortalLinks } from '../one/taxPortals';
import type { Business } from '../one/types';

const business: Business = { id: '22222222-2222-4222-8222-222222222222', country: 'CI', legalForm: 'SARL', name: 'Entreprise fictive', city: 'Abidjan', activity: 'Commerce', status: 'ACTIVE', role: 'OWNER' };
const invoiceId = '33333333-3333-4333-8333-333333333333';
function staged(action = 'SEND'): WaDraft {
  const d = startNative('fne', 'CI', { userId: 'fixture', draftId: '11111111-1111-4111-8111-111111111111', businesses: [business] }, Date.now());
  if (!d) throw new Error('Missing draft');
  return { ...d, businessId: business.id, businessName: business.name, phase: 'ready', values: { fneAction: action, invoiceTitle: 'Facture fictive' } };
}
function setup(configured = true, submissions: Record<string, unknown>[] = []) {
  const owner = vi.fn();
  const ctx = { owner, findRecord: vi.fn(async () => ({ id: invoiceId, title: 'Facture fictive', revision: 7, data: {} })) };
  const handle = vi.fn(async (method: string, _path: string, _body: unknown) => method === 'GET' ? { configured, submissions } : { reference: 'REFERENCE-DGI-FICTIVE', warning: null });
  return { ctx, handle, owner };
}
describe('WhatsApp : FNE et portails fiscaux officiels', () => {
  it('e-Impôts ouvre les deux destinations officielles sans IA ni compte fiscal demandé', () => {
    const t = transactionTurn({ ...INITIAL_STATE, country: 'CI', answers: {} }, 'E-IMPOTS', null);
    expect(t.action).toBe('none'); expect(readTransaction(t.state).mode).toBe('transaction'); expect(t.state.country).toBe('CI');
    expect(t.replies.join('\n')).toContain('https://e-impots.gouv.ci'); expect(t.replies.join('\n')).toContain('https://www.services.fne.dgi.gouv.ci/fr'); expect(t.state.answers['_waDraft']).toBeUndefined();
  });
  it('ne présente pas e-Impôts CI comme le portail du Sénégal et ne change pas le pays', () => {
    const t = transactionTurn({ ...INITIAL_STATE, country: 'SN', answers: {} }, 'EIMPOTS', null);
    expect(t.state.country).toBe('SN'); expect(t.replies.join('')).not.toContain('https://e-impots.gouv.ci'); expect(taxPortalLinks('SN')[0]?.url).toBe('https://www.dgid.sn');
  });
  it('l’entrée du sous-menu utilise les mêmes liens officiels', () => {
    const t = transactionTurn({ ...INITIAL_STATE, country: 'CI', answers: {} }, 'wa:feature:tax-portals', null);
    expect(t.replies.join('')).toContain(taxPortalLinks('CI')[0]?.url); expect(t.action).toBe('none');
  });
  it('aucune transmission ne part sans le consentement distinct dans le compte', async () => {
    const { ctx, handle } = setup();
    await expect(executeAdvanced(ctx as never, staged(), business, { confirmed: true, invoiceId }, handle)).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' }); expect(handle).not.toHaveBeenCalled();
  });
  it('refuse la FNE ivoirienne pour une entreprise sénégalaise', async () => {
    const { ctx, handle } = setup();
    await expect(executeAdvanced(ctx as never, { ...staged(), country: 'SN' }, { ...business, country: 'SN' }, { sensitiveConfirmed: true, invoiceId }, handle)).rejects.toMatchObject({ code: 'UNSUPPORTED_COUNTRY' }); expect(handle).not.toHaveBeenCalled();
  });
  it('sans clé d’entreprise enregistrée, refuse l’envoi sans appeler le prestataire', async () => {
    const { ctx, handle } = setup(false);
    await expect(executeAdvanced(ctx as never, staged(), business, { sensitiveConfirmed: true, invoiceId }, handle)).rejects.toMatchObject({ code: 'FNE_NOT_CONFIGURED' }); expect(handle.mock.calls.map(c => c[0])).toEqual(['GET']);
  });
  it('transmet seulement par le moteur existant et affiche uniquement sa référence reçue', async () => {
    const { ctx, handle, owner } = setup();
    const result = await executeAdvanced(ctx as never, staged(), business, { sensitiveConfirmed: true, invoiceId, fneReference: 'FAUSSE-REFERENCE' }, handle);
    expect(owner).toHaveBeenCalledWith(business);
    expect(handle).toHaveBeenCalledWith('POST', `/v2/businesses/${business.id}/fne/invoices/${invoiceId}`, {});
    expect(result?.result).toEqual({ kind: 'fne-result', status: 'SIGNED', reference: 'REFERENCE-DGI-FICTIVE', warning: null });
  });
  it('un résultat signé déjà enregistré est relu sans deuxième transmission', async () => {
    const { ctx, handle } = setup(true, [{ record_id: invoiceId, status: 'SIGNED', fne_reference: 'REFERENCE-DGI-ENREGISTREE' }]);
    const result = await executeAdvanced(ctx as never, staged(), business, { sensitiveConfirmed: true, invoiceId }, handle);
    expect(handle.mock.calls.map(c => c[0])).toEqual(['GET']); expect(result?.result).toMatchObject({ status: 'SIGNED', reference: 'REFERENCE-DGI-ENREGISTREE' });
  });
  it('le suivi d’un refus ne devient jamais une certification', async () => {
    const { ctx, handle } = setup(true, [{ record_id: invoiceId, status: 'REJECTED', error_message: 'Refus fictif' }]);
    const result = await executeAdvanced(ctx as never, staged('STATUS'), business, { invoiceId }, handle);
    expect(handle.mock.calls.map(c => c[0])).toEqual(['GET']); expect(result?.result).toMatchObject({ status: 'REJECTED', reference: null, errorMessage: 'Refus fictif' });
  });
  it('compléter la facture refuse une révision ancienne', async () => {
    const { ctx, handle } = setup();
    await expect(executeAdvanced(ctx as never, staged('COMPLETE'), business, { invoiceId, expectedRevision: 6 }, handle)).rejects.toMatchObject({ code: 'REVISION_CONFLICT' }); expect(handle).not.toHaveBeenCalled();
  });
});