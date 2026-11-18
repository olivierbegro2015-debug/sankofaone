import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { REFERRAL_CLAIM_WINDOW_DAYS, referredPrice, referrerRole, rewardKindFor } from './referrals';

// Omnicanal lot 3 — choix d'Olivier du 18 nov. 2026.
describe('parrainage lot 3', () => {
  it('un client amené par un partenaire a 10 % de remise', () => { expect(referredPrice(20_000)).toBe(18_000); });
  it('un partenaire validé touche seulement sa commission (pas de mois offert)', () => {
    expect(rewardKindFor(referrerRole({ activeDeskAgent: false, application: { status: 'APPROVED', profession: 'notaire' } }))).toBe('COMMISSION_ONLY');
  });
  it('un agent de guichet ne peut pas parrainer', () => {
    expect(referrerRole({ activeDeskAgent: true, application: null })).toBe('DESK');
    expect(referrerRole({ activeDeskAgent: false, application: { status: 'APPROVED', profession: 'gude_pme' } })).toBe('DESK');
    expect(referrerRole({ activeDeskAgent: false, application: { status: 'PENDING', profession: 'cepici' } })).toBe('DESK');
  });
  it('un client ordinaire reçoit 1 mois offert', () => {
    expect(rewardKindFor(referrerRole({ activeDeskAgent: false, application: null }))).toBe('FREE_MONTH');
    expect(rewardKindFor(referrerRole({ activeDeskAgent: false, application: { status: 'PENDING', profession: 'notaire' } }))).toBe('FREE_MONTH');
  });
  it('le code se saisit dans les 7 jours', () => { expect(REFERRAL_CLAIM_WINDOW_DAYS).toBe(7); });
  it('la base applique les mêmes règles', () => {
    const sql = readFileSync('drizzle/migrations/0098_omni_lot3_referral_rules.sql', 'utf8');
    expect(sql).toMatch(/BEFORE INSERT ON public\.referrals/);
    expect(sql).toMatch(/reward_kind='COMMISSION_ONLY'/);
    // Le mois offert (paiement REFERRAL) n'est créé que dans la branche « client ordinaire ».
    const partnerBranch = sql.slice(sql.indexOf("a.status='APPROVED') THEN"), sql.indexOf('      ELSE\n'));
    expect(partnerBranch).not.toMatch(/'REFERRAL'/);
  });
});
