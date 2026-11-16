// Lot C1 : fin de la fermeture (clôture de la liquidation et radiation, SARL / SARLU CI), AUSCGIE art. 201, 205, 216 à 220, 237 à 240, 268.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { OPEN_TYPES, appliedNotice, closingAnswers, dissolutionFacts, documentsFor, eventsFor, lifeStage, nextStep, stageAllows, type ChangeRow } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateVariants, templatesFor } from '@/one/actTemplates';
import { checklistFor } from '@/one/actChecklist';

const today = '2026-11-16';
const sarl = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const liqFacts = { date: '2026-06-01', transfer: false, liquidatorName: 'Awa Traoré', ownerName: null, rccm: 'CI-ABJ-2024-B-12345' };
const tupFacts = { date: '2026-06-01', transfer: true, liquidatorName: null, ownerName: 'HOLDING EXEMPLE SA', rccm: 'CI-ABJ-2024-B-12345' };
const base = { dissolution: liqFacts, rccm: 'CI-ABJ-2024-B-12345', outcome: 'BALANCE', balance: '2500000', accountsDate: '2026-11-10', closingDate: '2026-11-14' };
const value = (r: ReturnType<typeof closingAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');
const applied = (type: string, answers: unknown = {}): ChangeRow => ({ type, status: 'APPLIED', answers, appliedAt: '2026-07-01' });

describe('Étapes de vie de l’entreprise', () => {
  it('la fin de la fermeture vient seulement après une fermeture inscrite', () => {
    expect(OPEN_TYPES).toContain('CLOTURE');
    expect(stageAllows(lifeStage([]), 'CLOTURE').ok).toBe(false);
    expect(stageAllows(lifeStage([]), 'NOM').ok).toBe(true);
  });
  it('en fermeture : plus d’autre modification ; fermée : plus rien', () => {
    const dissolved = lifeStage([applied('DISSOLUTION')]);
    expect(dissolved).toBe('DISSOLVED');
    expect(stageAllows(dissolved, 'NOM').ok).toBe(false);
    expect(stageAllows(dissolved, 'CLOTURE').ok).toBe(true);
    const closed = lifeStage([applied('DISSOLUTION'), applied('CLOTURE')]);
    expect(closed).toBe('CLOSED');
    expect(stageAllows(closed, 'CLOTURE').ok).toBe(false);
  });
  it('une fermeture seulement demandée (pas inscrite) ne compte pas', () => {
    expect(lifeStage([{ type: 'DISSOLUTION', status: 'FILED', answers: {} }])).toBe('ACTIVE');
  });
  it('les faits de la fermeture viennent de la demande inscrite', () => {
    const f = dissolutionFacts([applied('DISSOLUTION', { rccm: 'X-1', effectiveDate: '2026-06-01', soleOwner: null, ownerName: null, liquidator: { name: 'Awa Traoré' } })]);
    expect(f).toEqual({ date: '2026-06-01', transfer: false, liquidatorName: 'Awa Traoré', ownerName: null, rccm: 'X-1' });
    expect(readFileSync('src/one/corporateChange.server.ts', 'utf8')).toMatch(/type === 'CLOTURE' \? \{ \.\.\.raw, dissolution: life\.dissolution \}/);
  });
});

describe('Fin de la fermeture', () => {
  it('sans fermeture inscrite : refusé', () => { expect(closingAnswers({ ...base, dissolution: null }, today)).toMatchObject({ step: 0 }); });
  it('dettes impayées : jamais de clôture, renvoi vers un expert', () => {
    expect(closingAnswers({ ...base, outcome: 'DEBTS' }, today)).toMatchObject({ step: 2, error: expect.stringMatching(/expert/) });
  });
  it('plus de 3 ans après la fermeture : tribunal (art. 216)', () => {
    expect(closingAnswers({ ...base, dissolution: { ...liqFacts, date: '2023-11-01' }, accountsDate: '2026-11-10', closingDate: '2026-11-14' }, today)).toMatchObject({ step: 3, error: expect.stringMatching(/3 ans/) });
  });
  it('comptes de fin après la fermeture et pas dans le futur', () => {
    expect(closingAnswers({ ...base, accountsDate: '2026-05-01' }, today)).toMatchObject({ step: 3 });
    expect(closingAnswers({ ...base, accountsDate: '2026-12-01', closingDate: '2026-12-02' }, today)).toMatchObject({ step: 3 });
  });
  it('transmission du patrimoine : au plus tôt 30 jours après la fermeture', () => {
    expect(closingAnswers({ dissolution: tupFacts, rccm: base.rccm, oppositions: 'NONE', closingDate: '2026-06-20' }, today)).toMatchObject({ step: 2 });
    expect(closingAnswers({ dissolution: tupFacts, rccm: base.rccm, oppositions: 'NONE', closingDate: '2026-07-15' }, today)).toHaveProperty('value');
  });
  it('liquidation : comptes, quitus, partage, clôture, avis (art. 268) et radiation dans le mois (art. 220)', () => {
    const v = value(closingAnswers(base, today));
    expect(decisionRule('CLOTURE', v, sarl)).toMatchObject({ organ: 'ASSOCIES', majorities: ['closing'] });
    const acts = actsFor('CLOTURE', v, sarl);
    expect(acts.map(a => a.key)).toEqual(['decision', 'accounts', 'sharing', 'notice', 'radiation']);
    const t = text(acts);
    expect(t).toMatch(/quitus de sa gestion/);
    expect(t).toMatch(/AUSCGIE art\. 237/);
    expect(t).toMatch(/au moins cinquante et un pour cent \(51 %\) du capital social, sauf majorité plus forte prévue par les statuts \(AUSCGIE art\. 235\)/);
    expect(t).toMatch(/un \(1\) mois à compter de la publication de la clôture \(AUSCGIE art\. 220\)/);
    expect(t).not.toMatch(/a été radiée|radiation a été prononcée/);
  });
  it('rien à partager : pas de tableau de partage', () => {
    expect(actsFor('CLOTURE', value(closingAnswers({ ...base, outcome: 'NONE' }, today)), sarl).map(a => a.key)).toEqual(['decision', 'accounts', 'notice', 'radiation']);
  });
  it('associé unique société : seulement la demande de radiation', () => {
    const v = value(closingAnswers({ dissolution: tupFacts, rccm: base.rccm, oppositions: 'RESOLVED', closingDate: '2026-07-15' }, today));
    const acts = actsFor('CLOTURE', v, { ...sarl, legalForm: 'SARLU' });
    expect(acts.map(a => a.key)).toEqual(['radiation']);
    expect(text(acts)).toMatch(/AUSCGIE art\. 201/);
    expect(documentsFor('CLOTURE', v, 'SARLU').join(' ')).toMatch(/oppositions/);
  });
  it('historique, message et prochaine étape', () => {
    const v = value(closingAnswers(base, today));
    expect(eventsFor('CLOTURE', v, null)[0]).toMatchObject({ field: 'status', before: 'En liquidation · liquidateur : Awa Traoré', after: 'Radiée du RCCM : liquidation clôturée' });
    expect(appliedNotice('CLOTURE', v)).toMatch(/fermée/);
    expect(nextStep({ status: 'FILED', paid: true, registryFee: 1, decisionDocumentId: 'x', type: 'CLOTURE' })).toMatch(/certificat de radiation/);
  });
});

describe('Modèle « Terminer la fermeture » à valider par le juriste', () => {
  it('9e modèle, 4 variantes, liste propre', () => {
    expect(templatesFor(['CI'])).toHaveLength(9);
    expect(templateVariants('CI', 'CLOTURE')).toHaveLength(4);
    const c = checklistFor('CI', 'CLOTURE');
    expect(c.points.map(p => p.id)).toEqual(expect.arrayContaining(['l-assemblee', 'l-partage', 'l-radiation']));
    expect(c.points.map(p => p.id)).not.toContain('c-rccm');
    expect(c.opinions.map(o => o.id)).toContain('o-majorite-cloture');
  });
  it('la base accepte le type CLOTURE', () => {
    const f = readdirSync('drizzle/migrations').find(x => x.startsWith('0094_'))!;
    expect(readFileSync(`drizzle/migrations/${f}`, 'utf8').match(/'CLOTURE'/g)).toHaveLength(2);
  });
});
