import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { fillDocx, fromBase64, libraryData } from '@/one/libraryPack.server';
import { LIBRARY_TEMPLATES } from '@/one/libraryTemplates.server';
import type { Business, RecordItem } from '@/one/types';

const business = { id: 'b', name: 'Awa Couture', legalForm: 'SARLU', country: 'CI', city: 'Abidjan', activity: '' } as unknown as Business;
const record = { data: { companyName: 'Awa Couture', activity: 'Couture et vente de vêtements', address: 'Cocody', manager: 'Awa Essai', legalForm: 'SARLU', capital: '1000000' } } as unknown as RecordItem;
const text = (b: Uint8Array) => new PizZip(b).file('word/document.xml')!.asText().replace(/<[^>]+>/g, '');

describe('actes générés : les données du dossier remplissent les champs des modèles', () => {
  it('la décision de l’associé unique reprend l’activité, le capital et la fonction du dirigeant', () => {
    const { content, missing } = fillDocx(fromBase64(LIBRARY_TEMPLATES['10_DECISION_ASSOCIE_UNIQUE']!), libraryData(business, record, 'Équipe'));
    const t = text(content);
    expect(t).toContain('Couture et vente de vêtements');
    expect(t).toMatch(/1\s000\s000 FCFA/u);
    expect(t).toContain('Gérant');
    expect(missing).not.toContain('organisation.objet_social');
    expect(missing).not.toContain('capital.montant_fcfa');
    expect(missing).not.toContain('dirigeant.fonction');
  });
  it('un champ sans donnée dans le dossier reste à compléter', () => {
    const { missing } = fillDocx(fromBase64(LIBRARY_TEMPLATES['10_DECISION_ASSOCIE_UNIQUE']!), libraryData(business, { data: { ...record.data, capital: '' } } as unknown as RecordItem, 'Équipe'));
    expect(missing).toContain('capital.montant_fcfa');
  });
});
