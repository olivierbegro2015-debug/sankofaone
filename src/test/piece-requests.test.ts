import { describe, expect, it } from 'vitest';
import { pieceRequests } from '@/one/pieceRequests';
import { EJUSTICE_RECORD_URL, ONECI_BIRTH_URL } from '@/one/connectors';

const doc = (id: string, name: string, category = 'Identité') => ({ id, name, category });
const state = (data: Record<string, unknown>, docs: ReturnType<typeof doc>[]) => Object.fromEntries(pieceRequests('CI', data, docs).map(r => [r.field, r.state]));

describe('online requests for missing personal pieces (back office, CI)', () => {
  it('offers ONECI for the birth extract and e-Justice for the criminal record when nothing is provided', () => {
    const r = pieceRequests('CI', {}, [doc('a', 'CNI.jpg')]);
    expect(r.map(x => [x.label, x.service, x.url, x.state])).toEqual([
      ['Extrait de naissance', 'ONECI', ONECI_BIRTH_URL, 'MISSING'],
      ['Casier judiciaire', 'e-Justice', EJUSTICE_RECORD_URL, 'MISSING'],
    ]);
  });
  it('counts a piece linked in its own dossier field, whatever the file name', () => {
    expect(state({ birthExtractDocumentId: 'b', criminalRecordDocumentId: 'c' }, [doc('b', 'IMG_0042.jpg'), doc('c', 'scan.pdf')]))
      .toEqual({ birthExtractDocumentId: 'LINKED', criminalRecordDocumentId: 'LINKED' });
  });
  it('finds a birth extract already deposited in another slot or left in the vault', () => {
    expect(state({ residenceDocumentId: 'r' }, [doc('r', 'Extrait d’acte de naissance.pdf')])['birthExtractDocumentId']).toBe('FOUND');
    expect(state({}, [doc('v', 'EXTRAIT_NAISSANCE_2024.JPG', 'Pièces reçues')])['birthExtractDocumentId']).toBe('FOUND');
    expect(state({}, [doc('v', 'birth certificate.pdf')])['birthExtractDocumentId']).toBe('FOUND');
    expect(pieceRequests('CI', {}, [doc('v', 'Acte de naissance - Awa.pdf')])[0]!.doc?.id).toBe('v');
  });
  it('finds a criminal record left in the vault', () => {
    expect(state({}, [doc('k', 'Casier judiciaire.pdf')])['criminalRecordDocumentId']).toBe('FOUND');
    expect(state({}, [doc('k', 'bulletin n°3.pdf')])['criminalRecordDocumentId']).toBe('FOUND');
  });
  it('does not mistake other files for the piece', () => {
    expect(state({}, [doc('n', 'Date de naissance - note.pdf'), doc('i', 'CNI recto.jpg'), doc('o', 'ocean.jpg')]))
      .toEqual({ birthExtractDocumentId: 'MISSING', criminalRecordDocumentId: 'MISSING' });
  });
  it('never counts a generated draft, linked or named', () => {
    expect(state({ birthExtractDocumentId: 'g' }, [doc('g', 'Extrait de naissance.pdf', 'Formalisation')])['birthExtractDocumentId']).toBe('MISSING');
  });
  it('offers nothing outside Côte d’Ivoire', () => {
    expect(pieceRequests('SN', {}, [])).toEqual([]);
  });
});
