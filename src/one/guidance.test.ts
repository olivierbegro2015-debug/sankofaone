import { describe, expect, it } from 'vitest';
import { activityStatus, nextBestAction, trustPassport } from './guidance';
import { documentStatus, officialDocumentIds } from './documentStatus';
import type { DocumentItem, RecordItem } from './types';

const rec = (kind: RecordItem['kind'], status: string, data: RecordItem['data'] = {}, title = 'X'): RecordItem => ({ id: `${kind}-${status}-${title}`, businessId: 'b', kind, title, status, createdAt: '2026-11-01', updatedAt: '2026-11-01', data });
const doc = (category: string, id = category, name = `${category}.pdf`): DocumentItem => ({ id, businessId: 'b', name, category, mimeType: 'application/pdf', size: 1, checksum: 'c', version: 1, createdAt: '2026-11-01' });
const now = new Date('2026-11-08T10:00:00Z');

describe('next best action', () => {
  it('asks for the ID card first when nothing is filed', () => {
    expect(nextBestAction([], [], now).id).toBe('identity');
  });
  it('an overdue deadline comes before everything else', () => {
    expect(nextBestAction([rec('obligations', 'OPEN', { dueDate: '2026-11-01' }, 'TVA')], [], now)).toMatchObject({ id: 'overdue', reason: 'Échéance dépassée depuis 7 jour(s).' });
  });
  it('a draft dossier must be finished and sent', () => {
    expect(nextBestAction([rec('formalizations', 'DRAFT')], [doc('Identité')], now).id).toBe('submit');
  });
  it('a registered company without invoices is invited to invoice', () => {
    expect(nextBestAction([rec('formalizations', 'OFFICIAL_PROOF_RECORDED')], [doc('Identité')], now).id).toBe('invoice');
  });
});

describe('activity status', () => {
  it('stays « en cours de formalisation » until the official proof is recorded', () => {
    expect(activityStatus([])).toBe('INFORMAL');
    expect(activityStatus([rec('formalizations', 'DEPOSIT_REPORTED')])).toBe('FORMALIZING');
    expect(activityStatus([rec('formalizations', 'OFFICIAL_PROOF_RECORDED')])).toBe('REGISTERED');
  });
});

describe('trust passport', () => {
  it('separates declared, documented, verified and official', () => {
    const p = (r: RecordItem[], d: DocumentItem[]) => Object.fromEntries(trustPassport(r, d).map(i => [i.id, i.level]));
    expect(p([rec('formalizations', 'DRAFT', { idNumber: 'C00', address: 'Cocody' })], [])).toMatchObject({ identity: 'DECLARED', company: 'DECLARED', seat: 'DECLARED' });
    expect(p([rec('formalizations', 'IN_REVIEW')], [doc('Identité')])).toMatchObject({ identity: 'DOCUMENTED', company: 'DOCUMENTED' });
    expect(p([rec('formalizations', 'OFFICIAL_PROOF_RECORDED')], [doc('Identité')])).toMatchObject({ identity: 'VERIFIED', company: 'OFFICIAL' });
  });
});

describe('document legal status', () => {
  it('only a staff-recorded proof is official; drafts and uploads never are', () => {
    const official = officialDocumentIds([rec('formalizations', 'OFFICIAL_PROOF_RECORDED', { officialDocumentId: 'p1' })]);
    expect(documentStatus(doc('Juridique', 'p1'), official)).toBe('OFFICIAL_VERIFIED');
    expect(documentStatus(doc('Formalisation', 'd1'), official)).toBe('SANKOFA_DRAFT');
    expect(documentStatus(doc('Signés', 's1'), official)).toBe('SIGNED');
    expect(documentStatus(doc('Identité', 'i1'), official)).toBe('CLIENT_UPLOAD');
    expect(officialDocumentIds([rec('formalizations', 'DEPOSIT_REPORTED', { officialDocumentId: 'p2' })]).size).toBe(0);
  });
});
