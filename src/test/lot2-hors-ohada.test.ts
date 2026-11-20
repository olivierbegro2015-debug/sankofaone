// Lot 2 hors OHADA (20 nov. 2026) : contrats et changement de nom selon la loi nationale vérifiée, jamais l'OHADA ni la CI.
import { describe, expect, it } from 'vitest';
import { KORA_TEMPLATES } from '@/one/kora';
import { koraGlobal, koraGlobalIds, OHADA_ONLY_MODELS } from '@/one/koraGlobal';
import { GLOBAL_LAW } from '@/one/globalLaw';
import { actsFor } from '@/one/corporateActs';
import { diagnose, nameAnswers, openTypesFor, quote, type NameAnswers } from '@/one/corporateChange';
import { templatesFor, templateVariants } from '@/one/actTemplates';
import { checklistFor } from '@/one/actChecklist';

const business = { name: 'TEST LTD', legalForm: 'SARL', city: 'Ville', activity: 'Commerce' };
const d = { counterparty: 'X', counterpartyAddress: 'Adresse', price: 50000, salary: 150000, rent: 1000, deposit: 2000, contractType: 'CDI', startDate: '2026-12-01', durationMonths: 12 };
const text = (id: string, c: string) => { const t = KORA_TEMPLATES.find(x => x.id === id)!; const r = koraGlobal(t, c, { business, d }); return r ? [r.heading, ...r.legal, ...r.sections.flat()].join('\n') : null; };
const OHADA_OR_CI = /OHADA|AUDCG|AUSCGIE|ivoir|C[ôo]te d.Ivoire|CEPICI|CNPS|RCCM|FCFA|2015-532|2013-450|2013-546/i;

describe('contrats rapides hors OHADA', () => {
  it('offerts selon la langue des documents du pays ; pas encore dans les pays de langue arabe', () => {
    expect(koraGlobalIds('KE')).toContain('SERVICES');
    expect(koraGlobalIds('MA')).toContain('NDA');
    expect(koraGlobalIds('AO')).toContain('LOAN');
    expect(koraGlobalIds('EG')).toEqual([]);
    expect(koraGlobalIds('SN')).toEqual([]); // OHADA : modèle OHADA national, pas ce module
  });
  it('bail commercial, vente commerciale et agence (articles AUDCG) jamais proposés hors OHADA', () => {
    for (const c of Object.keys(GLOBAL_LAW)) for (const id of OHADA_ONLY_MODELS) expect(koraGlobalIds(c)).not.toContain(id);
  });
  it('aucune règle OHADA ni ivoirienne dans aucun contrat hors OHADA', () => {
    for (const c of Object.keys(GLOBAL_LAW)) for (const id of koraGlobalIds(c)) {
      const t = text(id, c);
      expect(t, `${c} ${id}`).not.toBeNull();
      expect(t!.match(OHADA_OR_CI), `${c} ${id}`).toBeNull();
    }
  });
  it('Kenya : contrat en anglais, lois kenyanes vérifiées, monnaie KES', () => {
    expect(text('SERVICES', 'KE')).toContain('governed by the laws of Kenya (in particular: Law of Contract Act (Cap. 23))');
    expect(text('SERVICES', 'KE')).toContain('Data Protection Act, 2019');
    expect(text('SERVICES', 'KE')).toContain('50,000 KES');
    expect(text('EMPLOYMENT', 'KE')).toContain('Employment Act, 2007');
  });
  it('durée du travail : chiffre seulement si l’article a été lu (Maroc 44 h, art. 184 ; Kenya sans chiffre)', () => {
    expect(text('EMPLOYMENT', 'MA')).toContain('44 heures par semaine (Code du travail, art. 184)');
    expect(text('EMPLOYMENT', 'KE')).not.toMatch(/\d+ hours per week/);
  });
  it('loi non vérifiée : sujet nommé sans titre inventé (Nigeria, transactions électroniques)', () => {
    expect(text('SERVICES', 'NG')).toContain('as permitted by the laws of Nigeria. Signed');
    expect(text('SERVICES', 'NG')).toContain('governed by the laws of Nigeria.');
  });
  it('Angola : contrat en portugais', () => {
    expect(text('SERVICES', 'AO')).toContain('rege-se pela lei de Angola');
  });
});

const name = (c: string) => { const r = nameAnswers({ rccm: 'RC 123456', currentName: 'ANCIEN NOM', newName: 'NOUVEAU NOM', nameChecked: 'YES', effectiveDate: '2026-12-01' }, '2026-11-20'); if ('error' in r) throw new Error(r.error); return actsFor('NOM', r.value as NameAnswers, { name: 'ANCIEN NOM', legalForm: 'SARL', country: c, city: 'Ville' }); };
const all = (c: string) => name(c).flatMap(a => [a.heading, a.refs, ...a.sections.flat()]).join('\n');

describe('changement de nom hors OHADA', () => {
  it('ouvert seulement là où l’organe et la majorité ont été lus dans la loi nationale', () => {
    expect(openTypesFor('KE')).toEqual(['NOM']);
    expect(openTypesFor('GH')).toEqual([]);
    expect(diagnose('SIEGE', { country: 'KE', legalForm: 'SARL' }, { sameCountry: true }).ok).toBe(false);
    expect(diagnose('NOM', { country: 'KE', legalForm: 'SARL' }, {}).ok).toBe(true);
  });
  it('Nigeria : résolution spéciale à 75 %, approbation de la CAC, dépôt sous 15 jours (CAMA 2020)', () => {
    const t = all('NG');
    expect(t).toContain('at least three-fourths (75%)');
    expect(t).toContain('written approval of the Corporate Affairs Commission');
    expect(t).toContain('within 15 days');
    expect(t).toContain('Companies and Allied Matters Act');
  });
  it('Sierra Leone : deux tiers, comme dans le texte lu (pas 75 %)', () => {
    expect(all('SL')).toContain('not less than two-thirds');
  });
  it('Madagascar en français (trois quarts du capital) ; Cap-Vert en portugais', () => {
    expect(all('MG')).toContain('au moins les trois quarts du capital social');
    expect(all('CV')).toContain('três quartos dos votos');
  });
  it('aucun article OHADA ni RCCM dans les actes hors OHADA', () => {
    for (const c of ['NG', 'KE', 'TZ', 'UG', 'SS', 'NA', 'SZ', 'MU', 'LS', 'SC', 'SL', 'MG', 'CV']) {
      expect(name(c).length, c).toBe(3);
      expect(all(c).match(/OHADA|AUSCGIE|AUDCG|RCCM|ivoir/i), c).toBeNull();
    }
  });
  it('modèles visibles en Relecture, à valider avant tout vrai client', () => {
    expect(templatesFor(['KE', 'GH'])).toEqual([{ country: 'KE', type: 'NOM', label: 'Changer le nom · Kenya' }]);
    expect(templateVariants('KE', 'NOM').length).toBe(1);
    expect(checklistFor('KE', 'NOM').points.length).toBeGreaterThan(0);
  });
  it('devis : frais officiels du registre hors OHADA, du tribunal de commerce en OHADA', () => {
    expect(quote({ sankofaFee: 20000, registryFee: null, country: 'KE' }).lines[2]!.label).toContain('registre des sociétés');
    expect(quote({ sankofaFee: 20000, registryFee: null, country: 'SN' }).lines[2]!.label).toContain('tribunal de commerce');
  });
});
