// Lot 2 (20 nov. 2026) : contrats rapides dans chaque État OHADA, avec les lois du pays, jamais le droit ivoirien.
import { describe, expect, it } from 'vitest';
import { KORA_TEMPLATES } from '@/one/kora';
import { koraCountry, koraNational, residualIvorianContract } from '@/one/koraNational';
import { NATIONAL_LAW } from '@/one/nationalLaw';

const business = { name: 'TEST SARL', legalForm: 'SARL', city: 'Ville', activity: 'Commerce' };
const d = { counterparty: 'X', rent: 100000, deposit: 200000, salary: 150000, price: 50000 };
const build = (id: string, c: string) => { const t = KORA_TEMPLATES.find(x => x.id === id)!; return koraNational(t, c, t.clauses({ business, d })); };

describe('contrats rapides dans les pays OHADA', () => {
  it('offerts dans les 17 pays OHADA, pas hors OHADA', () => {
    for (const c of Object.keys(NATIONAL_LAW)) expect(koraCountry(c)).toBe(true);
    for (const c of ['NG', 'MA', 'KE']) expect(koraCountry(c)).toBe(false);
  });
  it('aucune référence ivoirienne dans aucun modèle d’un autre pays OHADA', () => {
    for (const c of Object.keys(NATIONAL_LAW).filter(k => k !== 'CI')) for (const t of KORA_TEMPLATES) {
      const r = build(t.id, c);
      expect(r, `${c} ${t.id}`).not.toBeNull();
      expect(residualIvorianContract([...r!.legal, ...r!.sections.flat()].join('\n')), `${c} ${t.id}`).toEqual([]);
    }
  });
  it('Sénégal : lois sénégalaises vérifiées citées', () => {
    const text = (id: string) => { const r = build(id, 'SN')!; return [...r.legal, ...r.sections.flat()].join('\n'); };
    expect(text('SERVICES')).toContain('régi par le droit sénégalais');
    expect(text('SERVICES')).toContain('loi n° 2008-12 du 25 janvier 2008');
    expect(text('EMPLOYMENT')).toContain('Loi n° 97-17 du 1er décembre 1997 portant Code du Travail');
    expect(text('EMPLOYMENT')).toContain('organisme national de sécurité sociale');
  });
  it('durée légale du travail : celle du Code du travail du pays (Guinée-Bissau 45 h), sinon sans chiffre', () => {
    expect(build('EMPLOYMENT', 'GW')!.sections.flat().join(' ')).toContain('45 heures');
    expect(build('EMPLOYMENT', 'SN')!.sections.flat().join(' ')).not.toMatch(/40 heures/);
  });
  it('bail : pas d’estimation du barème CEPICI hors Côte d’Ivoire, monnaie nationale en Guinée', () => {
    const sn = build('LEASE', 'SN')!; expect([...sn.legal, ...sn.sections.flat()].join(' ')).not.toMatch(/2,5 %|Estimation Sankofa/);
    expect(build('LEASE', 'GN')!.sections.flat().join(' ')).toContain('GNF');
  });
  it('Côte d’Ivoire inchangée', () => {
    const t = KORA_TEMPLATES.find(x => x.id === 'EMPLOYMENT')!;
    expect(koraNational(t, 'CI', t.clauses({ business, d }))!.legal).toEqual(t.legal);
  });
});
