import { describe, expect, it } from 'vitest';
import { groupNotes } from '@/one/noteGroups';
import { stockRunoutDays } from '@/one/businessTools';

describe('ECH-04 · rappels identiques regroupés', () => {
  it('compte une fois les rappels identiques et garde la date la plus récente', () => {
    const g = groupNotes([
      { id: 'a', title: 'Déclaration de TVA', body: 'À préparer', createdAt: '2026-12-18T08:00:00Z' },
      { id: 'b', title: 'Déclaration de TVA ', body: 'à préparer', createdAt: '2026-12-20T08:00:00Z' },
      { id: 'c', title: 'Facture en retard', body: 'Client Awa', createdAt: '2026-12-19T08:00:00Z' },
    ]);
    expect(g).toHaveLength(2);
    expect(g[0]).toMatchObject({ id: 'b', count: 2, latest: '2026-12-20T08:00:00Z' });
    expect(g[1]).toMatchObject({ id: 'c', count: 1 });
  });
});

describe('STO-05 · délai de rupture', () => {
  it('30 unités à 3 par jour ≈ 10 jours ; sans sorties connues, aucune prévision', () => {
    expect(stockRunoutDays(30, 3)).toBe(10);
    expect(stockRunoutDays(30, 0)).toBeNull();
    expect(stockRunoutDays(30, Number(''))).toBeNull();
    expect(stockRunoutDays(2, 3)).toBe(0);
  });
});

describe('DEV-04 · prochaine action par prospect', () => {
  it('en retard d’abord, puis la plus proche, sans date en dernier ; gagnés et perdus exclus', async () => {
    const { prospectActions } = await import('@/one/businessTools');
    const row = (id: string, stage: string, nextAction?: string) => ({ id, title: id, status: 'OPEN', data: { entryType: 'PROSPECT', name: id, crmStage: stage, ...(nextAction ? { nextAction } : {}) } });
    const list = prospectActions([row('Awa', 'NEW'), row('Koffi', 'QUOTE', '2026-12-23'), row('Mariam', 'NEW', '2026-12-18'), row('Gagné', 'WON', '2026-12-19')], '2026-12-20');
    expect(list.map(x => x.name)).toEqual(['Mariam', 'Koffi', 'Awa']);
    expect(list[0]).toMatchObject({ days: -2, action: 'Relancer maintenant : la date est passée' });
    expect(list[1]).toMatchObject({ days: 3, action: 'Relancer pour le devis' });
    expect(list[2]).toMatchObject({ days: null, action: 'Choisir une date de relance' });
  });
});
