// Lot C1 : changement d'activité (objet social), SARL / SARLU de Côte d'Ivoire.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { MODIFICATION_FEE, OPEN_TYPES, activityAfter, activityAnswers, appliedNotice, diagnose, documentsFor, eventsFor, nextStep } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateVariants, templatesFor } from '@/one/actTemplates';

const today = '2026-11-16';
const company = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const base = { mode: 'ADD', rccm: 'CI-ABJ-2024-B-12345', currentActivity: 'Commerce général', newActivity: 'Transport de marchandises par route', regulated: 'YES', effectiveDate: '2026-12-01' };
const value = (r: ReturnType<typeof activityAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Changement d’activité', () => {
  it('ouvert aux SARL / SARLU de Côte d’Ivoire, au même prix de 20 000 FCFA', () => {
    expect(OPEN_TYPES).toContain('ACTIVITE');
    expect(diagnose('ACTIVITE', { country: 'CI', legalForm: 'SARLU' }, {}).ok).toBe(true);
    expect(diagnose('ACTIVITE', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
    expect(MODIFICATION_FEE).toBe(20000);
  });
  it('questions : mode, activité différente et décrite, autorisation, date dans l’année', () => {
    expect(activityAnswers({ ...base, mode: '' }, today)).toMatchObject({ step: 0 });
    expect(activityAnswers({ ...base, newActivity: 'court' }, today)).toMatchObject({ step: 2 });
    expect(activityAnswers({ ...base, newActivity: 'commerce  GÉNÉRAL' }, today)).toMatchObject({ step: 2 });
    expect(activityAnswers({ ...base, regulated: '' }, today)).toMatchObject({ step: 2 });
    expect(activityAnswers({ ...base, effectiveDate: '2028-01-01' }, today)).toMatchObject({ step: 2 });
  });
  it('ajouter garde l’activité actuelle, remplacer la remplace', () => {
    expect(activityAfter(value(activityAnswers(base, today)))).toBe('Commerce général ; Transport de marchandises par route');
    expect(activityAfter(value(activityAnswers({ ...base, mode: 'REPLACE' }, today)))).toBe('Transport de marchandises par route');
  });
  it('décision aux trois quarts du capital (art. 22 et 358), associé unique pour la SARLU', () => {
    const v = value(activityAnswers(base, today));
    expect(decisionRule('ACTIVITE', v, company)).toMatchObject({ organ: 'ASSOCIES', majorities: ['statutes'] });
    expect(decisionRule('ACTIVITE', v, { ...company, legalForm: 'SARLU' })).toMatchObject({ organ: 'ASSOCIE_UNIQUE', majorities: [] });
    const t = text(actsFor('ACTIVITE', v, company));
    expect(t).toMatch(/trois quarts du capital social \(AUSCGIE art\. 358\)/);
    expect(t).toMatch(/art\. 22/);
  });
  it('activité réglementée : pas d’exercice sans autorisation (art. 21), autorisation demandée dans les pièces', () => {
    const v = value(activityAnswers(base, today));
    expect(text(actsFor('ACTIVITE', v, company))).toMatch(/se conforme aux règles particulières.*art\. 21.*ne la commence qu’après/);
    expect(documentsFor('ACTIVITE', v).join(' ')).toMatch(/Autorisation ou agrément/);
    const free = value(activityAnswers({ ...base, regulated: 'NO' }, today));
    expect(documentsFor('ACTIVITE', free).join(' ')).not.toMatch(/Autorisation/);
    expect(text(actsFor('ACTIVITE', free, company))).not.toMatch(/réglementée :/);
  });
  it('historique, message et fin', () => {
    const v = value(activityAnswers(base, today));
    expect(eventsFor('ACTIVITE', v, null)).toEqual([{ field: 'activity', before: 'Commerce général', after: 'Commerce général ; Transport de marchandises par route', effectiveDate: '2026-12-01' }]);
    expect(appliedNotice('ACTIVITE', v)).toBe('Nouvelle activité : Commerce général ; Transport de marchandises par route.');
    expect(nextStep({ status: 'APPLIED', paid: true, registryFee: 1, decisionDocumentId: 'x', type: 'ACTIVITE' })).toMatch(/nouvelle activité/);
  });
  it('modèle à valider par le juriste local (3 variantes) ; aucun acte hors OHADA', () => {
    expect(templatesFor(['CI']).map(t => t.type)).toContain('ACTIVITE');
    expect(templateVariants('CI', 'ACTIVITE').length).toBe(3);
    expect(actsFor('ACTIVITE', value(activityAnswers(base, today)), { ...company, country: 'GH' })).toEqual([]);
  });
  it('la fiche ne prend la nouvelle activité qu’au passage à « fiche mise à jour », avec la même règle d’ajout', () => {
    const f = readdirSync('drizzle/migrations').find(x => x.startsWith('0091_'))!;
    const sql = readFileSync(`drizzle/migrations/${f}`, 'utf8');
    expect(sql).toMatch(/NEW\.change_type = 'ACTIVITE' AND NEW\.status = 'APPLIED' AND OLD\.status <> 'APPLIED'/);
    expect(sql).toMatch(/NEW\.answers->>'mode' = 'ADD'.*' ; '/s);
  });
});
