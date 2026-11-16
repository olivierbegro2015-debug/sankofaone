// Lot C1 : augmentation de capital (20 000 FCFA + frais du tribunal) et actes automatiques conformes à l'AUSCGIE révisé.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODIFICATION_FEE, answersFor, appliedNotice, capitalAnswers, capitalDocuments, capitalEvents, capitalFigures, diagnose, fcfa, managerAnswers, nextStep, partRanges, quote, seatAnswers, type CapitalAnswers } from '@/one/corporateChange';
import { ACTS_BASIS, actsFor, decisionRule } from '@/one/corporateActs';

const today = '2026-11-16';
const ci = { country: 'CI', legalForm: 'SARL' };
const company = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const single = { ...company, legalForm: 'SARLU' };
const cash = { mode: 'CASH', rccm: 'CI-ABJ-2024-B-12345', currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-11-20',
  subscribers: [{ name: 'Awa Traoré', parts: '30', isAssociate: true }, { name: 'Koffi Yao', parts: '20', isAssociate: false }], paidPercent: '50', depositary: 'Banque Atlantique' };
const value = (r: ReturnType<typeof capitalAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.title, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Augmentation de capital : prix et ouverture', () => {
  it('ouverte aux SARL et SARLU de Côte d’Ivoire seulement', () => {
    expect(diagnose('CAPITAL', ci, {}).ok).toBe(true);
    expect(diagnose('CAPITAL', { country: 'CI', legalForm: 'SARLU' }, {}).ok).toBe(true);
    expect(diagnose('CAPITAL', { country: 'SN', legalForm: 'SARL' }, {}).ok).toBe(false);
    expect(diagnose('CAPITAL', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
  });
  it('même devis : 20 000 FCFA d’honoraires, TVA 0, frais du tribunal à part', () => {
    expect(MODIFICATION_FEE).toBe(20000);
    const q = quote({ sankofaFee: MODIFICATION_FEE, registryFee: null });
    expect(q.sankofaTotal).toBe(20000);
    expect(q.registryPending).toBe(true);
  });
});

describe('Questions de l’augmentation de capital', () => {
  it('apport en argent : parts nouvelles et numéros à la suite', () => {
    const v = value(capitalAnswers(cash, today));
    expect(capitalFigures(v)).toMatchObject({ nominal: 10000, newParts: 50, newCapital: 1500000, totalParts: 150 });
    expect(partRanges(v)).toEqual([{ name: 'Awa Traoré', from: 101, to: 130 }, { name: 'Koffi Yao', from: 131, to: 150 }]);
  });
  it('une part doit valoir au moins 5 000 FCFA (art. 311)', () => {
    expect(capitalAnswers({ ...cash, currentCapital: '400000', currentParts: '100' }, today)).toMatchObject({ step: 1 });
  });
  it('le montant doit être un multiple de la valeur d’une part', () => {
    const r = capitalAnswers({ ...cash, amount: '505000' }, today);
    expect(r).toMatchObject({ step: 2 }); expect('error' in r && r.error).toMatch(/10 000 FCFA/);
  });
  it('les parts prises doivent faire exactement les parts nouvelles', () => {
    expect(capitalAnswers({ ...cash, subscribers: [{ name: 'Awa Traoré', parts: '49', isAssociate: true }] }, today)).toMatchObject({ step: 3 });
  });
  it('au moins 50 % versé tout de suite (art. 361-1)', () => {
    expect(capitalAnswers({ ...cash, paidPercent: '49' }, today)).toMatchObject({ step: 3 });
    expect('value' in capitalAnswers({ ...cash, paidPercent: '50' }, today)).toBe(true);
  });
  it('apport en nature : commissaire obligatoire au-delà de 5 000 000 FCFA (art. 363)', () => {
    const kind = { ...cash, mode: 'IN_KIND', amount: '6000000', subscribers: [{ name: 'Awa Traoré', parts: '600', isAssociate: true, contribution: 'Un véhicule utilitaire' }] };
    expect(capitalAnswers(kind, today)).toMatchObject({ step: 3 });
    expect(value(capitalAnswers({ ...kind, commissaire: 'Cabinet Kouamé' }, today)).commissaire).toBe('Cabinet Kouamé');
    expect(value(capitalAnswers({ ...kind, amount: '5000000', subscribers: [{ ...kind.subscribers[0], parts: '500' }] }, today)).commissaire).toBeNull();
  });
  it('réserves : même nombre de parts, nouvelle valeur ronde', () => {
    const v = value(capitalAnswers({ mode: 'RESERVES', rccm: cash.rccm, currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-11-20', reserveSource: 'RESERVES' }, today));
    expect(capitalFigures(v)).toMatchObject({ newNominal: 15000, totalParts: 100, newParts: 0 });
    expect(capitalAnswers({ mode: 'RESERVES', rccm: cash.rccm, currentCapital: '1000000', currentParts: '100', amount: '500050', effectiveDate: '2026-11-20', reserveSource: 'RESERVES' }, today)).toMatchObject({ step: 2 });
  });
  it('pièces selon les réponses', () => {
    const v = value(capitalAnswers(cash, today));
    const docs = capitalDocuments(v);
    expect(docs).toContain('Certificat du dépôt des fonds (banque, microfinance ou notaire)');
    expect(docs).toContain('Pièce d’identité de chaque nouvel associé');
  });
  it('historique et message', () => {
    const v = value(capitalAnswers(cash, today));
    expect(capitalEvents(v)).toEqual([{ field: 'capital', before: '1 000 000 FCFA', after: '1 500 000 FCFA', effectiveDate: '2026-11-20' }]);
    expect(appliedNotice('CAPITAL', v)).toBe('Nouveau capital : 1 500 000 FCFA.');
    expect(fcfa(20000)).toBe('20 000 FCFA');
  });
});

describe('Actes automatiques (AUSCGIE révisé)', () => {
  const v = value(capitalAnswers(cash, today));
  it('capital en argent, SARL : trois quarts du capital (art. 358), dépôt des fonds (art. 361), libération (art. 361-1)', () => {
    expect(decisionRule('CAPITAL', v, company).majorities).toEqual(['statutes']);
    const acts = actsFor('CAPITAL', v, company);
    expect(acts.map(a => a.key)).toEqual(['decision', 'statutes', 'subscriptions', 'payments']);
    const t = text(acts);
    expect(t).toMatch(/trois quarts du capital social \(AUSCGIE art\. 358\)/);
    expect(t).toMatch(/Banque Atlantique \(AUSCGIE art\. 361\)/);
    expect(t).toMatch(/deux \(2\) ans/);
    expect(t).toMatch(/1 500 000 FCFA/);
    expect(t).toMatch(/n° 131 à 150/);
    expect(t).toMatch(/de droit ivoirien/);
  });
  it('capital par réserves : moitié des parts (art. 360)', () => {
    const r = value(capitalAnswers({ mode: 'RESERVES', rccm: cash.rccm, currentCapital: '1000000', currentParts: '100', amount: '500000', effectiveDate: '2026-11-20', reserveSource: 'BENEFICES' }, today));
    expect(decisionRule('CAPITAL', r, company).majorities).toEqual(['reserves']);
    expect(text(actsFor('CAPITAL', r, company))).toMatch(/au moins la moitié des parts sociales \(AUSCGIE art\. 360\)/);
  });
  it('SARLU : l’associé unique décide seul, sans case de vote', () => {
    const t = text(actsFor('CAPITAL', v, single));
    expect(t).toMatch(/associé unique/);
    expect(t).toMatch(/art\. 357 al\. 2 et 558 à 560/);
    expect(t).not.toMatch(/______ parts sociales sur/);
    expect(t).toMatch(/plusieurs associés/);
  });
  it('apport en nature en SARL : l’apporteur ne vote pas (art. 364)', () => {
    const k = value(capitalAnswers({ ...cash, mode: 'IN_KIND', amount: '500000', subscribers: [{ name: 'Awa Traoré', parts: '50', isAssociate: true, contribution: 'Un ordinateur portable' }] }, today));
    const acts = actsFor('CAPITAL', k, company);
    expect(acts.map(a => a.key)).toContain('contributions');
    expect(text(acts)).toMatch(/art\. 364/);
  });
  it('gérant : plus de la moitié du capital (art. 323), révocation (art. 326), statuts (art. 358)', () => {
    const m = managerAnswers({ rccm: cash.rccm, mode: 'REPLACE', outgoingName: 'Koffi Yao', departure: 'REVOCATION', firstName: 'Awa', lastName: 'Traoré', birthDate: '1990-01-01', birthPlace: 'Bouaké', nationality: 'CI', address: 'Abidjan, Cocody', idType: 'CNI', idNumber: 'CI0012345', isAssociate: false, inStatutes: 'YES', effectiveDate: '2026-11-20' }, today);
    if ('error' in m) throw new Error(m.error);
    expect(decisionRule('GERANT', m.value, company).majorities).toEqual(['manager', 'revocation', 'statutes']);
    const t = text(actsFor('GERANT', m.value, company));
    expect(t).toMatch(/AUSCGIE art\. 323\)/); expect(t).toMatch(/art\. 326/); expect(t).toMatch(/quatre \(4\) ans/);
    expect(t).toMatch(/Acceptation des fonctions/);
  });
  it('siège dans la même ville : simple décision du gérant (art. 27 al. 2) ; autre ville : trois quarts', () => {
    const base = { sameCountry: true, rccm: cash.rccm, currentAddress: 'Cocody, rue 12', newAddress: 'Plateau, avenue 4', effectiveDate: '2026-11-20', premises: 'LEASE' };
    const same = seatAnswers({ ...base, newCity: 'Abidjan' }, today), other = seatAnswers({ ...base, newCity: 'Bouaké' }, today);
    if ('error' in same || 'error' in other) throw new Error('answers');
    expect(decisionRule('SIEGE', same.value, company).organ).toBe('GERANT');
    expect(decisionRule('SIEGE', other.value, company).majorities).toEqual(['statutes']);
  });
  it('jamais d’acte hors OHADA ou hors SARL / SARLU', () => {
    expect(actsFor('CAPITAL', v, { ...company, country: 'GH' })).toEqual([]);
    expect(actsFor('CAPITAL', v, { ...company, legalForm: 'SA' })).toEqual([]);
  });
  it('les actes nomment le droit du pays du siège, sans droit ivoirien ailleurs', () => {
    const t = text(actsFor('CAPITAL', v, { ...company, country: 'SN', city: 'Dakar' }));
    expect(t).toMatch(/de droit sénégalais/); expect(t).not.toMatch(/ivoirien|Côte d’Ivoire/);
  });
  it('les actes sont des projets versionnés', () => { expect(ACTS_BASIS).toMatch(/OHADA/); });
});

describe('Actes : seulement après paiement confirmé', () => {
  it('message tant que les honoraires ne sont pas payés', () => {
    expect(nextStep({ status: 'QUOTED', paid: false, registryFee: 1, decisionDocumentId: null, type: 'CAPITAL' })).toMatch(/Paie les honoraires/);
    expect(nextStep({ status: 'ACTS_DRAFTED', paid: true, registryFee: 1, decisionDocumentId: null, type: 'CAPITAL', actsReady: true })).toMatch(/actes sont prêts/);
  });
  it('la base refuse des actes sans paiement confirmé et les fige ensuite', () => {
    const sql = readFileSync('drizzle/migrations/0088_lot_c1_corporate_change_acts.sql', 'utf8');
    expect(sql).toMatch(/acts need a confirmed payment/);
    expect(sql).toMatch(/acts are fixed/);
    expect(sql).toMatch(/decision must be the signed copy/);
  });
  it('answersFor connaît le capital', () => { expect('value' in answersFor('CAPITAL', cash, today)).toBe(true); });
});

export type _Check = CapitalAnswers;
