import { describe, it, expect } from 'vitest';
import { companyNameKey, runPrecheck } from '@/one/v52/precheck';
import type { RecordItem } from '@/one/types';

const record = { id: 'r1', kind: 'formalizations', status: 'DRAFT', title: 'x', revision: 0, data: { companyName: 'Kofi Services', legalForm: 'SARL' } } as unknown as RecordItem;
const ids = (dup?: { sameNameElsewhere: number; otherOpenDossiers: number }) =>
  runPrecheck({ record, businessLegalForm: 'SARL', country: 'CI', documents: [], ...(dup ? { duplicates: dup } : {}) }).anomalies.map(a => a.ruleId);

describe('contrôle des doublons avant transmission', () => {
  it('même nom malgré la forme, les accents et la ponctuation', () => {
    expect(companyNameKey('KOFI SERVICES SARL')).toBe(companyNameKey('Kofi-Services, S.A.R.L'.replace(/\./g, '')));
    expect(companyNameKey('Société Akwaba')).toBe(companyNameKey('AKWABA'));
  });
  it('un nom proche ou un autre dossier en cours est signalé à l’équipe, sans bloquer', () => {
    const r = runPrecheck({ record, businessLegalForm: 'SARL', country: 'CI', documents: [], duplicates: { sameNameElsewhere: 1, otherOpenDossiers: 1 } });
    expect(r.anomalies.filter(a => a.ruleId.startsWith('PC-DUP')).map(a => [a.ruleId, a.severity, a.zone])).toEqual([['PC-DUP-NAME', 'MAJOR', 'MANUAL'], ['PC-DUP-DOSSIER', 'MAJOR', 'MANUAL']]);
    expect(r.state).not.toBe('BLOCKED');
  });
  it('aucun signal, aucune alerte de doublon', () => {
    expect(ids({ sameNameElsewhere: 0, otherOpenDossiers: 0 }).some(i => i.startsWith('PC-DUP'))).toBe(false);
    expect(ids().some(i => i.startsWith('PC-DUP'))).toBe(false);
  });
});
