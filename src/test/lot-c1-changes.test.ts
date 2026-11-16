// Lot C1 : modifications d'entreprise (transfert de siège CI SARL) — règles fixées par Olivier et garde-fous.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PAYABLE } from '@/one/payments';
import { MODIFICATION_FEE, TRANSITIONS, canMove, diagnose, nextStep, quote, seatAnswers, seatEvents } from '@/one/corporateChange';
import { SWITCHES } from '@/one/switches';

const ci = { country: 'CI', legalForm: 'SARL' };
const good = { sameCountry: true, rccm: 'CI-ABJ-2024-B-12345', currentAddress: 'Cocody Riviera 2, lot 12', newAddress: 'Plateau, avenue Chardy, immeuble Alpha', newCity: 'Abidjan', effectiveDate: '2026-12-01', premises: 'LEASE' };
const sql = readFileSync('drizzle/migrations/0087_lot_c1_corporate_changes.sql', 'utf8');

describe('Prix des modifications (choix d’Olivier : 20 000 FCFA + frais du tribunal)', () => {
  it('honoraires Sankofa = 20 000 FCFA par modification', () => { expect(MODIFICATION_FEE).toBe(20_000); expect(PAYABLE.MODIFICATION.amount).toBe(20_000); });
  it('la base facture le même montant', () => { expect(sql).toContain("WHEN 'MODIFICATION' THEN 20000"); });
  it('frais du tribunal à part, jamais estimés avant l’ordre de recette', () => {
    const q = quote({ sankofaFee: 20_000, registryFee: null });
    expect(q.sankofaTotal).toBe(20_000);
    expect(q.registryPending).toBe(true);
    expect(q.lines.find(l => l.payTo === 'TRIBUNAL')?.amount).toBeNull();
  });
  it('frais du tribunal jamais additionnés au paiement Sankofa', () => {
    const q = quote({ sankofaFee: 20_000, registryFee: 32_500 });
    expect(q.sankofaTotal).toBe(20_000);
    expect(q.lines.find(l => l.payTo === 'TRIBUNAL')?.amount).toBe(32_500);
  });
  it('TVA 0 % sur les honoraires', () => { expect(quote({ sankofaFee: 20_000, registryFee: 0 }).lines[1]!.amount).toBe(0); });
});

describe('Diagnostic du transfert de siège', () => {
  it('SARL et SARLU de Côte d’Ivoire, siège qui reste dans le pays : ouvert', () => {
    expect(diagnose('SIEGE', ci, { sameCountry: true }).ok).toBe(true);
    expect(diagnose('SIEGE', { country: 'CI', legalForm: 'SARLU' }, { sameCountry: true }).ok).toBe(true);
  });
  it('autre pays : refusé (pas de droit ivoirien transposé)', () => { expect(diagnose('SIEGE', { country: 'SN', legalForm: 'SARL' }, { sameCountry: true }).ok).toBe(false); });
  it('SA : refusé pour l’instant', () => { expect(diagnose('SIEGE', { country: 'CI', legalForm: 'SA' }, { sameCountry: true }).ok).toBe(false); });
  it('siège qui part à l’étranger : expert', () => { expect(diagnose('SIEGE', ci, { sameCountry: false }).ok).toBe(false); });
  it('les autres modifications ne sont pas encore ouvertes', () => { expect(diagnose('GERANT', ci, { sameCountry: true }).ok).toBe(false); });
});

describe('Questions utiles', () => {
  it('réponses complètes acceptées', () => { expect('value' in seatAnswers(good, '2026-11-16')).toBe(true); });
  it('même adresse refusée', () => { expect('error' in seatAnswers({ ...good, newAddress: good.currentAddress }, '2026-11-16')).toBe(true); });
  it('date impossible refusée', () => { expect('error' in seatAnswers({ ...good, effectiveDate: '2026-02-30' }, '2026-11-16')).toBe(true); });
  it('date à plus d’un an refusée', () => { expect('error' in seatAnswers({ ...good, effectiveDate: '2028-01-01' }, '2026-11-16')).toBe(true); });
  it('RCCM obligatoire', () => { expect('error' in seatAnswers({ ...good, rccm: '' }, '2026-11-16')).toBe(true); });
  it('l’historique garde l’ancienne et la nouvelle adresse', () => {
    const v = (seatAnswers(good, '2026-11-16') as { value: never }).value;
    expect(seatEvents(v, null)).toEqual([{ field: 'seat', before: good.currentAddress, after: `${good.newAddress}, Abidjan`, effectiveDate: '2026-12-01' }]);
  });
});

describe('Circuit', () => {
  it('pas de dépôt sans décision signée', () => { expect(canMove('QUOTED', 'FILED')).toBe(false); });
  it('fiche mise à jour seulement après le dépôt', () => { expect(canMove('SIGNED', 'APPLIED')).toBe(false); expect(canMove('FILED', 'APPLIED')).toBe(true); });
  it('aucun retour en arrière ni réouverture', () => { expect(TRANSITIONS.APPLIED).toEqual([]); expect(TRANSITIONS.CANCELLED).toEqual([]); expect(canMove('FILED', 'SUBMITTED')).toBe(false); });
  it('le dirigeant paie avant le dépôt', () => { expect(nextStep({ status: 'SIGNED', paid: false, registryFee: 1, decisionDocumentId: 'x' })).toMatch(/Paie/); });
  it('la base reprend la même table d’étapes', () => {
    for (const [from, tos] of Object.entries(TRANSITIONS)) if (tos.length) expect(sql).toContain(`WHEN '${from}' THEN NEW.status IN (${tos.map(t => `'${t}'`).join(',')})`);
  });
  it('la base refuse fiche sans paiement confirmé, preuve hors coffre et auto-vérification', () => {
    expect(sql).toContain("RAISE EXCEPTION 'fee not paid'");
    expect(sql).toContain("RAISE EXCEPTION 'proof not in business'");
    expect(sql).toContain("RAISE EXCEPTION 'requester cannot verify own proof'");
    expect(sql).toContain("corporate events are append-only");
  });
  it('interrupteur coupé par défaut', () => { expect(SWITCHES.corporate_changes.default).toBe(false); });
});
