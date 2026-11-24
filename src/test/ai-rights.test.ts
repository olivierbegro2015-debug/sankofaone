import { describe, expect, it } from 'vitest';
import { AI_QUOTAS, AI_RIGHTS_MODE, quotaRefused, dossierActive, periodKey, pickWallet, type RightsContext } from '@/one/aiEntitlements';

const now = Date.parse('2026-11-20T12:00:00Z');
const base: RightsContext = { userId: 'u1', businessId: 'b1', formed: false, dossier: null, plan: null };

describe('Droits IA (cahier IA, lot 1)', () => {
  it('quotas appliqués (décision d’Olivier, 24 nov.)', () => expect(AI_RIGHTS_MODE).toBe('ENFORCE'));
  it('refuse une nouvelle demande au-delà du quota', () => expect(quotaRefused({ duplicate: false, would_block: true })).toBe(true));
  it('ne refuse pas une demande répétée ni une demande dans le quota', () => { expect(quotaRefused({ duplicate: true, would_block: true })).toBe(false); expect(quotaRefused({ duplicate: false, would_block: false })).toBe(false); });
  it('quotas validés : découverte 3, dossier 25/5, TPE 40/2/0, PME 120/10/5', () => {
    expect(AI_QUOTAS.DISCOVERY.text).toBe(3);
    expect([AI_QUOTAS.DOSSIER.text, AI_QUOTAS.DOSSIER.pieces, AI_QUOTAS.DOSSIER.voice, AI_QUOTAS.DOSSIER.translate]).toEqual([25, 5, 5, 5]);
    expect([AI_QUOTAS.TPE.text, AI_QUOTAS.TPE.pieces, AI_QUOTAS.TPE.contract, AI_QUOTAS.TPE.voice, AI_QUOTAS.TPE.translate]).toEqual([40, 2, 0, 10, 5]);
    expect([AI_QUOTAS.PME.text, AI_QUOTAS.PME.pieces, AI_QUOTAS.PME.contract, AI_QUOTAS.PME.voice, AI_QUOTAS.PME.translate]).toEqual([120, 10, 5, 30, 20]);
  });
  it('sans paiement : découverte par compte (3 questions, non renouvelable : clé sans date)', () => {
    expect(pickWallet('assistant', base, now)).toEqual({ kind: 'DISCOVERY', key: 'discovery:u1', quota: 3 });
  });
  it('formalisation payée : portefeuille du dossier (25 questions, 5 pièces)', () => {
    const c = { ...base, dossier: { paidAt: '2026-11-01T00:00:00Z', proofAt: null } };
    expect(pickWallet('assistant', c, now)).toEqual({ kind: 'DOSSIER', key: 'dossier:b1', quota: 25 });
    expect(pickWallet('identity_ocr', c, now)?.quota).toBe(5);
  });
  it('dossier : valable jusqu’à la preuve officielle + 30 jours', () => {
    expect(dossierActive({ paidAt: 'x', proofAt: '2026-10-25T00:00:00Z' }, now)).toBe(true);
    expect(dossierActive({ paidAt: 'x', proofAt: '2026-10-15T00:00:00Z' }, now)).toBe(false);
  });
  it('entreprise créée avec TPE : les questions consomment l’entreprise, la lecture de pièces le dossier encore ouvert', () => {
    const c: RightsContext = { ...base, formed: true, dossier: { paidAt: 'x', proofAt: '2026-11-10T00:00:00Z' }, plan: { plan: 'TPE', state: 'ACTIVE', startedAt: '2026-11-05T00:00:00Z', expiresAt: '2026-12-05T00:00:00Z' } };
    expect(pickWallet('assistant', c, now)).toEqual({ kind: 'TPE', key: 'plan:b1:2026-11-05', quota: 40 });
    expect(pickWallet('identity_ocr', c, now)?.kind).toBe('DOSSIER');
    expect(pickWallet('contract_review', { ...c, dossier: null }, now)?.quota).toBe(0); // pas de revue de contrat IA en TPE
  });
  it('remise à zéro à la date de période payée, pas au 1er du mois ; en grâce, pas de nouveau lot', () => {
    expect(periodKey('2026-10-10T00:00:00Z', '2026-12-09T00:00:00Z', Date.parse('2026-11-20T00:00:00Z'))).toBe('2026-11-09');
    expect(periodKey('2026-10-10T00:00:00Z', '2026-11-09T00:00:00Z', Date.parse('2026-11-11T00:00:00Z'))).toBe('2026-10-10');
  });
  it('plusieurs entreprises sans entreprise désignée : non attribué, jamais compté contre quelqu’un', () => {
    expect(pickWallet('assistant', { ...base, businessId: 'MANY' }, now)?.kind).toBe('UNRESOLVED');
  });
  it('fonctions de l’équipe et traductions de la plateforme hors droits client', () => {
    expect(pickWallet('doc_precheck', base, now)).toBeNull();
    expect(pickWallet('translate', base, now)).toBeNull();
  });
});
