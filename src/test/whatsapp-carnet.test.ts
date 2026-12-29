import { describe, expect, it } from 'vitest';
import { carnetAnswer, carnetInput, leavesCarnet, menuText, parseAmount, parseDue, readWaCarnet, startCarnetData, WA_CARNET_KEY, type WaCarnet } from '@/one/whatsappCarnet';
import { cashierOpError } from '@/one/cashier';
import { inputError } from '@/one/carnet';
import { withoutCodes } from '@/one/whatsappInbox.server';

const TODAY = '2026-12-29';
const B = { id: 'b1', name: 'Awa Couture', currency: 'XOF', cashier: false };
const run = (answers: string[], cashier = false) => {
  let d: WaCarnet = startCarnetData('u1', '11111111-1111-4111-8111-111111111111', TODAY, 0, [{ ...B, cashier }]);
  let reply = '', pin: string | undefined;
  for (const [i, a] of answers.entries()) { const r = carnetAnswer(d, a, 'fr', [], 0, `id-${i}-abcdefgh`); if (!r.data) return { d: null, reply: r.reply, pin }; d = r.data; reply = r.reply; pin = r.pin; }
  return { d, reply, pin };
};

describe('carnet par WhatsApp', () => {
  it('vente à crédit partiel : mêmes montants que sur le site, rien sans le code secret', () => {
    const r = run(['1', '85 000', '3', '60000', '0', 'Awa ESSAI', '1']);
    expect(r.pin).toBeUndefined();
    expect(r.reply).toContain('code secret');
    expect(r.reply).toContain('25 000 FCFA');
    const input = carnetInput(r.d!);
    expect(input).toMatchObject({ kind: 'SALE', opDate: TODAY, amount: 85000, received: { CASH: 60000, MOBILE: 0, BANK: 0 }, customer: 'Awa ESSAI', dueDate: '2027-01-05' });
    expect(inputError(input, TODAY)).toBeNull();
    // « oui » ou « confirmer » n'enregistre rien : seul le code à six chiffres part vers le serveur.
    expect(carnetAnswer(r.d!, 'oui', 'fr', [], 0, 'x').pin).toBeUndefined();
    expect(carnetAnswer(r.d!, '482913', 'fr', [], 0, 'x').pin).toBe('482913');
  });
  it('la référence ne change pas tant que l’opération attend : un renvoi du code ne compte pas deux fois', () => {
    const r = run(['2', '2000', '1']);
    const first = carnetAnswer(r.d!, '482913', 'fr', [], 1, 'other');
    expect(carnetInput(first.data!).clientRef).toBe(carnetInput(r.d!).clientRef);
    expect(carnetInput(carnetAnswer(r.d!, '0', 'fr', [], 1, 'next-ref-123').data!).clientRef).toBe('wa-next-ref-123');
  });
  it('le caissier n’a ni banque, ni autres mouvements, ni annulation ; ses opérations respectent ses limites', () => {
    const menu = run([], true);
    expect(menuText(menu.d!, 'fr')).not.toContain('Autre mouvement');
    expect(menuText(menu.d!, 'fr')).not.toContain('Annuler une erreur');
    expect(run(['6'], true).d!.step).toBe('menu');
    expect(run(['7'], true).d!.step).toBe('menu');
    expect(run(['1', '5000', '5'], true).d!.step).toBe('paid');
    expect(run(['2', '500'], true).reply).not.toContain('Banque');
    expect(cashierOpError(carnetInput(run(['1', '5000', '1'], true).d!), TODAY, '2026-12-30')).toBeNull();
  });
  it('transfert, argent de départ et clôture (zéro compté admis)', () => {
    const transfer = run(['6', '4', '10000', '1', '1']);
    expect(carnetInput(transfer.d!)).toMatchObject({ kind: 'TRANSFER', account: 'CASH', toAccount: 'MOBILE' });
    expect(carnetInput(run(['6', '1', '50000', '1']).d!)).toMatchObject({ kind: 'OPENING', account: 'CASH', amount: 50000 });
    expect(carnetInput(run(['5', '0']).d!)).toMatchObject({ kind: 'CLOSE', amount: 0 });
  });
  it('montants et dates sans ambiguïté', () => {
    expect([parseAmount('5000'), parseAmount('5 000'), parseAmount('5.000 FCFA'), parseAmount('5,5'), parseAmount('5.5'), parseAmount('-3')]).toEqual([5000, 5000, 5000, null, null, null]);
    expect(parseDue('15/01', TODAY)).toBe('2027-01-15');
    expect(parseDue('31/02', TODAY)).toBeNull();
    expect(parseDue('2026-12-01', TODAY)).toBeNull();
  });
  it('MENU ou un autre service quitte le carnet ; un nom de client reste un nom ; une saisie d’un autre compte est ignorée', () => {
    expect(leavesCarnet('MENU', { step: 'code' })).toBe(true);
    expect(leavesCarnet('FACTURE', { step: 'menu' })).toBe(true);
    expect(leavesCarnet('Stock', { step: 'customer' })).toBe(false);
    expect(leavesCarnet('1', { step: 'menu' })).toBe(false);
    const d = startCarnetData('u1', 'id', TODAY, 0, [B]);
    expect(readWaCarnet({ [WA_CARNET_KEY]: JSON.stringify(d) }, 'u2', 0)).toBeNull();
    expect(readWaCarnet({ [WA_CARNET_KEY]: JSON.stringify(d) }, 'u1', d.expiresAt + 1)).toBeNull();
  });
  it('le code secret n’est pas conservé dans les messages reçus une fois traités', () => {
    expect(withoutCodes({ entry: [{ messages: [{ text: { body: '482913' } }, { text: { body: 'CARNET' } }] }] })).toEqual({ entry: [{ messages: [{ text: { body: '[code masqué]' } }, { text: { body: 'CARNET' } }] }] });
  });
});
