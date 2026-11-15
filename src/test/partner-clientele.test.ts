import { describe, expect, it } from 'vitest';
import { canBringClients, clientStage, commissionAmount, partnerInviteLink, percentToBp } from '@/one/partnerClientele';

const now = Date.parse('2026-11-15T12:00:00Z');
const paid = (product: string, daysAgo = 1) => ({ product, status: 'PAID', created_at: new Date(now - daysAgo * 864e5).toISOString() });

describe('apport de clients par les partenaires', () => {
  it('tous les partenaires apportent des clients, sauf les administrations et les guichets', () => {
    expect(canBringClients('agence_voyage')).toBe(true);
    expect(canBringClients('banque')).toBe(true);
    expect(canBringClients('administration')).toBe(false);
    expect(canBringClients('gude_pme')).toBe(false);
    expect(canBringClients('agence_pme')).toBe(false);
  });
  it('commission : pourcentage de chaque paiement, arrondi en dessous', () => {
    expect(commissionAmount(20_000, 1000)).toBe(2000);
    expect(commissionAmount(4_500, 1000)).toBe(450);
    expect(commissionAmount(5_000, 333)).toBe(166);
    expect(commissionAmount(15_000, 0)).toBe(0);
  });
  it('le taux saisi en % est borné à 50 %', () => {
    expect(percentToBp('10')).toBe(1000);
    expect(percentToBp('2,5')).toBe(250);
    expect(percentToBp('60')).toBeNull();
    expect(percentToBp('-1')).toBeNull();
  });
  it('étapes du client, de la création à la croissance', () => {
    expect(clientStage([], now)).toBe('SIGNED_UP');
    expect(clientStage([{ formalizationStatus: 'DRAFT', payments: [] }], now)).toBe('CREATING');
    expect(clientStage([{ formalizationStatus: 'OFFICIAL_PROOF_RECORDED', payments: [] }], now)).toBe('CREATED');
    expect(clientStage([{ formalizationStatus: 'OFFICIAL_PROOF_RECORDED', payments: [paid('TPE')] }], now)).toBe('MANAGING');
    expect(clientStage([{ formalizationStatus: 'OFFICIAL_PROOF_RECORDED', payments: [paid('PME')] }], now)).toBe('GROWING');
    expect(clientStage([{ formalizationStatus: 'OFFICIAL_PROOF_RECORDED', payments: [paid('PME', 40)] }], now)).toBe('CREATED');
  });
  it('le lien personnel ouvre l’inscription sur la page du pays du partenaire', () => {
    expect(partnerInviteLink('https://www.sankofaone.com', 'SN', 'AB12CD34')).toBe('https://www.sankofaone.com/pays/sn?parrain=AB12CD34&mode=signup#acces');
  });
});
