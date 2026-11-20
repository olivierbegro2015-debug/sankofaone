import { describe, expect, it } from 'vitest';
import { paymentAlert, staffAlertFor, staffRecipients } from '@/one/staffAlerts';

const staff = [
  { userId: 'olivier', scopes: ['ALL'] },
  { userId: 'admin-ci', scopes: ['CI'] },
  { userId: 'admin-sn', scopes: ['SN'] },
];

describe('alertes back-office', () => {
  it('un dossier de création ouvert alerte l’équipe', () => expect(staffAlertFor('FORMALIZATIONS_CREATED')?.title).toBe('Nouveau dossier de création ouvert'));
  it('un dossier déposé est prioritaire', () => expect(staffAlertFor('FORMALIZATIONS_IN_REVIEW')?.priority).toBe('HIGH'));
  it('les actions de l’équipe elle-même n’alertent pas', () => expect(staffAlertFor('DOCUMENT_REVIEWED_BY_STAFF')).toBeNull());
  it('un paiement confirmé est prioritaire', () => expect(paymentAlert('PME').priority).toBe('HIGH'));
  it('un admin global reçoit tous les pays, un admin pays seulement le sien', () => {
    expect(staffRecipients(staff, 'CI')).toEqual(['olivier', 'admin-ci']);
    expect(staffRecipients(staff, 'SN')).toEqual(['olivier', 'admin-sn']);
  });
  it('sans pays connu, seul l’admin global est alerté', () => expect(staffRecipients(staff, null)).toEqual(['olivier']));
});
