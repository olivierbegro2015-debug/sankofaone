import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { adapt, NEUTRAL_ORDER, type AdaptInput } from './behavior/adapt';
import { COPY_LIBRARY, copyFor, lintCopy } from './copy/library';
import { CLIENT_UX_EVENTS, safeExtra } from './analytics/events';
import { EXPERIMENTS, assignVariant, experimentViolations, type Experiment } from './experiments/experiments';
import { v53Kpis } from './kpis';
import { CONSENTS } from '../privacy';

const base: AdaptInput = { enabled: true, consent: true, countryActive: true, officialProof: false };

describe('SANKOFA ADAPT', () => {
  it('stays standard without the personalization consent (UX-027)', () => {
    const a = adapt({ ...base, consent: false, intent: 'ALREADY_REGISTERED' });
    expect(a.mode).toBe('NEUTRAL');
    expect(a.order).toEqual([...NEUTRAL_ORDER]);
  });
  it('stays standard when the flag is off or the country is not open', () => {
    expect(adapt({ ...base, enabled: false, intent: 'ALREADY_REGISTERED' }).mode).toBe('NEUTRAL');
    expect(adapt({ ...base, countryActive: false, intent: 'ALREADY_REGISTERED' }).ruleId).toBe('P1_COUNTRY');
  });
  it('puts Gérer first for a declared existing company, without hiding any space', () => {
    const a = adapt({ ...base, intent: 'ALREADY_REGISTERED' });
    expect(a.order[0]).toBe('manage');
    expect([...a.order].sort()).toEqual([...NEUTRAL_ORDER].sort());
  });
  it('a creation draft in progress outranks a declared existing company', () => {
    const a = adapt({ ...base, intent: 'ALREADY_REGISTERED', formStatus: 'DRAFT' });
    expect(a.ruleId).not.toBe('P3_EXISTING');
    expect(a.order[0]).toBe('create');
  });
  it('official proof outranks the declared intent', () => {
    expect(adapt({ ...base, intent: 'NEW_ACTIVITY', officialProof: true }).ruleId).toBe('P2_PROOF');
  });
  it('offers one resume after 3 idle days, then waits 7 days', () => {
    expect(adapt({ ...base, intent: 'NEW_ACTIVITY', formStatus: 'DRAFT', draftIdleDays: 3 }).resume).toBe(true);
    expect(adapt({ ...base, intent: 'NEW_ACTIVITY', formStatus: 'DRAFT', draftIdleDays: 2 }).resume).toBe(false);
    expect(adapt({ ...base, intent: 'NEW_ACTIVITY', formStatus: 'DRAFT', draftIdleDays: 10, lastResumeShownDaysAgo: 6 }).resume).toBe(false);
    expect(adapt({ ...base, intent: 'NEW_ACTIVITY', formStatus: 'IN_REVIEW', draftIdleDays: 10 }).resume).toBe(false);
  });
  it('never outputs a status, a price or a right', () => {
    const keys = Object.keys(adapt({ ...base, intent: 'ALREADY_REGISTERED' })).sort();
    expect(keys).toEqual(['hint', 'mode', 'order', 'reason', 'resume', 'ruleId', 'version']);
  });
});

describe('Microcopy governance', () => {
  it('flags fake urgency, official approval and guilt', () => {
    expect(lintCopy('Dernière chance de payer')).toContain('urgency');
    expect(lintCopy('Dossier approuvé CEPICI')).toContain('official');
    expect(lintCopy('Tu dois te formaliser maintenant')).toContain('guilt');
    expect(lintCopy('12 000 entrepreneurs nous font confiance')).toContain('social');
  });
  it('library and existing interface texts contain no forbidden wording', () => {
    for (const c of COPY_LIBRARY) for (const t of Object.values(c.text)) expect(lintCopy(t), c.id).toEqual([]);
    for (const f of ['src/one/v5/strings.ts', 'src/one/v5/homeStrings.ts', 'src/one/appI18n.ts', 'src/one/simulatorI18n.ts']) {
      expect(lintCopy(readFileSync(f, 'utf8')), f).toEqual([]);
    }
  });
  it('falls back to French, marked, when a locale has no approved text', () => {
    expect(copyFor('precheck.ready', 'pt', 'AO')).toEqual({ text: 'Ton dossier est prêt pour notre transmission interne.', fallback: true });
    expect(copyFor('unknown', 'fr', 'CI')).toBeNull();
  });
});

describe('UX events', () => {
  it('rejects personal data and unknown fields', () => {
    expect(safeExtra({ country: 'CI', ruleset: 'ADAPT-2026-11-12' })).toEqual({ country: 'CI', ruleset: 'ADAPT-2026-11-12' });
    expect(() => safeExtra({ country: '+225 07 00 00 00 00' })).toThrow();
    expect(() => safeExtra({ ruleset: 'a@b.ci' })).toThrow();
    expect(() => safeExtra({ name: 'Awa' } as never)).toThrow();
  });
  it('the current database allowlist (latest record_funnel_event migration) matches the browser events', () => {
    const sql = readFileSync('drizzle/migrations/0074_recovery_preferences_and_express_events.sql', 'utf8');
    for (const e of CLIENT_UX_EVENTS) expect(sql).toContain(`'${e}'`);
  });
  it('personalization is an optional consent', () => {
    expect(CONSENTS.map(c => c.id)).toContain('personalization');
  });
});

describe('A/B experiments', () => {
  it('all eight are off and assign the control', () => {
    expect(EXPERIMENTS).toHaveLength(8);
    for (const x of EXPERIMENTS) { expect(x.status).toBe('OFF'); expect(assignVariant('p1', x, true)).toBe('CONTROL'); }
  });
  it('a running test is stable per id and needs consent', () => {
    const x: Experiment = { ...EXPERIMENTS[0]!, status: 'RUNNING' };
    expect(assignVariant('p1', x, true)).toBe(assignVariant('p1', x, true));
    expect(assignVariant('p1', x, false)).toBe('CONTROL');
  });
  it('a test touching a price or a legal status is refused', () => {
    const x: Experiment = { ...EXPERIMENTS[4]!, status: 'RUNNING', targets: ['copy', 'price'] };
    expect(experimentViolations(x)).toHaveLength(1);
    expect(['p1', 'p2', 'p3', 'p4'].map(p => assignVariant(p, x, true))).toEqual(['CONTROL', 'CONTROL', 'CONTROL', 'CONTROL']);
  });
});

describe('V5.3 KPIs', () => {
  const ev = (id: string, event: string, is_test = false) => ({ correlation_id: id, event, is_test });
  it('masks groups under 5 and shows numerator and denominator otherwise', () => {
    const events = [...['a', 'b', 'c', 'd', 'e', 'f'].map(i => ev(i, 'diagnostic_started')), ...['a', 'b', 'c'].map(i => ev(i, 'diagnostic_completed')), ev('t', 'diagnostic_started', true), ev('a', 'landing_viewed')];
    const k = v53Kpis({ events, prechecks: [] });
    expect(k.find(x => x.id === 'diagnostic_completion')).toMatchObject({ numerator: 3, denominator: 6, value: 50, masked: false });
    expect(k.find(x => x.id === 'activation_j0')).toMatchObject({ masked: true, value: null, numerator: null });
  });
  it('counts only the first PreCheck of each dossier', () => {
    const prechecks = ['r1', 'r2', 'r3', 'r4', 'r5'].flatMap(r => [{ record_id: r, state: 'INCOMPLETE', created_at: '2026-11-01' }, { record_id: r, state: 'READY_INTERNAL', created_at: '2026-11-02' }]);
    prechecks.push({ record_id: 'r6', state: 'READY_INTERNAL', created_at: '2026-11-01' });
    expect(v53Kpis({ events: [], prechecks }).find(x => x.id === 'precheck_ready')).toMatchObject({ numerator: 1, denominator: 6 });
  });
});
