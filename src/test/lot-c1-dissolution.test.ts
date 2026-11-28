// Lot C1 : fermeture de l'entreprise (dissolution anticipée, SARL / SARLU, Côte d'Ivoire), AUSCGIE art. 200 à 241, 266, 384.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODIFICATION_FEE, OPEN_TYPES, answersFor, appliedNotice, diagnose, dissolutionAnswers, documentsFor, eventsFor, nextStep } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateFingerprint, templateVariants, templatesFor } from '@/one/actTemplates';
import { checklistFor } from '@/one/actChecklist';

const today = '2026-11-16';
const sarl = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const sarlu = { ...sarl, legalForm: 'SARLU' };
const liq = { canPayDebts: true, reason: 'STOPPED', rccm: 'CI-ABJ-2024-B-12345', liquidatorName: 'Awa Traoré', liquidatorAddress: 'Abidjan, Cocody', liquidatorIsAssociate: true, liquidatorPaid: false, correspondence: 'Abidjan, Plateau, rue du Commerce', hasAuditor: false, effectiveDate: '2026-12-01' };
const tup = { canPayDebts: true, reason: 'STOPPED', soleOwner: 'COMPANY', rccm: 'CI-ABJ-2024-B-12345', ownerName: 'HOLDING EXEMPLE SA', hasAuditor: false, effectiveDate: '2026-12-01' };
const value = (r: ReturnType<typeof dissolutionAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Fermeture de l’entreprise', () => {
  it('ouverte aux SARL / SARLU de Côte d’Ivoire, au même prix de 20 000 FCFA', () => {
    expect(OPEN_TYPES).toContain('DISSOLUTION');
    expect(diagnose('DISSOLUTION', { country: 'CI', legalForm: 'SARLU' }, {}).ok).toBe(true);
    expect(diagnose('DISSOLUTION', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
    expect(diagnose('DISSOLUTION', { country: 'NG', legalForm: 'SARL' }, {}).ok).toBe(false);
    expect(MODIFICATION_FEE).toBe(20000);
  });
  it('SARLU : il faut dire si l’associé unique est une personne ou une société', () => {
    expect(dissolutionAnswers(liq, today, 'SARLU')).toMatchObject({ step: 0 });
    expect(dissolutionAnswers({ ...liq, soleOwner: 'PERSON' }, today, 'SARLU')).toHaveProperty('value');
    expect(value(dissolutionAnswers({ ...liq, soleOwner: 'COMPANY' }, today, 'SARL')).soleOwner).toBeNull();
  });
  it('liquidateur payé : montant obligatoire ; non payé : aucun montant', () => {
    expect(dissolutionAnswers({ ...liq, liquidatorPaid: true }, today, 'SARL')).toMatchObject({ step: 2 });
    expect(value(dissolutionAnswers({ ...liq, liquidatorPaid: true, liquidatorFee: '300000' }, today, 'SARL')).liquidator!.fee).toBe(300000);
    expect(value(dissolutionAnswers(liq, today, 'SARL')).liquidator!.fee).toBeNull();
  });
  it('associé unique société : pas de liquidateur, une étape de moins', () => {
    const v = value(dissolutionAnswers(tup, today, 'SARLU'));
    expect(v.liquidator).toBeNull();
    expect(dissolutionAnswers({ ...tup, effectiveDate: 'x' }, today, 'SARLU')).toMatchObject({ step: 2 });
    expect(dissolutionAnswers({ ...liq, effectiveDate: 'x' }, today, 'SARL')).toMatchObject({ step: 3 });
  });
  it('décision aux trois quarts (art. 200, 358) et liquidateur à la majorité en capital (art. 206)', () => {
    const v = value(dissolutionAnswers(liq, today, 'SARL'));
    expect(decisionRule('DISSOLUTION', v, sarl)).toMatchObject({ organ: 'ASSOCIES', majorities: ['statutes', 'liquidator'] });
    const t = text(actsFor('DISSOLUTION', v, sarl));
    expect(t).toMatch(/trois quarts du capital social \(AUSCGIE art\. 358\)/);
    expect(t).toMatch(/majorité en capital des associés \(AUSCGIE art\. 206\)/);
  });
  it('liquidation : mention « société en liquidation », 3 ans au plus, avis au journal avec les mentions de l’art. 266', () => {
    const acts = actsFor('DISSOLUTION', value(dissolutionAnswers(liq, today, 'SARL')), sarl);
    expect(acts.map(a => a.key)).toEqual(['decision', 'acceptance', 'notice']);
    const t = text(acts);
    expect(t).toMatch(/« société en liquidation »/);
    expect(t).toMatch(/trois \(3\) ans à compter de la dissolution \(AUSCGIE art\. 216\)/);
    expect(t).toMatch(/10° Dépôt des actes/);
    expect(t).not.toMatch(/transmission universelle/);
  });
  it('associé unique société : transmission du patrimoine sans liquidation, 30 jours pour les créanciers', () => {
    const acts = actsFor('DISSOLUTION', value(dissolutionAnswers(tup, today, 'SARLU')), sarlu);
    expect(acts.map(a => a.key)).toEqual(['decision', 'notice', 'completion']);
    const t = text(acts);
    expect(t).toMatch(/transmission universelle du patrimoine/);
    expect(t).toMatch(/trente \(30\) jours/);
    expect(t).not.toMatch(/liquidateur/i);
  });
  it('aucune clôture, radiation ou dépôt présentés comme faits', () => {
    const t = text(actsFor('DISSOLUTION', value(dissolutionAnswers(liq, today, 'SARL')), sarl));
    expect(t).not.toMatch(/a été radiée|radiation a été|clôture a été prononcée|déposé au greffe le \d/);
  });
  it('pièces, historique et message suivent le cas', () => {
    const l = value(dissolutionAnswers(liq, today, 'SARL')), u = value(dissolutionAnswers(tup, today, 'SARLU'));
    expect(documentsFor('DISSOLUTION', l, 'SARL')).toContain('Acceptation signée du liquidateur');
    expect(documentsFor('DISSOLUTION', u, 'SARLU').join(' ')).toMatch(/aucun créancier ne s’est opposé/);
    expect(eventsFor('DISSOLUTION', l, null)[0]).toMatchObject({ field: 'status', after: 'En liquidation · liquidateur : Awa Traoré' });
    expect(appliedNotice('DISSOLUTION', u)).toMatch(/HOLDING EXEMPLE SA/);
    expect(nextStep({ status: 'APPLIED', paid: true, registryFee: 1, decisionDocumentId: 'x', type: 'DISSOLUTION' })).toMatch(/radiation/);
  });
  it('le serveur lit la forme de l’entreprise pour valider les réponses', () => {
    expect(readFileSync('src/one/corporateChange.server.ts', 'utf8')).toMatch(/answersFor\(type as ChangeType, a, today\(\), business\.legalForm\)/);
    expect('value' in answersFor('DISSOLUTION', tup, today, 'SARLU')).toBe(true);
  });
});

describe('Modèle « Fermer l’entreprise » à valider par le juriste', () => {
  it('fait partie des modèles à valider et a 4 variantes', () => {
    expect(templatesFor(['CI']).map(t => t.type)).toContain('DISSOLUTION');
    expect(templateVariants('CI', 'DISSOLUTION')).toHaveLength(4);
  });
  it('liste de contrôle propre à la fermeture, sans la question sur les statuts modifiés', () => {
    const c = checklistFor('CI', 'DISSOLUTION');
    expect(c.points.map(p => p.id)).toEqual(expect.arrayContaining(['d-decision', 'd-liquidateur', 'd-transmission', 'd-cloture']));
    expect(c.points.map(p => p.id)).not.toContain('c-forme');
    expect(c.opinions.map(o => o.id)).toEqual(expect.arrayContaining(['o-gerant', 'o-cessation', 'o-enregistrement']));
    expect(c.opinions.map(o => o.id)).not.toContain('o-forme');
    expect(checklistFor('CI', 'NOM').points.map(p => p.id)).toContain('c-forme');
  });
  it('empreinte stable', async () => {
    expect(await templateFingerprint('CI', 'DISSOLUTION')).toBe(await templateFingerprint('CI', 'DISSOLUTION'));
  });
});
