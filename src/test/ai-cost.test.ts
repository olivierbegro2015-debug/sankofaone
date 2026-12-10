import { describe, expect, it } from 'vitest';
import { aiCostReport, capLevel, parseUsd } from '@/one/aiCost';

const rows = [
  { user_id: 'u1', feature: 'djeli', input_tokens: 1_000_000, output_tokens: 0 },
  { user_id: 'u1', feature: 'djeli', input_tokens: 0, output_tokens: 1_000_000 },
  { user_id: 'u2', feature: 'doc_precheck', input_tokens: 500_000, output_tokens: 0 },
];
describe('coût IA par utilisateur et fonctionnalité', () => {
  it('calcule le coût avec les tarifs saisis et signale les plafonds', () => {
    const r = aiCostReport(rows, { rates: { inputPerMillion: 1, outputPerMillion: 4 }, userCapUsd: 5, featureCaps: { djeli: 4 } });
    expect(r.total.costUsd).toBe(5.5);
    expect(r.byFeature.find(l => l.key === 'djeli')).toMatchObject({ calls: 2, costUsd: 5, level: 'ALERT_100' });
    expect(r.byUser.find(l => l.key === 'u1')).toMatchObject({ costUsd: 5, level: 'ALERT_100' });
    expect(r.byUser.find(l => l.key === 'u2')).toMatchObject({ costUsd: 0.5, level: 'OK' });
  });
  it('aucun coût sans tarifs', () => {
    expect(aiCostReport(rows, { rates: null, userCapUsd: 5, featureCaps: {} }).total.costUsd).toBeNull();
  });
  it('seuil d’alerte à 80 %', () => { expect(capLevel(8, 10)).toBe('ALERT_80'); expect(capLevel(7.9, 10)).toBe('OK'); expect(capLevel(3, null)).toBe('NO_CAP'); });
  it('valide les montants', () => { expect(parseUsd('2,5')).toBe(2.5); expect(parseUsd('')).toBeNull(); expect(parseUsd(-1)).toBeUndefined(); });
});
