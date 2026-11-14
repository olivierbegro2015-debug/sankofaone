import { describe, expect, it } from 'vitest';
import { documentsToSign } from '../one/signQueue';
import type { DocumentItem } from '../one/types';

const doc = (name: string, createdAt: string, o: Partial<DocumentItem> = {}): DocumentItem => ({ id: name + createdAt, businessId: 'b', name, category: 'Formalisation', mimeType: 'application/pdf', size: 1, checksum: 'x', version: 1, createdAt, ...o });
const FORM = 'Formulaire officiel CEPICI — Déclaration sur l’honneur — Création X.pdf';

describe('documents to sign in the vault', () => {
  it('proposes filled CEPICI/OSC forms and Sankofa acts, not the recap, Word files or uploads', () => {
    const list = documentsToSign([
      doc(FORM, '2026-11-14T10:00:00Z'),
      doc('Formulaire OSC — Statuts de constitution – Association — Création Y.pdf', '2026-11-14T10:00:00Z'),
      doc('Acte Sankofa One — Décision de l’associé unique — Création X.pdf', '2026-11-14T10:00:00Z'),
      doc('Dossier de formalisation — Création X.pdf', '2026-11-14T10:00:00Z'),
      doc('Formulaire officiel CEPICI — Liste des dirigeants — Création X.docx', '2026-11-14T10:00:00Z', { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
      doc('cni.pdf', '2026-11-14T10:00:00Z', { category: 'Identité' }),
    ]);
    expect(list.map(d => d.name.split(' — ')[0])).toEqual(['Acte Sankofa One', 'Formulaire officiel CEPICI', 'Formulaire OSC']);
  });
  it('drops a form once it is signed, and asks again for a newer version', () => {
    const signed = doc('Formulaire officiel CEPICI — Déclaration sur l’honneur — Création X — signé par Awa KONE.pdf', '2026-11-14T11:00:00Z', { category: 'Signés' });
    expect(documentsToSign([doc(FORM, '2026-11-14T10:00:00Z'), signed])).toEqual([]);
    expect(documentsToSign([doc(FORM, '2026-11-14T10:00:00Z'), signed, doc(FORM, '2026-11-14T12:00:00Z')]).map(d => d.createdAt)).toEqual(['2026-11-14T12:00:00Z']);
  });
});
