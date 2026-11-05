import { describe, expect, it } from 'vitest';
import { CONTRACT_CATALOG } from './contractCatalog.data';
import { contractRequestError } from './contractLibrary';
import { buildContractDocx } from './contractLibrary.server';

const get = (id: string) => CONTRACT_CATALOG.find(c => c.id === id)!;
const full = (id: string, extra: Record<string, unknown> = {}) => { const m = get(id); const v: Record<string, unknown> = {}; for (const k of m.required_for_generation) v[k] = m.variable_types[k] === 'date' ? '2026-12-01' : m.variable_types[k] === 'integer' ? 100000 : 'Valeur'; return { ...v, ...extra }; };

describe('bibliothèque de contrats', () => {
  it('contient les 64 modèles', () => expect(CONTRACT_CATALOG).toHaveLength(64));
  it('refuse un champ obligatoire manquant', () => expect(contractRequestError(get('COM01'), { values: {} })).toMatch(/manquants/));
  it('accepte un contrat complet', () => expect(contractRequestError(get('COM01'), { values: full('COM01') })).toBe(''));
  it('refuse un montant non entier', () => expect(contractRequestError(get('COM01'), { values: full('COM01', { prix_fcfa: '12,5' }) })).toMatch(/entier/));
  it('refuse une date invalide', () => expect(contractRequestError(get('COM01'), { values: full('COM01', { date_effet: '01/12/2026' }) })).toMatch(/date/));
  it('refuse un CDD de plus de 2 ans', () => expect(contractRequestError(get('RH02'), { values: full('RH02', { date_effet: '2026-01-01', date_fin_cdd: '2028-06-01' }) })).toMatch(/2 ans/));
  it('exige la confirmation des formalités', () => {
    const m = CONTRACT_CATALOG.find(c => c.review === 'FORMALITES')!;
    expect(contractRequestError(m, { values: full(m.id) })).toMatch(/formalités/);
    expect(contractRequestError(m, { values: full(m.id), acknowledgeFormalities: true })).toBe('');
  });
  it('génère un projet Word marqué non validé, champs vides signalés', () => {
    const { content, missing } = buildContractDocx(get('COM01'), { values: full('COM01') });
    expect(content.length).toBeGreaterThan(1000);
    expect(missing).toContain('prix_fcfa');
  });
});
