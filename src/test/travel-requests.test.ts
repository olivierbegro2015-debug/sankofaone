import { describe, expect, it } from 'vitest';
import { canAccept, canCancel, canQuote, canTicket, ticketReferenceError, travelQuoteError, travelRequestError } from '@/one/travel';
import { KIND_MODULE } from '@/one/payments';

const today = '2026-11-14';
const ok = { origin: 'Abidjan', destination: 'Dakar', departDate: '2026-12-01', returnDate: '2026-12-05', travelers: 2, travelerNames: 'Awa KONÉ, Yao N’GUESSAN', cabin: 'ECONOMY', flexible: false, purpose: 'Salon professionnel à Dakar' };
const agency = { status: 'APPROVED', profession: 'agence_voyage', country: 'CI' };

describe('billets d’avion pour une mission', () => {
  it('fait partie du module Gérer (abonnement TPE ou PME)', () => { expect(KIND_MODULE['travel']).toBe('manage'); });
  it('accepte une demande complète', () => { expect(travelRequestError(ok, today)).toBeNull(); });
  it('refuse un départ dans le passé ou au-delà de 12 mois', () => {
    expect(travelRequestError({ ...ok, departDate: '2026-11-13', returnDate: '' }, today)).toMatch(/départ/);
    expect(travelRequestError({ ...ok, departDate: '2027-11-15', returnDate: '' }, today)).toMatch(/12 prochains mois/);
  });
  it('refuse un retour avant le départ et plus de 9 voyageurs', () => {
    expect(travelRequestError({ ...ok, returnDate: '2026-11-30' }, today)).toMatch(/retour/);
    expect(travelRequestError({ ...ok, travelers: 10 }, today)).toMatch(/entre 1 et 9/);
  });
  it('exige les noms des voyageurs et l’objet de la mission', () => {
    expect(travelRequestError({ ...ok, travelerNames: '' }, today)).toMatch(/passeport/);
    expect(travelRequestError({ ...ok, purpose: 'ok' }, today)).toMatch(/mission/);
  });
  it('seule une agence de voyages validée du même pays répond à une demande ouverte', () => {
    const open = { status: 'REQUESTED' as const, country: 'CI', agency_user_id: null, quote_valid_until: null };
    expect(canQuote(agency, open, 'a1')).toBe(true);
    expect(canQuote({ ...agency, country: 'SN' }, open, 'a1')).toBe(false);
    expect(canQuote({ ...agency, profession: 'avocat' }, open, 'a1')).toBe(false);
    expect(canQuote({ ...agency, status: 'PENDING' }, open, 'a1')).toBe(false);
    const quoted = { ...open, status: 'QUOTED' as const, agency_user_id: 'a1', quote_valid_until: '2026-11-20' };
    expect(canQuote(agency, quoted, 'a1')).toBe(true);
    expect(canQuote(agency, quoted, 'a2')).toBe(false);
  });
  it('un devis expiré ne peut pas être accepté ; le billet n’est indiqué qu’après acceptation', () => {
    const quoted = { status: 'QUOTED' as const, country: 'CI', agency_user_id: 'a1', quote_valid_until: '2026-11-13' };
    expect(canAccept(quoted, today)).toBe(false);
    expect(canAccept({ ...quoted, quote_valid_until: today }, today)).toBe(true);
    expect(canTicket(quoted, 'a1')).toBe(false);
    expect(canTicket({ ...quoted, status: 'ACCEPTED' }, 'a1')).toBe(true);
    expect(canTicket({ ...quoted, status: 'ACCEPTED' }, 'a2')).toBe(false);
    expect(canCancel({ ...quoted, status: 'TICKETED' })).toBe(false);
  });
  it('contrôle le devis et la référence du billet', () => {
    expect(travelQuoteError({ amount: 450000, currency: 'XOF', validUntil: '2026-11-20' }, today, '2026-12-01')).toBeNull();
    expect(travelQuoteError({ amount: 450000, currency: 'XOF', validUntil: '2026-12-02' }, today, '2026-12-01')).toMatch(/départ/);
    expect(travelQuoteError({ amount: 0, currency: 'XOF', validUntil: '2026-11-20' }, today, '2026-12-01')).toMatch(/prix/);
    expect(ticketReferenceError('X7K2PQ')).toBeNull();
    expect(ticketReferenceError('')).not.toBeNull();
  });
});
