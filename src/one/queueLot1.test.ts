import { describe, expect, it } from 'vitest';
import { datePreset, parseQueueQuery, queuePage, type QueueLight } from './operatorQueue';

const ref = (id: string) => `SNK-${id}`;
const item = (id: string, status: string, updatedAt: string, extra: Partial<QueueLight> = {}): QueueLight =>
  ({ id, kind: 'formalizations', status, updatedAt, data: {}, title: `Dossier ${id}`, businessName: `Entreprise ${id}`, business: { country: 'CI' }, ...extra });
const items = [
  item('a', 'IN_REVIEW', '2026-11-18T08:00:00Z'),
  item('b', 'DRAFT', '2026-11-17T08:00:00Z', { businessId: 'biz-b' }),
  item('c', 'OFFICIAL_PROOF_RECORDED', '2026-10-01T08:00:00Z'),
];
const q = (o: Record<string, unknown>) => parseQueueQuery({ page: 1, ...o });

describe('Lot 1 back-office : retrouver un dossier', () => {
  it('les brouillons ne comptent ni dans les compteurs ni dans « en cours »', () => {
    const r = queuePage(items, q({}), ref);
    expect(r.active).toBe(1);
    expect(r.drafts).toBe(1);
    expect(r.ids).toEqual(['a']);
  });
  it('le filtre « Brouillons » montre seulement les brouillons', () => { expect(queuePage(items, q({ filter: 'DRAFTS' }), ref).ids).toEqual(['b']); });
  it('une recherche couvre brouillons et dossiers finalisés', () => { expect(queuePage(items, q({ search: 'Entreprise' }), ref).ids).toEqual(['a', 'b', 'c']); });
  it('recherche par client : entreprise trouvée par nom ou téléphone', () => {
    expect(queuePage(items, q({ search: '0701' }), ref, Date.now(), new Set(['biz-b'])).ids).toEqual(['b']);
  });
  it('période : bornes incluses', () => {
    expect(queuePage(items, q({ search: 'Dossier', from: '2026-11-17', to: '2026-11-17' }), ref).ids).toEqual(['b']);
    expect(queuePage(items, q({ from: '2026-11-18', to: '2026-11-18' }), ref).ids).toEqual(['a']);
  });
  it('dates invalides ignorées, dates inversées remises dans l’ordre', () => {
    expect(q({ from: '2026-02-30', to: 'x' })).toMatchObject({ from: null, to: null });
    expect(q({ from: '2026-11-18', to: '2026-11-01' })).toMatchObject({ from: '2026-11-01', to: '2026-11-18' });
  });
  it('préréglages : aujourd’hui, 7 jours, 30 jours', () => {
    const now = Date.parse('2026-11-18T12:00:00Z');
    expect(datePreset('today', now)).toEqual({ from: '2026-11-18', to: '2026-11-18' });
    expect(datePreset('7d', now)).toEqual({ from: '2026-11-12', to: '2026-11-18' });
    expect(datePreset('30d', now)).toEqual({ from: '2026-10-20', to: '2026-11-18' });
  });
});
