import { describe, expect, it } from 'vitest';
import { awaitingValidation, proofFileError, validationSteps } from '@/one/ledgerQuick';
import type { LedgerEntry } from '@/one/types';

describe('saisie simple des écritures', () => {
  it('le dirigeant valide en un clic : revue puis validation', () => expect(validationSteps('DRAFT', true)).toEqual(['IN_REVIEW', 'APPROVED']));
  it('une écriture déjà en revue : seule la validation reste', () => expect(validationSteps('IN_REVIEW', true)).toEqual(['APPROVED']));
  it('un assistant ne peut que demander la revue', () => {
    expect(validationSteps('DRAFT', false)).toEqual(['IN_REVIEW']);
    expect(validationSteps('IN_REVIEW', false)).toEqual([]);
  });
  it('une écriture validée ne bouge plus', () => expect(validationSteps('APPROVED', true)).toEqual([]));
  it('seules les écritures non validées attendent', () => {
    const e = (status: LedgerEntry['status']) => ({ status } as LedgerEntry);
    expect(awaitingValidation([e('DRAFT'), e('IN_REVIEW'), e('APPROVED')])).toHaveLength(2);
  });
  it('justificatif : photo ou PDF de 5 Mo maximum', () => {
    expect(proofFileError('application/pdf', 1000)).toBe('');
    expect(proofFileError('image/png', 6 * 1024 * 1024)).not.toBe('');
    expect(proofFileError('text/plain', 10)).not.toBe('');
  });
});
