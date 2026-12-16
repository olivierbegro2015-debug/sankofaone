import { describe, expect, it } from 'vitest';
import type { DocumentItem, RecordItem } from '../types';
import { contactError, expressPieces, expressResumeStep, journeyStep, submitBlockers } from './express';

const doc = (id: string, category = 'Identité'): DocumentItem => ({ id, businessId: 'b', name: id, category, mimeType: 'image/jpeg', size: 1, checksum: 'x', version: 1, createdAt: '' });
const rec = (data: RecordItem['data'], status = 'DRAFT'): RecordItem => ({ id: 'r', businessId: 'b', kind: 'formalizations', title: 't', status, createdAt: '', updatedAt: '', data });
const project = { companyName: 'Boutique Awa', activity: 'Commerce', address: 'Cocody', legalForm: 'SARLU' };

describe('dossier express', () => {
  it('only the ID document is mandatory in Côte d’Ivoire; Sankofa prepares the rest', () => {
    const pieces = expressPieces('CI', 'SARLU', {}, []);
    expect(pieces.filter(p => p.status === 'TO_PROVIDE').map(p => p.key)).toEqual(['identityDocumentId']);
    expect(pieces.find(p => p.key === 'constitutionDocumentId')?.status).toBe('SANKOFA');
  });
  it('an EI has no statutes to provide', () => {
    expect(expressPieces('CI', 'EI', {}, []).some(p => p.key === 'constitutionDocumentId')).toBe(false);
  });
  it('a generated Sankofa PDF never counts as the client’s ID document', () => {
    expect(expressPieces('CI', 'SARLU', { identityDocumentId: 'g' }, [doc('g', 'Formalisation')])[0]!.status).toBe('TO_PROVIDE');
    expect(expressPieces('CI', 'SARLU', { identityDocumentId: 'i' }, [doc('i')])[0]!.status).toBe('PROVIDED');
  });
  it('other countries never get the Ivorian list: their verified identity document and acts', () => {
    const pieces = expressPieces('BF', 'SARL', {}, []);
    expect(pieces.map(p => p.key)).toEqual(['identityDocumentId', 'constitutionDocumentId', 'seatDocumentId']);
    expect(pieces[0]!.detail).toBe('CNIB ou passeport');
    expect(pieces[1]!.status).toBe('SANKOFA');
    expect(pieces.some(p => /CIE|SODECI/.test(p.label))).toBe(false);
    expect(expressPieces('SN', 'EI', {}, []).map(p => p.key)).toEqual(['identityDocumentId', 'seatDocumentId']);
  });
  it('domiciliation makes the seat proof prepared by Sankofa', () => {
    expect(expressPieces('CI', 'SARLU', { domiciliationMonths: '6' }, []).find(p => p.key === 'seatDocumentId')?.status).toBe('SANKOFA');
  });
  it('resumes at the first incomplete step', () => {
    expect(expressResumeStep(undefined, [])).toBe(0);
    expect(expressResumeStep(rec({ companyName: 'A' }), [])).toBe(0);
    expect(expressResumeStep(rec(project), [])).toBe(1);
    expect(expressResumeStep(rec({ ...project, manager: 'Awa' }), [])).toBe(2);
    expect(expressResumeStep(rec({ ...project, manager: 'Awa', identityDocumentId: 'i' }), [doc('i')])).toBe(3);
    expect(expressResumeStep(rec(project, 'IN_REVIEW'), [])).toBe(4);
  });
  it('blocks submission without the ID document or with another legal form', () => {
    expect(submitBlockers(rec({ ...project, manager: 'Awa' }), 'SARLU', [])).toEqual(['Ajoute ta CNI ou ton passeport.']);
    expect(submitBlockers(rec({ ...project, manager: 'Awa', identityDocumentId: 'i' }), 'SARL', [doc('i')])).toHaveLength(1);
    expect(submitBlockers(rec({ ...project, manager: 'Awa', identityDocumentId: 'i' }), 'SARLU', [doc('i')])).toEqual([]);
  });
  it('accepts a phone or an e-mail as contact, nothing else', () => {
    expect(contactError('')).toBe('');
    expect(contactError('+225 07 07 07 07 07')).toBe('');
    expect(contactError('awa@exemple.ci')).toBe('');
    expect(contactError('demain')).not.toBe('');
    expect(contactError('1234')).not.toBe('');
  });
  it('the 4-step journey counts like « Mon suivi » and is complete only with the official proof', () => {
    expect(journeyStep(undefined, [])).toBe(0);
    expect(journeyStep(rec(project), [])).toBe(0);
    expect(journeyStep(rec(project, 'IN_REVIEW'), [])).toBe(1);
    expect(journeyStep(rec(project, 'APPROVED'), [])).toBe(2);
    expect(journeyStep(rec(project, 'DEPOSIT_REPORTED'), [])).toBe(3);
    expect(journeyStep(rec(project, 'OFFICIAL_PROOF_RECORDED'), [])).toBe(4);
  });
  it('offers the optional birth extract in Côte d’Ivoire only, and counts it once linked', () => {
    expect(expressPieces('CI', 'SARLU', {}, []).find(p => p.key === 'birthExtractDocumentId')).toMatchObject({ status: 'SANKOFA', uploadable: true });
    expect(expressPieces('CI', 'EI', { birthExtractDocumentId: 'b' }, [doc('b')]).find(p => p.key === 'birthExtractDocumentId')?.status).toBe('PROVIDED');
    expect(expressPieces('SN', 'EI', {}, []).some(p => p.key === 'birthExtractDocumentId')).toBe(false);
    expect(submitBlockers(rec({ ...project, manager: 'Awa', contact: '+2250700000000', identityDocumentId: 'i' }), 'SARLU', [doc('i')])).toEqual([]);
  });
});
