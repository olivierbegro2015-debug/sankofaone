import { describe, expect, it } from 'vitest';
import { INSTITUTIONS, connectionLevel, filterInstitutions } from '@/one/institutions';

describe('accès institutionnels du back-office (CI)', () => {
  it('30 accès répartis 10 / 8 / 7 / 5 dans les quatre modules', () => {
    expect(INSTITUTIONS).toHaveLength(30);
    expect(['CREATE', 'MANAGE', 'SECURE', 'GROW'].map(m => filterInstitutions(m as 'CREATE').length)).toEqual([10, 8, 7, 5]);
    expect(new Set(INSTITUTIONS.map(x => x.id)).size).toBe(30);
  });
  it('les 12 accès du lancement, dans l’ordre du document', () => {
    expect(filterInstitutions('LAUNCH').map(x => x.button)).toEqual(['225Invest', 'RCCM', 'DGI', 'e-Impôts', 'FNE', 'e-CNPS', 'Déclaration d’établissement', 'Accompagnement et financement', 'PNRI', 'Bénéficiaires effectifs', 'e-Licences', 'SIGOMAP']);
  });
  it('e-Impôts et FNE restent deux accès séparés', () => {
    expect(filterInstitutions('MANAGE').filter(x => x.institution === 'DGI').map(x => x.button)).toEqual(['e-Impôts', 'FNE', 'États financiers']);
  });
  it('un portail non vérifié n’a pas de lien : procédure interne', () => {
    for (const id of ['pnri', 'fne', 'rbe', 'inspection']) expect(connectionLevel(INSTITUTIONS.find(x => x.id === id)!)).toBe('INTERNAL');
    expect(connectionLevel(INSTITUTIONS.find(x => x.id === 'eimpots')!)).toBe('REDIRECT');
    for (const x of INSTITUTIONS) if (x.url) expect(x.url).toMatch(/^https:\/\//);
  });
  it('le PNRI ouvre le parcours interne, pas un portail', () => {
    expect(INSTITUTIONS.find(x => x.id === 'pnri')).toMatchObject({ url: null, tool: { href: '/transition' } });
  });
  it('recherche sans accents', () => expect(filterInstitutions('ALL', 'impots').map(x => x.id)).toContain('eimpots'));
});
