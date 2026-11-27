import { describe, expect, it } from 'vitest';
import { canDownloadStatements, certificationError } from '@/one/efCertification';
describe('états financiers certifiés avant impression (Olivier, 27 nov.)', () => {
  it('le client ne télécharge pas avant certification', () => { expect(canDownloadStatements({ staff: false, certified: false })).toBe(false); });
  it('le client télécharge après certification', () => { expect(canDownloadStatements({ staff: false, certified: true })).toBe(true); });
  it('la certification exige expert, numéro d’Ordre et date passée', () => {
    expect(certificationError({ expertName: '', orderNumber: 'CI-123', certifiedOn: '2026-11-20' }, '2026-11-27')).not.toBeNull();
    expect(certificationError({ expertName: 'Jean Kouadio', orderNumber: '', certifiedOn: '2026-11-20' }, '2026-11-27')).not.toBeNull();
    expect(certificationError({ expertName: 'Jean Kouadio', orderNumber: 'CI-123', certifiedOn: '2026-12-01' }, '2026-11-27')).not.toBeNull();
    expect(certificationError({ expertName: 'Jean Kouadio', orderNumber: 'CI-123', certifiedOn: '2026-11-20' }, '2026-11-27')).toBeNull();
  });
});
