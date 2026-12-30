import { describe, expect, it } from 'vitest';
import { activationKpis, realActions, type ActivationBusiness, type Kpi } from '@/one/v53/kpis';

const NOW = Date.parse('2026-12-30T12:00:00Z');
const DAY = 86_400_000;
const at = (base: string, days: number) => new Date(Date.parse(base) + days * DAY).toISOString();
const biz = (id: string, created: string, channel = 'web', is_test = false): ActivationBusiness => ({ id, created_at: created, onboarding_channel: channel, is_test });
const get = (rows: Kpi[], id: string) => rows.find(k => k.id === id)!;

describe('KPI-02 / KPI-03 du cahier du 17 décembre', () => {
  it('54 entreprises activées sur 90 observables = 60 % (exemple du cahier)', () => {
    const list = Array.from({ length: 90 }, (_, i) => biz(`b${i}`, '2026-11-01T08:00:00Z'));
    const actions = list.slice(0, 54).map(b => ({ business_id: b.id, at: at(b.created_at, 0.5) }));
    // Created less than 24 h ago and test accounts are not observable.
    list.push(biz('new', at('2026-12-30T00:00:00Z', 0)), biz('test', '2026-11-01T08:00:00Z', 'web', true));
    const k = get(activationKpis(list, actions, NOW), 'activation_24h');
    expect([k.numerator, k.denominator, k.value]).toEqual([54, 90, 60]);
  });

  it('retour compté seulement entre le 22e et le 28e jour, sur 28 jours de recul', () => {
    const created = '2026-11-01T08:00:00Z';
    const list = [1, 2, 3, 4, 5].map(i => biz(`r${i}`, created)).concat(biz('recent', '2026-12-10T08:00:00Z'));
    const actions = [...list.map(b => ({ business_id: b.id, at: at(b.created_at, 0.2) })),
      { business_id: 'r1', at: at(created, 22) }, { business_id: 'r2', at: at(created, 28.9) },
      { business_id: 'r3', at: at(created, 21.9) }, { business_id: 'r4', at: at(created, 29) }];
    const k = get(activationKpis(list, actions, NOW), 'retention_j22_j28');
    expect([k.numerator, k.denominator, k.value]).toEqual([2, 5, 40]);
  });

  it('brouillons, soldes d’ouverture, opérations annulées et corrections ne sont pas des actions', () => {
    const a = realActions({
      carnet: [
        { id: 'o1', business_id: 'x', kind: 'OPENING', recorded_at: 't', cancels_id: null },
        { id: 'o2', business_id: 'x', kind: 'SALE', recorded_at: 't', cancels_id: null },
        { id: 'o3', business_id: 'x', kind: 'CANCEL', recorded_at: 't', cancels_id: 'o2' },
        { id: 'o4', business_id: 'x', kind: 'EXPENSE', recorded_at: 'kept', cancels_id: null },
      ],
      book: [{ business_id: 'x', recorded_at: 'fix', corrects_id: 'e1' }],
      audit: [
        { business_id: 'x', action: 'BUSINESS_CREATED_DRAFT', created_at: 't' },
        { business_id: 'x', action: 'INVOICES_CREATED', created_at: 't' },
        { business_id: 'x', action: 'INVOICES_AUTO_APPROVED', created_at: 'validated' },
      ],
    });
    expect(a.map(x => x.at)).toEqual(['kept', 'validated']);
  });

  it('masque un petit canal sans permettre de le recalculer depuis le total', () => {
    const list = [...Array.from({ length: 20 }, (_, i) => biz(`w${i}`, '2026-11-01T00:00:00Z', 'web')),
      ...Array.from({ length: 6 }, (_, i) => biz(`p${i}`, '2026-11-01T00:00:00Z', 'partner')),
      biz('wa', '2026-11-01T00:00:00Z', 'whatsapp')];
    const rows = activationKpis(list, [], NOW);
    expect(get(rows, 'activation_24h_whatsapp').masked).toBe(true);
    expect(get(rows, 'activation_24h_partner').masked).toBe(true);
    expect(get(rows, 'activation_24h_web').denominator).toBe(20);
  });
});
