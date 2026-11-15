import { describe, expect, it } from 'vitest';
import { frictionHigh, recoveryAllowed, recoveryBody, recoveryReport, PRESSURE_WORDS, RECOVERY_MIN_GAP_DAYS } from '@/one/recovery';
import { submitBlockers } from '@/one/v5/express';
import { CLIENT_UX_EVENTS } from '@/one/v53/analytics/events';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { RecordItem } from '@/one/types';

const NOW = Date.parse('2026-11-15T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW - d * 864e5).toISOString();

describe('F12 Recovery — reminders', () => {
  it('sends nothing after the person switched reminders off (AT-15)', () => {
    expect(recoveryAllowed({ enabled: false, lastSentAt: null, nowMs: NOW })).toBe(false);
    expect(recoveryAllowed({ enabled: false, lastSentAt: daysAgo(60), nowMs: NOW })).toBe(false);
  });
  it('sends at most one reminder per person every 5 days', () => {
    expect(RECOVERY_MIN_GAP_DAYS).toBe(5);
    expect(recoveryAllowed({ enabled: true, lastSentAt: daysAgo(4.9), nowMs: NOW })).toBe(false);
    expect(recoveryAllowed({ enabled: true, lastSentAt: daysAgo(5), nowMs: NOW })).toBe(true);
    expect(recoveryAllowed({ enabled: null, lastSentAt: null, nowMs: NOW })).toBe(true);
  });
  it('names the exact missing pieces of the draft, at most three, without pressure', () => {
    const draft = { status: 'DRAFT', data: { companyName: 'Boutique Awa', activity: 'Vente', address: 'Abidjan', legalForm: 'SARLU' } } as unknown as RecordItem;
    const body = recoveryBody('Création · Boutique Awa', submitBlockers(draft, 'SARLU', []));
    expect(body).toBe('Ton dossier « Création · Boutique Awa » est gardé tel quel. Tu reprends là où tu t’es arrêté. Il reste : Ajoute le nom du dirigeant ; Ajoute ta CNI ou ton passeport.');
    expect(recoveryBody('X', ['a', 'b', 'c', 'd', 'e'])).toContain('a ; b ; c (+2).');
    for (const b of [body, recoveryBody('X', []), recoveryBody('X', ['a', 'b', 'c', 'd'])]) expect(b).not.toMatch(PRESSURE_WORDS);
  });
});

describe('F12 Recovery — advisor and measures', () => {
  it('offers an advisor after two failed saves or when the dossier cannot be sent', () => {
    expect(frictionHigh({ failedSaves: 1, blockedAtValidation: false })).toBe(false);
    expect(frictionHigh({ failedSaves: 2, blockedAtValidation: false })).toBe(true);
    expect(frictionHigh({ failedSaves: 0, blockedAtValidation: true })).toBe(true);
  });
  it('counts each journey once per step, hides groups under 5 and excludes tests', () => {
    const ev = (n: number, event: string, test = false) => Array.from({ length: n }, (_, i) => ({ correlation_id: `c${i}`, event, is_test: test }));
    const r = recoveryReport([...ev(10, 'ux_express_step_1'), ...ev(10, 'ux_express_step_1'), ...ev(8, 'ux_express_step_2'), ...ev(3, 'ux_express_step_3'), ...ev(50, 'ux_express_step_4', true), ...ev(6, 'ux_express_save_failed')]);
    expect(r.steps.map(s => s.journeys)).toEqual([10, 8, null, null]);
    expect(r.steps.map(s => s.fromPrevious)).toEqual([null, 80, null, null]);
    expect(r.saveFailures).toBe(6);
    expect(r.blockedAtValidation).toBeNull();
  });
  it('the browser and the database allow the same express events', () => {
    const sql = readFileSync(resolve(__dirname, '../../drizzle/migrations/0074_recovery_preferences_and_express_events.sql'), 'utf8');
    for (const e of CLIENT_UX_EVENTS) expect(sql).toContain(`'${e}'`);
  });
});
