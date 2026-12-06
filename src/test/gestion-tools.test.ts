import { describe, expect, it } from 'vitest';
import { cnpsCi, compareOffers, itsCi, parseLines, reconcile } from '@/one/gestionTools';
describe('outils de gestion', () => {
  it('rapprochement : même montant à ±3 jours', () => {
    const r = reconcile(parseLines('02/03/2026;15000;Orange Money\n10/03/2026;5000;frais'), parseLines('2026-03-01;15000;vente'));
    expect(r.matched).toHaveLength(1); expect(r.onlyStatement).toHaveLength(1); expect(r.onlyBooks).toHaveLength(0);
  });
  it('rapprochement : au-delà de 3 jours, pas de lien', () => expect(reconcile(parseLines('10/03/2026;15000;x'), parseLines('01/03/2026;15000;y')).matched).toHaveLength(0));
  it('ITS : 75 000 = 0', () => expect(itsCi(75000).net).toBe(0));
  it('ITS : 300 000, 1 part = 26 400 + 12 600 = 39 000', () => expect(itsCi(300000, 1).net).toBe(39000));
  it('ITS : 300 000, 2 parts = 39 000 − 11 000', () => expect(itsCi(300000, 2).net).toBe(28000));
  it('CNPS salarié : 6,3 % retraite', () => expect(cnpsCi(100000).employee).toBe(6300));
  it('CNPS : base jamais inférieure au SMIG (75 000)', () => { expect(cnpsCi(50000).employee).toBe(4725); expect(cnpsCi(0).employee).toBe(0); });
  it('ITS : 300 000 bruts, 1 part = 39 000 ; 3 parts = 17 000', () => { expect(itsCi(300000, 1).net).toBe(39000); expect(itsCi(300000, 3).net).toBe(17000); });
  it('comparateur : offre la moins chère en premier', () => {
    const r = compareOffers([{ name: 'A', amount: 1e6, ratePct: 15, months: 12, fees: 0 }, { name: 'B', amount: 1e6, ratePct: 12, months: 12, fees: 10000 }]);
    expect(r[0]!.name).toBe('B');
  });
});
