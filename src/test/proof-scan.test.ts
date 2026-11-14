import { describe, expect, it } from 'vitest';
import { autoRecordable, nameSimilarity, parseProofOcr, proofChecks, referenceFormatOk, teamRecheckRequired, doubtReasons, type ProofContext, type ProofOcr } from '@/one/proofScan';

const ocr: ProofOcr = { documentKind: 'RCCM', reference: 'CI-ABJ-03-2024-B13-01234', companyName: 'KOFFI TRANSPORT SARL', legalForm: 'SARL', issueDate: '2026-11-10', authority: 'Tribunal de commerce d’Abidjan', country: 'CI', readable: true, officialMarks: true, tamperSigns: false, specimenSigns: false, confidence: 0.95 };
const ctx: ProofContext = { flow: 'CREATION', country: 'CI', businessName: 'Koffi Transport', depositDate: '2026-11-05', referenceUsedElsewhere: false, today: '2026-11-14' };
const failed = (o: ProofOcr, c: ProofContext) => proofChecks(o, c).filter(x => !x.ok).map(x => x.key);

describe('automatic official proof checks', () => {
  it('records automatically when every check passes', () => { expect(autoRecordable(proofChecks(ocr, ctx))).toBe(true); });
  it('refuses a proof issued before the deposit', () => { expect(failed({ ...ocr, issueDate: '2026-11-01' }, ctx)).toEqual(['date']); });
  it('refuses a future date', () => { expect(failed({ ...ocr, issueDate: '2026-12-01' }, ctx)).toEqual(['date']); });
  it('refuses another company name', () => { expect(failed({ ...ocr, companyName: 'BAMBA COMMERCE' }, ctx)).toEqual(['name']); });
  it('refuses a specimen or test copy', () => { expect(failed({ ...ocr, specimenSigns: true }, ctx)).toEqual(['specimen']); });
  it('refuses signs of editing or missing stamp', () => { expect(failed({ ...ocr, tamperSigns: true, officialMarks: false }, ctx)).toEqual(['marks', 'tamper']); });
  it('refuses a reading below 85 % confidence', () => { expect(failed({ ...ocr, confidence: 0.84 }, ctx)).toEqual(['confidence']); });
  it('refuses a number already used by another company', () => { expect(failed(ocr, { ...ctx, referenceUsedElsewhere: true })).toEqual(['unique']); });
  it('refuses a document from another country', () => { expect(failed({ ...ocr, country: 'SN' }, ctx)).toContain('country'); });
  it('requires the claimed number and no dispute for an existing company', () => {
    expect(autoRecordable(proofChecks(ocr, { ...ctx, flow: 'CLAIM', claimedReference: 'ci abj 03 2024 b13 01234' }))).toBe(true);
    expect(failed(ocr, { ...ctx, flow: 'CLAIM', claimedReference: 'CI-ABJ-2024-B-99999' })).toEqual(['claimed']);
    expect(failed(ocr, { ...ctx, flow: 'CLAIM', claimedReference: ocr.reference, conflict: true })).toEqual(['dispute']);
  });
  it('accepts old and new RCCM formats only for the business country', () => {
    expect(referenceFormatOk('CI-ABJ-2017-B-12345', 'RCCM', 'CI')).toBe(true);
    expect(referenceFormatOk('RCCM N° SN-DKR-2024-B-1234', 'RCCM', 'SN')).toBe(true);
    expect(referenceFormatOk('CI-ABJ-2017-B-12345', 'RCCM', 'SN')).toBe(false);
    expect(referenceFormatOk('12345', 'RCCM', 'CI')).toBe(false);
  });
  it('treats unreadable or malformed AI answers as failing', () => {
    const p = parseProofOcr('pas de json');
    expect(p.readable).toBe(false); expect(p.tamperSigns).toBe(true); expect(autoRecordable(proofChecks(p, ctx))).toBe(false);
  });
  it('compares names without legal-form words or accents', () => { expect(nameSimilarity('Établissements Koffi SARL', 'ETS KOFFI')).toBe(1); });
  it('sends every automatically recorded proof to the team for a re-check', () => { expect(teamRecheckRequired()).toBe(true); });
  it('lists the failed checks of a doubtful proof', () => {
    expect(doubtReasons([{ key: 'a', label: 'Pièce lisible', ok: true }, { key: 'b', label: 'Ni spécimen, ni copie de test', ok: false }])).toEqual(['Ni spécimen, ni copie de test']);
  });
});
