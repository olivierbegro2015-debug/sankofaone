// Lot C1 : changement de nom (dénomination sociale), paiement par le mandataire vérifié, juriste local administrateur.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { MODIFICATION_FEE, OPEN_TYPES, appliedNotice, diagnose, documentsFor, eventsFor, nameAnswers, nextStep, quote, sameName, summaryLines } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateVariants, templatesFor } from '@/one/actTemplates';

const today = '2026-11-16';
const company = { name: 'ANCIEN NOM SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const base = { rccm: 'CI-ABJ-2024-B-12345', currentName: 'ANCIEN NOM', newName: 'NOUVEAU NOM', acronym: 'NN', nameChecked: 'YES', effectiveDate: '2026-12-01' };
const value = (r: ReturnType<typeof nameAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Changement de nom', () => {
  it('ouvert aux SARL / SARLU OHADA, et hors OHADA seulement là où la loi nationale a été lue (lot 2)', () => {
    expect(OPEN_TYPES).toContain('NOM');
    expect(diagnose('NOM', { country: 'CI', legalForm: 'SARLU' }, {}).ok).toBe(true);
    expect(diagnose('NOM', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
    expect(diagnose('NOM', { country: 'NG', legalForm: 'SARL' }, {}).ok).toBe(true);
    expect(diagnose('NOM', { country: 'GH', legalForm: 'SARL' }, {}).ok).toBe(false);
  });
  it('même prix : 20 000 FCFA d’honoraires + frais officiels du tribunal (jamais estimés)', () => {
    expect(MODIFICATION_FEE).toBe(20000);
    const q = quote({ sankofaFee: MODIFICATION_FEE, registryFee: null });
    expect(q.sankofaTotal).toBe(20000);
    expect(q.registryPending).toBe(true);
  });
  it('le nouveau nom doit être différent (casse, espaces et accents ignorés)', () => {
    expect(sameName('Société Ébène', 'SOCIETE  EBENE')).toBe(true);
    expect(nameAnswers({ ...base, newName: 'ancien  nom' }, today)).toMatchObject({ step: 2 });
    expect(nameAnswers({ ...base, newName: 'A' }, today)).toMatchObject({ step: 2 });
    expect(nameAnswers({ ...base, newName: 'Nom <script>' }, today)).toMatchObject({ step: 2 });
    expect(nameAnswers({ ...base, rccm: '12' }, today)).toMatchObject({ step: 1 });
    expect(nameAnswers({ ...base, nameChecked: '' }, today)).toMatchObject({ step: 2 });
    expect(nameAnswers({ ...base, effectiveDate: '2028-01-01' }, today)).toMatchObject({ step: 2 });
    expect(value(nameAnswers({ ...base, acronym: '' }, today)).acronym).toBeNull();
  });
  it('décision des associés aux trois quarts du capital (art. 18 et 358) ; associé unique pour la SARLU', () => {
    const v = value(nameAnswers(base, today));
    expect(decisionRule('NOM', v, company)).toMatchObject({ organ: 'ASSOCIES', majorities: ['statutes'] });
    expect(decisionRule('NOM', v, { ...company, legalForm: 'SARLU' })).toMatchObject({ organ: 'ASSOCIE_UNIQUE', majorities: [] });
    const t = text(actsFor('NOM', v, company));
    expect(t).toMatch(/trois quarts du capital social/);
    expect(t).toMatch(/art\. 16/);
    expect(t).toMatch(/art\. 17/);
    expect(t).toMatch(/« NOUVEAU NOM »/);
    expect(actsFor('NOM', v, company).map(a => a.key)).toEqual(['decision', 'statutes', 'notice']);
  });
  it('aucun acte hors OHADA', () => { expect(actsFor('NOM', value(nameAnswers(base, today)), { ...company, country: 'GH' })).toEqual([]); });
  it('pièces, historique et message de fin', () => {
    const v = value(nameAnswers(base, today));
    expect(documentsFor('NOM', v)).toContain('Statuts mis à jour');
    expect(documentsFor('NOM', { ...v, nameChecked: 'NO' }).join(' ')).toMatch(/l’équipe la fait/);
    expect(eventsFor('NOM', v, null)).toEqual([{ field: 'name', before: 'ANCIEN NOM', after: 'NOUVEAU NOM (NN)', effectiveDate: '2026-12-01' }]);
    expect(appliedNotice('NOM', v)).toBe('Nouveau nom : NOUVEAU NOM (NN).');
    expect(nextStep({ status: 'APPLIED', paid: true, registryFee: 1, decisionDocumentId: 'x', type: 'NOM' })).toMatch(/nouveau nom/);
    expect(summaryLines('NOM', v).find(([k]) => k === 'Nom')?.[1]).toBe('ANCIEN NOM → NOUVEAU NOM');
  });
  it('modèle à valider par le juriste local, avec ses variantes', () => {
    expect(templatesFor(['CI']).map(t => t.type)).toContain('NOM');
    expect(templateVariants('CI', 'NOM').length).toBe(2);
  });
});

const migration = readdirSync('drizzle/migrations').find(f => f.startsWith('0090_'))!;
const sql = readFileSync(`drizzle/migrations/${migration}`, 'utf8');
describe('Base : mandataire, juriste local administrateur, nom sur la fiche', () => {
  it('le mandataire paie seulement s’il a fait la demande et que son mandat est vérifié, au prix de la demande', () => {
    expect(sql).toMatch(/ch\.requester_role = 'MANDATARY' AND ch\.created_by = p_user AND ch\.mandate_checked_at IS NOT NULL/);
    expect(sql).toMatch(/'MODIFICATION', ch\.sankofa_fee, 0/);
  });
  it('sans désignation, seul un administrateur dont le périmètre couvre le pays peut valider un modèle', () => {
    expect(sql).toMatch(/has_role\(NEW\.reviewer_id, 'admin'\) AND EXISTS \(SELECT 1 FROM public\.admin_scopes s WHERE s\.user_id = NEW\.reviewer_id AND s\.scope IN \('ALL', NEW\.country\)\)/);
  });
  it('le nom de la fiche ne change qu’au passage à « fiche mise à jour » (preuve vérifiée)', () => {
    expect(sql).toMatch(/NEW\.change_type = 'NOM' AND NEW\.status = 'APPLIED' AND OLD\.status <> 'APPLIED'/);
  });
});

describe('Relecture juridique des modèles (16 nov. 2026)', () => {
  const all = (t: Parameters<typeof templateVariants>[1]) => templateVariants('CI', t).flatMap(v => v.acts).flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');
  it('nationalité écrite en adjectif (« ivoirienne »), jamais « nationalité Côte d’Ivoire »', () => {
    expect(all('GERANT')).toMatch(/de nationalité ivoirienne/);
    expect(all('GERANT')).not.toMatch(/nationalité Côte/);
  });
  it('associé unique : art. 357 renvoie aux art. 558 à 561', () => { expect(all('SIEGE')).toMatch(/art\. 357, qui renvoie aux art\. 558 à 561/); });
  it('nullité citée seulement là où le texte la prévoit (art. 323 et 326)', () => {
    expect(all('SIEGE')).not.toMatch(/est nulle/);
    expect(all('GERANT')).toMatch(/plus de la moitié du capital.*\(AUSCGIE art\. 323\)\. Toute délibération prise sans cette majorité est nulle/);
  });
  it('inscription modificative au RCCM dans les 30 jours (AUDCG art. 52)', () => { expect(all('NOM')).toMatch(/trente \(30\) jours de la modification \(AUDCG art\. 52\)/); });
  it('l’associé unique qui vend une partie : décision des deux associés aux trois quarts', () => {
    const v = templateVariants('CI', 'CESSION').find(x => /une partie/.test(x.label))!;
    const pv = v.acts.find(a => a.key === 'decision')!;
    expect(pv.heading).toMatch(/décisions des associés/);
    expect(pv.sections.flat().join(' ')).toMatch(/trois quarts du capital/);
  });
});
