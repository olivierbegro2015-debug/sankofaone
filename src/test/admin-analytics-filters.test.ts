import { describe, expect, it } from 'vitest';
import { adminAnalyticsCsv, analyticsCountryScope, buildAdminAnalytics, inAnalyticsPeriod, parseAnalyticsFilters, type AnalyticsRows } from '@/one/adminAnalyticsRules';

const now = new Date('2026-12-07T15:02:00Z');
const f = { country: 'ALL', start: '2026-12-01', end: '2026-12-07', channel: 'ALL' } as const;
const global = { global: true, countries: [] };
const raw: AnalyticsRows = {
  businesses: [{ id: 'ci', country: 'CI', created_at: '2026-12-01' }, { id: 'sn', country: 'SN', created_at: '2026-12-02' }],
  profiles: [{ created_at: '2026-12-01' }],
  records: [{ business_id: 'sn', kind: 'formalizations', status: 'DRAFT', created_at: '2026-12-02' }],
  proofs: [{ business_id: 'ci', kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED', created_at: '2025-01-01', updated_at: '2026-12-02' }],
  payments: [{ business_id: 'ci', product: 'TPE', amount: 5000, status: 'PAID', created_at: '2026-11-10', paid_at: '2026-12-03' }, { business_id: 'sn', product: 'PME', amount: 15000, status: 'PAID', created_at: '2026-12-04', paid_at: '2026-12-04' }],
  wa: [{ direction: 'in', status: 'received', created_at: '2026-12-02' }],
  ai: [{ country: 'CI', channel: 'web', feature: 'a', created_at: '2026-12-02' }, { country: 'CI', channel: 'whatsapp', feature: 'b', created_at: '2026-12-02' }, { country: 'SN', channel: 'web', feature: 'a', created_at: '2026-12-02' }, { country: 'CI', channel: '', feature: 'other', created_at: '2026-12-02' }],
  funnel: [{ country: 'CI', channel: 'web', event: 'landing_viewed', created_at: '2026-12-07T23:59:59Z' }, { country: 'SN', channel: 'whatsapp', event: 'landing_viewed', created_at: '2026-12-02' }, { country: 'CI', channel: 'web', event: 'landing_viewed', created_at: '2026-12-08T00:00:00Z' }],
  census: [{ channel: 'WEB', created_at: '2026-12-02' }, { channel: 'WHATSAPP', created_at: '2026-12-02' }],
};
const total = (s: { value: number }[]) => s.reduce((n, p) => n + p.value, 0);

describe('filtres des analyses administrateur', () => {
  it('le pays filtre les entreprises, paiements, IA, parcours et recensements', () => {
    const ci = buildAdminAnalytics(raw, { ...f, country: 'CI' }, global, now);
    expect(total(ci.series.businesses)).toBe(1); expect(total(ci.series.revenue)).toBe(5000);
    expect(total(ci.series.ai)).toBe(3); expect(total(ci.series.funnel)).toBe(1); expect(total(ci.series.selfCensus)).toBe(2);
    expect(ci.byCountry).toEqual([{ key: 'CI', value: 1, pct: 100 }]);
    expect(ci.unavailable).toContain('signups'); expect(ci.unavailable).toContain('waIn');
    const sn = buildAdminAnalytics(raw, { ...f, country: 'SN' }, global, now);
    expect(total(sn.series.selfCensus)).toBe(0); expect(total(sn.series.revenue)).toBe(15000);
  });
  it('le canal Site filtre réellement l’IA, le parcours public et le recensement', () => {
    const d = buildAdminAnalytics(raw, { ...f, country: 'CI', channel: 'web' }, global, now);
    expect(total(d.series.ai)).toBe(1); expect(total(d.series.funnel)).toBe(1); expect(total(d.series.selfCensus)).toBe(1);
    expect(d.aiByChannel).toEqual([{ key: 'web', value: 1, pct: 100 }]);
    expect(d.conversion).toBeNull(); expect(d.unavailable).toContain('revenue');
  });
  it('WhatsApp conserve ses messages et ne prétend pas connaître le canal des paiements', () => {
    const d = buildAdminAnalytics(raw, { ...f, channel: 'whatsapp' }, global, now);
    expect(total(d.series.waIn)).toBe(1); expect(total(d.series.ai)).toBe(1); expect(total(d.series.selfCensus)).toBe(1);
    expect(d.unavailable).toContain('payments'); expect(d.unavailable).not.toContain('waIn');
  });
  it('le canal non renseigné n’est jamais assimilé au Site', () => {
    const d = buildAdminAnalytics(raw, { ...f, channel: 'unknown' }, global, now);
    expect(total(d.series.ai)).toBe(1); expect(d.aiByChannel[0]?.key).toBe('unknown');
    expect(total(d.series.revenue)).toBe(20000);
  });
  it('période UTC : fin incluse entière, lendemain exclu', () => {
    expect(inAnalyticsPeriod('2026-12-01T00:00:00Z', f)).toBe(true);
    expect(inAnalyticsPeriod('2026-12-07T23:59:59.999Z', f)).toBe(true);
    expect(inAnalyticsPeriod('2026-12-08T00:00:00Z', f)).toBe(false);
    expect(inAnalyticsPeriod('2026-11-30T23:59:59.999Z', f)).toBe(false);
    const d = buildAdminAnalytics(raw, { ...f, end: '2026-12-01' }, global, now);
    expect(total(d.series.ai)).toBe(0); expect(total(d.series.businesses)).toBe(1);
  });
  it('encaissement à la date du paiement et preuve à la date d’enregistrement', () => {
    const d = buildAdminAnalytics(raw, { ...f, country: 'CI' }, global, now);
    expect(total(d.series.revenue)).toBe(5000); expect(total(d.series.payments)).toBe(1);
    expect(total(d.series.proofs)).toBe(1); expect(d.conversion?.withProof).toBe(1);
  });
  it('le choix tous pays n’élargit jamais les droits d’un admin pays', () => {
    const local = { global: false, countries: ['SN'] };
    expect(analyticsCountryScope(local, f)).toEqual(['SN']);
    expect(() => analyticsCountryScope(local, { ...f, country: 'CI' })).toThrow();
    const d = buildAdminAnalytics(raw, f, local, now);
    expect(d.scope).toBe('SN'); expect(d.allowedCountries).toEqual(['SN']);
    expect(total(d.series.revenue)).toBe(15000); expect(total(d.series.ai)).toBe(1);
  });
  it('aucun droit sans périmètre explicite', () => {
    expect(() => analyticsCountryScope({ global: false, countries: [] }, f)).toThrow();
  });
  it('refuse dates invalides, inversées ou futures et canaux inventés', () => {
    for (const input of [{ ...f, start: '2026-02-30' }, { ...f, start: '2026-12-08' }, { ...f, end: '2026-12-08' }, { ...f, channel: 'wave' }, { ...f, country: 'FR' }]) {
      expect(() => parseAnalyticsFilters(input, now)).toThrow();
    }
  });
  it('les séries s’adaptent au nombre de mois choisi', () => {
    expect(buildAdminAnalytics(raw, { ...f, start: '2026-10-15' }, global, now).series.ai.map(p => p.month)).toEqual(['2026-10', '2026-11', '2026-12']);
  });
});

describe('export agrégé filtré', () => {
  it('exporte les séries, répartitions et totaux du même pays et de la même période', () => {
    const d = buildAdminAnalytics(raw, { ...f, country: 'CI' }, global, now);
    const csv = adminAnalyticsCsv(d);
    expect(csv).toContain('Série;Encaissements en FCFA;2026-12;5000;FCFA');
    expect(csv).toContain('Répartition;Encaissements par offre;TPE;5000;FCFA;100');
    expect(csv).toContain('2026-12-01;2026-12-07;CI;ALL;2026-12-07T15:02:00.000Z');
    expect(csv).not.toContain('PME'); expect(csv).not.toContain('15000');
    expect(csv).not.toContain('business_id'); expect(csv).not.toContain('created_at');
  });
  it('n’exporte pas de faux zéros pour les indicateurs sans canal connu', () => {
    const csv = adminAnalyticsCsv(buildAdminAnalytics(raw, { ...f, channel: 'web' }, global, now));
    expect(csv).not.toContain('Série;Encaissements;'); expect(csv).toContain('Non ventilable;Encaissements en FCFA;;;');
  });
  it('neutralise les formules et conserve tous les groupes, au-delà des dix visibles', () => {
    const ai = Array.from({ length: 15 }, (_, i) => ({ country: 'CI', channel: 'web', feature: i === 0 ? '=1+1' : `feature-${i}`, created_at: '2026-12-01' }));
    const d = buildAdminAnalytics({ ...raw, ai }, f, global, now);
    expect(d.aiByFeature).toHaveLength(15);
    const csv = adminAnalyticsCsv(d);
    expect(csv).toContain(";'=1+1;1;"); expect(csv).toContain(';feature-14;1;');
  });
});
import { buildAdminAnalytics as build2, parseAnalyticsFilters as parse2 } from '@/one/adminAnalyticsRules';
describe('admin analytics money and proof dates', () => {
  const f = parse2({ start: '2026-01-01', end: '2026-03-31' }, new Date('2026-04-01T00:00:00Z'));
  const empty = { businesses: [], profiles: [], records: [], proofs: [], payments: [], wa: [], ai: [], funnel: [], census: [] };
  it('never adds amounts of different currencies together', () => {
    const d = build2({ ...empty, payments: [
      { id: 1, status: 'PAID', amount: 5000, currency: 'XOF', paid_at: '2026-02-01T00:00:00Z', created_at: '2026-02-01T00:00:00Z' },
      { id: 2, status: 'PAID', amount: 100, currency: 'NGN', paid_at: '2026-02-02T00:00:00Z', created_at: '2026-02-02T00:00:00Z' },
    ] }, f, { global: true, countries: [] });
    expect(d.series.revenue.find(p => p.month === '2026-02')?.value).toBe(5000);
    expect(d.revenueByCurrency.map(s => s.key).sort()).toEqual(['NGN', 'XOF']);
  });
  it('dates an official proof by its recording date, not the last change', () => {
    const d = build2({ ...empty, proofs: [{ id: 1, kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED', official_recorded_at: '2026-01-10T00:00:00Z', updated_at: '2026-05-01T00:00:00Z' }] }, f, { global: true, countries: [] });
    expect(d.series.proofs.find(p => p.month === '2026-01')?.value).toBe(1);
  });
});
