import { describe, expect, it } from 'vitest';
import { PARTNER_DEMO_PROFESSIONS, demoCountry, partnerDemoRoute } from '@/one/partnerDemo';
import { professionTabs as partnerDemoTabs } from '@/one/partnerAccess';

describe('visite en mode test des espaces partenaires', () => {
  it('refuse toute écriture, sans rien envoyer', async () => {
    const route = partnerDemoRoute('agence_voyage', 'CI');
    for (const [m, p] of [['POST', '/v2/partner/travel/demo-travel-1/quote'], ['POST', '/v2/partner/services'], ['PATCH', '/v2/partner/services/demo-svc-1'], ['POST', '/v2/businesses']] as const)
      await expect(route(m, p)).rejects.toMatchObject({ code: 'DEMO' });
  });
  it('montre à une agence de voyages ses demandes de billets d’exemple', async () => {
    const travel = await partnerDemoRoute('agence_voyage', 'SN')('GET', '/v2/partner/travel') as { open: unknown[]; mine: { quote: { currency: string } | null }[] };
    expect(travel.open).toHaveLength(2);
    expect(travel.mine[0]?.quote?.currency).toBe('XOF');
    const clientele = await partnerDemoRoute('banque', 'SN')('GET', '/v2/partner/clientele') as { clients: unknown[] };
    expect(clientele.clients).toHaveLength(4);
    await expect(partnerDemoRoute('banque', 'SN')('POST', '/v2/partner/handover')).rejects.toMatchObject({ code: 'DEMO' });
    const me = await partnerDemoRoute('agence_voyage', 'SN')('GET', '/v2/partner/me') as { status: string; profession: string; country: string };
    expect(me).toMatchObject({ status: 'APPROVED', profession: 'agence_voyage', country: 'SN' });
  });
  it('réserve chaque onglet à son métier', () => {
    expect(partnerDemoTabs('agence_voyage')).toEqual(['apports', 'clients', 'voyages']);
    expect(partnerDemoTabs('expert_comptable')).toEqual(['apports', 'clients', 'rdv']);
    expect(partnerDemoTabs('administration')).toEqual(['guichet']);
    expect(partnerDemoTabs('banque')).toEqual(['apports', 'clients']);
  });
  it('garde la FENACCI, l’UCCI en Côte d’Ivoire et laisse les agences à leur propre visite', () => {
    expect(demoCountry('fenacci', 'SN')).toBe('CI');
    expect(demoCountry('ucci', 'BJ')).toBe('CI');
    expect(demoCountry('banque', 'sn')).toBe('SN');
    expect(PARTNER_DEMO_PROFESSIONS).not.toContain('gude_pme');
    expect(PARTNER_DEMO_PROFESSIONS).toContain('agence_voyage');
  });
  it('ne laisse passer au serveur que les lectures hors espace partenaire', async () => {
    const route = partnerDemoRoute('avocat', 'CI');
    expect(route('GET', '/v2/me')).toBeUndefined();
    await expect(route('GET', '/v2/partner/contract/file/x')).rejects.toMatchObject({ code: 'DEMO' });
    await expect(route('GET', '/v2/state/me')).rejects.toMatchObject({ code: 'DEMO' });
    const state = await partnerDemoRoute('administration', 'CI')('GET', '/v2/state/me') as { desk: { organization: string } };
    expect(state.desk.organization).toBe('Administration d’exemple');
  });
});
