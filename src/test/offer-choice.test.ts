import { describe, expect, it } from 'vitest';
import { captureOfferChoice, forgetOfferChoice, offerProduct, offerSignupHref, readOfferChoice, saveOfferChoice } from '@/one/offerChoice';
import { PAYABLE } from '@/one/payments';

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
};

describe('choix « Au mois » ou « À l’année » jusqu’au paiement', () => {
  it('au mois est le premier choix quand rien n’a été demandé', () => {
    const store = memory();
    expect(captureOfferChoice('?mode=signup&offre=TPE', store)?.period).toBe('monthly');
  });

  it('« À l’année » reste sélectionné après l’inscription, même si l’adresse ne le dit plus', () => {
    const store = memory();
    captureOfferChoice(offerSignupHref('PME', 'annual').slice(1), store);
    expect(readOfferChoice(store)).toEqual({ tier: 'PME', period: 'annual', open: true });
    captureOfferChoice('?offre=PME', store);
    expect(readOfferChoice(store)?.period).toBe('annual');
  });

  it('un retour à « Au mois » remplace l’ancien choix annuel', () => {
    const store = memory();
    captureOfferChoice('?offre=TPE&periode=an', store);
    captureOfferChoice('?offre=TPE&periode=mois', store);
    expect(readOfferChoice(store)?.period).toBe('monthly');
  });

  it('le bon tarif suit la durée choisie', () => {
    expect(PAYABLE[offerProduct('TPE', 'monthly')].amount).toBe(5_000);
    expect(PAYABLE[offerProduct('TPE', 'annual')].amount).toBe(50_000);
    expect(PAYABLE[offerProduct('PME', 'monthly')].amount).toBe(15_000);
    expect(PAYABLE[offerProduct('PME', 'annual')].amount).toBe(150_000);
  });

  it('le choix est oublié après trois jours, après paiement, et ignore une offre inconnue', () => {
    const store = memory();
    saveOfferChoice({ tier: 'TPE', period: 'annual', open: false }, store, 0);
    expect(readOfferChoice(store, 4 * 24 * 3600 * 1000)).toBeNull();
    saveOfferChoice({ tier: 'TPE', period: 'annual', open: false }, store);
    forgetOfferChoice(store);
    expect(readOfferChoice(store)).toBeNull();
    expect(captureOfferChoice('?offre=ENTERPRISE&periode=an', store)).toBeNull();
  });
});
