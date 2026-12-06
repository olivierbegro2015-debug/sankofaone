import { describe, it, expect } from 'vitest';
import { transactionTurn } from '@/one/whatsappTransaction';
import { readPnri, PNRI_KEY } from '@/one/whatsappPnri';
import type { BotState } from '@/one/whatsappBot';

const base = 'https://www.sankofaone.com';
const run = (inputs: string[], country = 'CI') => {
  let state = { step: 'menu', country, answers: {} } as unknown as BotState; const out: string[][] = [];
  for (const i of inputs) { const t = transactionTurn(state, i, base); state = t.state; out.push(t.replies); }
  return { state, out };
};

describe('Parcours PNRI dans WhatsApp (CI)', () => {
  it('inscription puis étape 1 : excédent du jour 25 000 − 18 000 = 7 000', () => {
    const { state, out } = run(['PNRI', 'Awa', 'vente de pagnes', 'Yopougon', '25000', '18000']);
    expect(out.at(-1)!.join('')).toContain('7 000 FCFA');
    const d = readPnri(state.answers[PNRI_KEY]);
    expect(d?.name).toBe('Awa'); expect(d?.done).toContain(1);
  });
  it('étape 6 : lot 12 000 / 10 pièces / 1 500 → 1 200 coût, 300 gagnés', () => {
    const { out } = run(['PNRI', 'Awa', 'pagnes', 'Abobo', 'ETAPE 6', '12000', '10', '1500']);
    expect(out.at(-1)!.join('')).toContain('1 200 FCFA'); expect(out.at(-1)!.join('')).toContain('300 FCFA');
  });
  it('étape 4 : refuser mène à e-Entreprenant', () => {
    const { out } = run(['PNRI', 'Awa', 'pagnes', 'Abobo', 'ETAPE 4', '2']);
    expect(out.at(-1)!.join('')).toContain('https://pde.ci/');
  });
  it('MENU met en pause, PNRI reprend avec le suivi', () => {
    const { state, out } = run(['PNRI', 'Awa', 'pagnes', 'Abobo', 'SUIVANT', 'MENU', 'PNRI']);
    expect(out.at(-1)!.join('')).toContain('On reprend');
    expect(out.at(-1)!.join('')).toContain('Étape 1/9');
    expect(readPnri(state.answers[PNRI_KEY])?.paused).toBe(false);
  });
  it('hors Côte d’Ivoire, aucun parcours PNRI', () => {
    const { state } = run(['PNRI'], 'SN');
    expect(state.answers[PNRI_KEY]).toBeUndefined();
  });
});
