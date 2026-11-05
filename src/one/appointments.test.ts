import { describe, expect, it } from 'vitest';
import { appointmentError, canAccept } from './appointments';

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
});
