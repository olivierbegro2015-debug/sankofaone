import { describe, expect, it } from 'vitest';
import { acceptanceSlotError, appointmentError, canAccept } from './appointments';

const now = Date.parse('2026-11-05T10:00:00Z');
const base = { profession: 'avocat', topic: 'Revue de mes statuts', mode: 'visio', slots: ['2026-11-06T09:00:00Z'] };
describe('rendez-vous expert', () => {
  it('accepte une demande valide', () => expect(appointmentError(base, now)).toBeNull());
  it('refuse un créneau à moins de 2 h', () => expect(appointmentError({ ...base, slots: ['2026-11-05T11:00:00Z'] }, now)).toMatch(/2 h/));
  it('refuse au-delà de 60 jours', () => expect(appointmentError({ ...base, slots: ['2027-02-01T09:00:00Z'] }, now)).toMatch(/60/));
  it('limite à 3 créneaux', () => expect(appointmentError({ ...base, slots: Array(4).fill('2026-11-06T09:00:00Z') }, now)).toMatch(/1 à 3/));
  it('refuse une marketplace comme expert', () => expect(appointmentError({ ...base, profession: 'marketplace' }, now)).toMatch(/expert/));
  const appt = { status: 'REQUESTED', profession: 'avocat', country: 'CI' };
  it('partenaire validé même pays et profession peut accepter', () => expect(canAccept({ status: 'APPROVED', profession: 'avocat', country: 'CI' }, appt)).toBe(true));
  it('autre pays ne peut pas accepter', () => expect(canAccept({ status: 'APPROVED', profession: 'avocat', country: 'SN' }, appt)).toBe(false));
  it('demande déjà confirmée non acceptable', () => expect(canAccept({ status: 'APPROVED', profession: 'avocat', country: 'CI' }, { ...appt, status: 'CONFIRMED' })).toBe(false));
  it('refuse à la confirmation un créneau proposé devenu passé', () => {
    expect(acceptanceSlotError(base.slots[0] ?? '', base.slots, Date.parse('2026-11-06T09:00:00Z'))).not.toBeNull();
  });
  it('accepte un créneau toujours futur même à moins de 2 h de la confirmation', () => {
    expect(acceptanceSlotError(base.slots[0] ?? '', base.slots, Date.parse('2026-11-06T08:00:00Z'))).toBeNull();
  });
  it('refuse un créneau qui ne figurait pas dans la demande', () => {
    expect(acceptanceSlotError('2026-11-07T09:00:00Z', base.slots, now)).not.toBeNull();
  });
});

import { bookingFee } from './payments';
describe('frais de réservation Sankofa', () => {
  it('10 % de 50 000 FCFA = 5 000 FCFA', () => expect(bookingFee(50000)).toBe(5000));
  it('arrondi au franc supérieur', () => expect(bookingFee(12345)).toBe(1235));
  it('aucun frais sans honoraires', () => { expect(bookingFee(null)).toBeNull(); expect(bookingFee(0)).toBeNull(); });
});
