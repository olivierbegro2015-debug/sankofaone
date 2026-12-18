import { describe, expect, it } from 'vitest';
import { imageMatches, normalizePhotoReading, prefillFromReading } from '@/one/carnetPhoto';
import { normalizeRecognition, pieceAdvice, suggestedName, VAULT_CATEGORY } from '@/one/documentKind';

const TODAY = '2026-12-18';
const empty = { amount: '', label: '', customer: '', opDate: TODAY };

describe('carnet — lecture de la photo jointe', () => {
  it('un reçu propose montant, date et libellé ; un type inconnu devient « autre »', () => {
    const r = normalizePhotoReading({ docType: 'RECEIPT', readable: true, amount: 12500, date: '2026-12-17', party: 'Quincaillerie Koné', summary: 'Ciment' }, TODAY);
    expect(r).toMatchObject({ docType: 'RECEIPT', amount: 12500, date: '2026-12-17' });
    expect(prefillFromReading(r, 'EXPENSE', empty, TODAY, null)).toEqual({ amount: '12500', opDate: '2026-12-17', label: 'Ciment · Quincaillerie Koné' });
    expect(normalizePhotoReading({ docType: 'SELFIE', readable: true }, TODAY).docType).toBe('OTHER');
  });
  it('une pièce d’identité ne donne ni montant ni date, seulement le nom proposé comme client', () => {
    const r = normalizePhotoReading({ docType: 'ID_CARD', readable: true, amount: 19900101, date: '1990-01-01', party: 'KOUASSI Awa', summary: 'CI0012345' }, TODAY);
    expect(r).toMatchObject({ docType: 'ID_CARD', amount: null, date: '', summary: '' });
    expect(prefillFromReading(r, 'SALE', empty, TODAY, null)).toEqual({ customer: 'KOUASSI Awa' });
  });
  it('ce que le dirigeant a écrit n’est jamais remplacé ; une journée clôturée et une date future sont ignorées', () => {
    const r = normalizePhotoReading({ docType: 'INVOICE', readable: true, amount: 5000, date: '2026-12-10', party: 'X', summary: 'Y' }, TODAY);
    expect(prefillFromReading(r, 'EXPENSE', { amount: '4000', label: 'Riz', customer: '', opDate: TODAY }, TODAY, '2026-12-12')).toEqual({});
    expect(normalizePhotoReading({ docType: 'RECEIPT', readable: true, amount: -3, date: '2027-01-01' }, TODAY)).toMatchObject({ amount: null, date: '' });
    expect(prefillFromReading({ ...r, readable: false }, 'EXPENSE', empty, TODAY, null)).toEqual({});
  });
  it('le contenu doit être une vraie image JPEG ou PNG', () => {
    expect(imageMatches('image/jpeg', new Uint8Array([255, 216, 255, 0]))).toBe(true);
    expect(imageMatches('image/png', new Uint8Array([255, 216, 255, 0]))).toBe(false);
    expect(imageMatches('application/pdf', new Uint8Array([37, 80, 68, 70]))).toBe(false);
  });
});

describe('reconnaissance du type de document', () => {
  const seen = (kind: string, holder = '') => normalizeRecognition({ kind, readable: true, holder });
  const uploadable = ['identityDocumentId', 'seatDocumentId', 'criminalRecordDocumentId', 'residenceDocumentId', 'birthExtractDocumentId'];
  it('un extrait de naissance déposé comme pièce d’identité est proposé à sa place', () => {
    expect(pieceAdvice(seen('BIRTH_EXTRACT'), 'identityDocumentId', uploadable)).toEqual({ type: 'MOVE', key: 'birthExtractDocumentId' });
    expect(pieceAdvice(seen('ID_CARD'), 'identityDocumentId', uploadable)).toBeNull();
    expect(pieceAdvice(seen('PASSPORT'), 'identityDocumentId', uploadable)).toBeNull();
  });
  it('seuls la CNI et le passeport valent pièce d’identité pour la création', () => {
    expect(pieceAdvice(seen('DRIVING_LICENCE'), 'identityDocumentId', uploadable)).toEqual({ type: 'NOT_IDENTITY' });
    expect(pieceAdvice(seen('DRIVING_LICENCE'), 'lessorIdDocumentId', uploadable)).toBeNull();
  });
  it('un document illisible ou inconnu ne bloque ni ne déplace rien', () => {
    expect(pieceAdvice(null, 'seatDocumentId', uploadable)).toBeNull();
    expect(pieceAdvice(normalizeRecognition({ kind: 'ID_CARD', readable: false }), 'seatDocumentId', uploadable)).toBeNull();
    expect(pieceAdvice(seen('INVOICE'), 'seatDocumentId', uploadable)).toBeNull();
    expect(pieceAdvice(seen('ID_CARD'), 'seatDocumentId', uploadable)).toEqual({ type: 'MOVE', key: 'identityDocumentId' });
  });
  it('le coffre propose un nom et une catégorie, sans caractère dangereux', () => {
    expect(suggestedName(seen('BIRTH_EXTRACT', 'KOUASSI <Awa>/x'), 'IMG_0012.JPG')).toBe('Extrait de naissance — KOUASSI Awa x.jpg');
    expect(VAULT_CATEGORY.TAX_DOC).toBe('Fiscal');
    expect(suggestedName(normalizeRecognition({ kind: 'OTHER', readable: true }), 'scan.pdf')).toBe('scan.pdf');
  });
});

describe('règlement d’une agence au guichet', () => {
  it('rien n’est réglé si le nombre ou le total à régler a changé depuis l’affichage', async () => {
    const { settlementMatches } = await import('@/one/desk/tariff');
    expect(settlementMatches([5000, 7000], 2, 12000)).toBe(true);
    expect(settlementMatches([5000, 7000, 3000], 2, 12000)).toBe(false);
    expect(settlementMatches([5000, 7000], 2, 15000)).toBe(false);
    expect(settlementMatches([], 0, 0)).toBe(false);
    expect(settlementMatches([5000], undefined, undefined)).toBe(false);
  });
});

describe('choix de l’entreprise et suivi des demandes', () => {
  it('deux entreprises du même nom se distinguent par leur forme et leur pays', async () => {
    const { businessLabel } = await import('@/one/businessLabel');
    const all = [{ id: '1', name: 'Awa Couture', legalForm: 'SARL', country: 'CI' }, { id: '2', name: 'awa couture', legalForm: 'EI', country: 'SN' }, { id: '3', name: 'Koffi BTP', legalForm: 'SAS', country: 'CI' }];
    expect(businessLabel(all[0]!, all)).toBe('Awa Couture — SARL · CI');
    expect(businessLabel(all[1]!, all)).toBe('awa couture — EI · SN');
    expect(businessLabel(all[2]!, all)).toBe('Koffi BTP');
  });
  it('la carte dit qui doit agir : le client, ou l’équipe pendant une attente', async () => {
    const { dossierActor } = await import('@/one/v5/dossierNext');
    expect(dossierActor({ target: 'wait' })).toBe('L’équipe SANKOFA ONE');
    expect(dossierActor({ target: 'create' })).toBe('Toi');
  });
});
