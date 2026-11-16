// Lot C1 : réduction de capital (SARL / SARLU, Côte d'Ivoire) et liste de contrôle du juriste avant validation d'un modèle.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { MODIFICATION_FEE, OPEN_TYPES, appliedNotice, diagnose, documentsFor, eventsFor, reductionAnswers, reductionFigures } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateFingerprint, templateVariants, templatesFor } from '@/one/actTemplates';
import { checklistAnswer, checklistFor } from '@/one/actChecklist';

const today = '2026-11-16';
const company = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const losses = { cause: 'LOSSES', method: 'NOMINAL', rccm: 'CI-ABJ-2024-B-12345', currentCapital: '2000000', currentParts: '100', amount: '500000', lossesAmount: '800000', accountsDate: '2026-06-30', hasAuditor: false, effectiveDate: '2026-12-01' };
const refund = { cause: 'REFUND', method: 'PARTS', rccm: 'CI-ABJ-2024-B-12345', currentCapital: '5000000', currentParts: '500', amount: '1000000', hasAuditor: true, effectiveDate: '2026-12-01' };
const value = (r: ReturnType<typeof reductionAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Réduction de capital', () => {
  it('ouverte aux SARL / SARLU de Côte d’Ivoire, au même prix de 20 000 FCFA', () => {
    expect(OPEN_TYPES).toContain('REDUCTION');
    expect(diagnose('REDUCTION', { country: 'CI', legalForm: 'SARLU' }, {}).ok).toBe(true);
    expect(diagnose('REDUCTION', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
    expect(MODIFICATION_FEE).toBe(20000);
  });
  it('une part garde au moins 5 000 FCFA (art. 311)', () => {
    expect(reductionAnswers({ ...losses, amount: '1600000', lossesAmount: '1600000' }, today)).toMatchObject({ step: 2 });
    expect(reductionAnswers({ ...losses, amount: '1500000', lossesAmount: '1500000' }, today)).toHaveProperty('value');
  });
  it('baisse de valeur = même montant par part ; annulation = multiple de la valeur d’une part', () => {
    expect(reductionAnswers({ ...losses, amount: '500050' }, today)).toMatchObject({ step: 2 });
    expect(reductionAnswers({ ...refund, amount: '1005000' }, today)).toMatchObject({ step: 2 });
    expect(reductionFigures(value(reductionAnswers(refund, today)))).toMatchObject({ cancelledParts: 100, totalParts: 400, newCapital: 4000000 });
  });
  it('pour des pertes, la réduction ne dépasse pas les pertes et suit des comptes déjà approuvés', () => {
    expect(reductionAnswers({ ...losses, lossesAmount: '400000' }, today)).toMatchObject({ step: 3 });
    expect(reductionAnswers({ ...losses, accountsDate: '2026-12-31' }, today)).toMatchObject({ step: 3 });
  });
  it('capital sous 1 000 000 FCFA : signalé, pas bloqué', () => {
    const v = value(reductionAnswers({ ...refund, currentCapital: '1000000', currentParts: '100', amount: '500000' }, today));
    expect(reductionFigures(v).belowOhadaMinimum).toBe(true);
  });
  it('décision aux trois quarts (art. 67, 358), associé unique pour la SARLU', () => {
    const v = value(reductionAnswers(losses, today));
    expect(decisionRule('REDUCTION', v, company)).toMatchObject({ organ: 'ASSOCIES', majorities: ['statutes'] });
    expect(decisionRule('REDUCTION', v, { ...company, legalForm: 'SARLU' })).toMatchObject({ organ: 'ASSOCIE_UNIQUE', majorities: [] });
    const t = text(actsFor('REDUCTION', v, company));
    expect(t).toMatch(/trois quarts du capital social \(AUSCGIE art\. 358\)/);
    expect(t).toMatch(/art\. 366/);
    expect(t).not.toMatch(/opposition/);
  });
  it('argent rendu : avis, 30 jours d’opposition, rachat autorisé, constat du gérant', () => {
    const v = value(reductionAnswers(refund, today));
    const acts = actsFor('REDUCTION', v, company);
    expect(acts.map(a => a.key)).toEqual(['decision', 'statutes', 'notice', 'completion']);
    const t = text(acts);
    expect(t).toMatch(/trente \(30\) jours/);
    expect(t).toMatch(/autorisent le gérant à acheter, pour les annuler, 100 parts/);
    expect(t).toMatch(/commissaire aux comptes/);
    expect(documentsFor('REDUCTION', v).join(' ')).toMatch(/journal d’annonces légales/);
  });
  it('rien n’est réalisé ni versé pendant les 30 jours, décision déposée dans le mois (art. 264, 370)', () => {
    const t = text(actsFor('REDUCTION', value(reductionAnswers(refund, today)), company));
    expect(t).toMatch(/ne commenceront pas avant l’expiration de ce délai/);
    expect(t).toMatch(/dans le délai d’un \(1\) mois à compter de son adoption/);
    expect(t).not.toMatch(/La somme de 1 000 000 FCFA est remboursée/);
    const losses2 = actsFor('REDUCTION', value(reductionAnswers(losses, today)), company);
    expect(losses2.map(a => a.key)).toEqual(['decision', 'statutes', 'notice']);
  });
  it('vente partielle par l’associé unique : statuts mis à jour au nom d’une SARL', () => {
    const v = templateVariants('CI', 'CESSION').find(x => x.label.includes('une partie'))!;
    const st = v.acts.find(a => a.key === 'statutes')!;
    expect(st.sections[0]![1]).toMatch(/^SOCIÉTÉ EXEMPLE, Société à responsabilité limitée de droit/);
  });
  it('historique et message : nouveau capital', () => {
    const v = value(reductionAnswers(losses, today));
    expect(eventsFor('REDUCTION', v, null)).toEqual([{ field: 'capital', before: '2 000 000 FCFA', after: '1 500 000 FCFA', effectiveDate: '2026-12-01' }]);
    expect(appliedNotice('REDUCTION', v)).toBe('Nouveau capital : 1 500 000 FCFA.');
  });
  it('modèle à valider (4 variantes) ; aucun acte hors OHADA', () => {
    expect(templatesFor(['CI'])).toHaveLength(9);
    expect(templateVariants('CI', 'REDUCTION')).toHaveLength(4);
    expect(actsFor('REDUCTION', value(reductionAnswers(losses, today)), { ...company, country: 'GH' })).toEqual([]);
  });
});

describe('Vente de parts : refus d’agrément', () => {
  it('le modèle prévoit le rachat dans les 3 mois (art. 319) puis la liberté du cédant (art. 320)', () => {
    const t = templateVariants('CI', 'CESSION')[0]!.acts.flatMap(a => a.sections.flat()).join('\n');
    expect(t).toMatch(/En cas de refus.*trois \(3\) mois.*expert.*art\. 319/s);
    expect(t).toMatch(/conserver ses parts \(AUSCGIE art\. 320\)/);
    expect(t).toMatch(/prorogé une seule fois.*cent vingt \(120\) jours/);
  });
});

describe('Liste de contrôle du juriste', () => {
  it('chaque modèle ouvert a des points à vérifier et des avis requis', () => {
    for (const t of OPEN_TYPES) {
      const c = checklistFor('CI', t);
      expect(c.points.length).toBeGreaterThan(7);
      expect(c.opinions.length).toBeGreaterThanOrEqual(3);
      expect(new Set(c.points.map(p => p.id)).size).toBe(c.points.length);
    }
    expect(checklistFor('CI', 'SIEGE').opinions.map(o => o.id)).toContain('o-abidjan');
    expect(checklistFor('SN', 'SIEGE').opinions.map(o => o.id)).not.toContain('o-abidjan');
  });
  it('valider exige tous les points cochés et une réponse à chaque question ; demander une correction non', () => {
    const c = checklistFor('CI', 'NOM');
    const all = { checked: c.points.map(p => p.id), opinions: Object.fromEntries(c.opinions.map(o => [o.id, 'Avis écrit'])) };
    expect(checklistAnswer('CI', 'NOM', all, true)).toHaveProperty('value');
    expect(checklistAnswer('CI', 'NOM', { ...all, checked: all.checked.slice(1) }, true)).toMatchObject({ error: expect.stringMatching(/Coche les 1 point/) });
    expect(checklistAnswer('CI', 'NOM', { ...all, opinions: {} }, true)).toMatchObject({ error: expect.stringMatching(/questions restantes/) });
    expect(checklistAnswer('CI', 'NOM', {}, false)).toHaveProperty('value');
  });
  it('la liste entre dans l’empreinte du modèle', async () => {
    expect(await templateFingerprint('CI', 'NOM')).toMatch(/^[0-9a-f]{64}$/);
    const src = readFileSync('src/one/actTemplates.ts', 'utf8');
    expect(src).toMatch(/checklist: checklistFor\(country, type\)/);
  });
  it('la base refuse une validation sans liste de contrôle', () => {
    const f = readdirSync('drizzle/migrations').find(x => x.startsWith('0092_'))!;
    expect(readFileSync(`drizzle/migrations/${f}`, 'utf8')).toMatch(/NEW\.decision = 'APPROVED' AND \(NEW\.checklist IS NULL/);
  });
});
