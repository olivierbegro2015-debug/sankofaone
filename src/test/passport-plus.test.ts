import { describe, expect, it } from 'vitest';
import { buildPassport, canonicalJson, manifestOf, passportError, passportReason, PASSPORT_VERSION } from '@/one/businessPassport';
import type { DocumentItem, RecordItem } from '@/one/types';

const biz = { name: 'Boutique Awa', country: 'CI', legalForm: 'SARLU', activity: 'Vente de tissus', city: 'Abidjan' };
const rec = (o: Partial<RecordItem> & { data?: Record<string, unknown> }): RecordItem => ({ id: 'f1', businessId: 'b', kind: 'formalizations', title: 'Création', status: 'IN_REVIEW', data: {}, createdAt: '2026-01-05T00:00:00Z', updatedAt: '2026-02-10T00:00:00Z', ...o } as unknown as RecordItem);
const doc = (id: string, category: string, createdAt: string, name = `${id}.pdf`): DocumentItem => ({ id, businessId: 'b', name, category, mimeType: 'application/pdf', size: 1, checksum: '', version: 1, createdAt });
const now = new Date('2026-11-15T00:00:00Z');

describe('PASSPORT PLUS (F03)', () => {
  it('a general share must say why (finalité); a financing share is stored as FINANCING', () => {
    const base = { recipient: 'Ma banque', days: 30, sections: ['company'] };
    expect(passportError(base)).toBe('Dis pourquoi tu partages ton passeport.');
    expect(passportError({ ...base, reason: 'TENDER' })).toBe('');
    expect(passportError({ ...base, reason: 'FINANCING' })).not.toBe('');
    expect(passportReason({ ...base, purpose: 'FINANCING', recipientKind: 'BANK' })).toBe('FINANCING');
  });
  it('each piece of information shows its proof level and its source', () => {
    const v = buildPassport(biz, [rec({ status: 'APPROVED' })], [doc('id1', 'Identité', '2026-02-01T00:00:00Z')], ['identity', 'company'], { now });
    const identity = v.items.find(i => i.id === 'identity')!, company = v.items.find(i => i.id === 'company')!;
    expect(identity.proof).toBe('REVIEWED');
    expect(identity.source).toBe('Contrôle de l’équipe Legalis Africa');
    expect(company.proof).toBe('REVIEWED');
    expect(v.items.every(i => i.source.length > 0)).toBe(true);
  });
  it('an information older than 12 months is flagged « à mettre à jour », an official one is not', () => {
    const old = buildPassport(biz, [rec({ status: 'IN_REVIEW', updatedAt: '2025-09-01T00:00:00Z' })], [doc('id1', 'Identité', '2025-08-01T00:00:00Z')], ['identity', 'company'], { now });
    expect(old.items.find(i => i.id === 'identity')!.stale).toBe(true);
    const official = buildPassport(biz, [rec({ status: 'OFFICIAL_PROOF_RECORDED', updatedAt: '2025-01-01T00:00:00Z', data: { officialDate: '2025-01-01', officialReference: 'R' } })], [], ['company'], { now });
    expect(official.items[0]!.proof).toBe('OFFICIAL');
    expect(official.items[0]!.stale).toBe(false);
  });
  it('documents are shown as counts per status, never by name; activity and history only when chosen', () => {
    const docs = [doc('a', 'Identité', '2026-02-01T00:00:00Z', 'CNI Awa Kouassi.pdf'), doc('s', 'Signés', '2026-03-01T00:00:00Z')];
    const v = buildPassport(biz, [rec({})], docs, ['documents'], { now });
    expect(v.documents).toEqual([{ status: 'SIGNED', label: 'Signé électroniquement', count: 1 }, { status: 'CLIENT_UPLOAD', label: 'Pièce ajoutée par toi · non vérifiée', count: 1 }]);
    expect(JSON.stringify(v)).not.toContain('Kouassi');
    expect(v.business.activity).toBe('');
    expect(v.history).toBeNull();
    expect(buildPassport(biz, [rec({})], [], ['activity'], { now }).business.activity).toBe('Vente de tissus');
    expect(buildPassport(biz, [rec({})], [], ['company'], { now, legacy: true }).business.activity).toBe('Vente de tissus');
    expect(buildPassport(biz, [rec({})], [], ['history'], { now }).history![0]).toEqual({ date: '2026-01-05', label: 'Dossier de création ouvert' });
  });
  it('the export fingerprint is computed on the same content as the page and changes when the content changes', () => {
    const v = buildPassport(biz, [rec({})], [], ['company'], { now });
    const m = { version: PASSPORT_VERSION, recipient: 'Ma banque', reason: 'CLIENT' as const, expiresAt: '2026-12-15T00:00:00Z', passport: v };
    expect(manifestOf(m)).toBe(manifestOf({ ...m, passport: JSON.parse(JSON.stringify(v)) }));
    expect(manifestOf(m)).not.toBe(manifestOf({ ...m, recipient: 'Autre banque' }));
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe('{"a":[2,{"c":4,"d":3}],"b":1}');
  });
});

describe('PASSPORT PLUS export (F03-06)', () => {
  it('produces a PDF with the passport and a manifest page', async () => {
    const { passportPdf } = await import('@/one/passportPdf.server');
    const { PDFDocument } = await import('pdf-lib');
    const v = buildPassport(biz, [rec({ status: 'OFFICIAL_PROOF_RECORDED', data: { officialReference: 'CI-ABJ-2026-B-1', officialDate: '2026-02-01' } })], [], ['company', 'official', 'history', 'documents'], { now });
    const bytes = await passportPdf({ recipient: 'Ma banque', reason: 'CLIENT', expiresAt: '2026-12-15T00:00:00Z', passport: v, fingerprint: 'a'.repeat(64) }, now);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getTitle()).toBe('Passeport entreprise - Boutique Awa');
  });
});
