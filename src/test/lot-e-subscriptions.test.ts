// Lot E (cahier CDC-SO-RETENTION-2026.11) : règles d'abonnement choisies par Olivier le 15 nov. 2026 —
// TPE → PME au prorata, PME → TPE à la fin de la période PME, grâce 3 jours, pause 30 jours par an,
// rappels J-7/J-3/J-1/J0/J+3, arrêt et reprise ; un paiement non confirmé ne débloque rien.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dueReminder, moduleAllowed, subscriptionReminderText, subscriptionStatus, upgradeAmount, INFORMEL_ESSENTIEL, type SubEvent } from '@/one/payments';
import { subscriptionStats } from '@/one/subscriptionStats';
import { COMMISSION_PRODUCTS } from '@/one/partnerClientele';

const DAY = 864e5;
const t0 = Date.parse('2026-11-01T08:00:00Z');
const at = (d: number) => new Date(t0 + d * DAY).toISOString();
const paid = (product: string, day: number, amount = 0) => ({ product, status: 'PAID', created_at: at(day), paid_at: at(day), amount });
const ev = (kind: SubEvent['kind'], day: number, days?: number): SubEvent => ({ kind, created_at: at(day), ...(days ? { days } : {}) });

describe('TPE → PME au prorata', () => {
  it('10 jours TPE restants : supplément de 3 334 FCFA (10 000 × 10/30, arrondi au franc supérieur)', () => {
    expect(upgradeAmount(10)).toBe(3_334);
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 20 * DAY).upgrade).toEqual({ amount: 3_334, daysLeft: 10 });
  });
  it('jamais plus que la différence de prix (10 000 FCFA)', () => {
    expect(upgradeAmount(45)).toBe(10_000);
  });
  it('après le supplément, PME tout de suite et jusqu’à la même fin', () => {
    const s = subscriptionStatus([paid('TPE', 0), paid('UPGRADE', 20)], t0 + 21 * DAY);
    expect(s.plan).toBe('PME');
    expect(s.expiresAt).toBe(at(30));
    expect(moduleAllowed(s.plan, 'secure')).toBe(true);
  });
  it('un supplément en attente ne débloque rien', () => {
    expect(subscriptionStatus([paid('TPE', 0), { product: 'UPGRADE', status: 'PENDING', created_at: at(20) }], t0 + 21 * DAY).plan).toBe('TPE');
  });
});

describe('PME → TPE à la fin de la période PME', () => {
  it('un TPE payé pendant un PME commence à la fin du PME', () => {
    const s = subscriptionStatus([paid('PME', 0), paid('TPE', 10)], t0 + 11 * DAY);
    expect(s.plan).toBe('PME');
    expect(s.expiresAt).toBe(at(30));
    expect(s.nextPlan).toEqual({ plan: 'TPE', startsAt: at(30), expiresAt: at(60) });
    expect(subscriptionStatus([paid('PME', 0), paid('TPE', 10)], t0 + 31 * DAY).plan).toBe('TPE');
  });
});

describe('Grâce de 3 jours', () => {
  it('accès gardé 3 jours après la fin, puis plus rien', () => {
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 32 * DAY)).toMatchObject({ plan: 'TPE', state: 'GRACE', graceEndsAt: at(33) });
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 33.5 * DAY).plan).toBeNull();
  });
  it('payer pendant la grâce reprend à l’ancienne fin', () => {
    expect(subscriptionStatus([paid('TPE', 0), paid('TPE', 32)], t0 + 32.5 * DAY).expiresAt).toBe(at(60));
  });
  it('interrupteur coupé : aucune grâce', () => {
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 31 * DAY, { graceDays: 0 }).plan).toBeNull();
  });
});

describe('Pause : 30 jours au plus par an, jours gelés', () => {
  it('10 jours de pause repoussent la fin de 10 jours ; pendant la pause, les modules sont fermés', () => {
    const events = [ev('PAUSE', 5, 10)];
    const during = subscriptionStatus([paid('TPE', 0)], t0 + 8 * DAY, { events });
    expect(during).toMatchObject({ state: 'PAUSED', plan: null, pausedPlan: 'TPE', expiresAt: at(40), pausedUntil: at(15) });
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 16 * DAY, { events })).toMatchObject({ state: 'ACTIVE', plan: 'TPE', expiresAt: at(40) });
  });
  it('reprise anticipée : seuls les jours vraiment en pause sont ajoutés', () => {
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 10 * DAY, { events: [ev('PAUSE', 5, 10), ev('RESUME', 8)] }).expiresAt).toBe(at(33));
  });
  it('quota : 30 jours sur 365 jours', () => {
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 1 * DAY).pauseDaysLeft).toBe(30);
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 40 * DAY, { events: [ev('PAUSE', 5, 20)] }).pauseDaysLeft).toBe(10);
  });
  it('un paiement confirmé pendant la pause la termine', () => {
    const s = subscriptionStatus([paid('TPE', 0), paid('TPE', 8)], t0 + 9 * DAY, { events: [ev('PAUSE', 5, 20)] });
    expect(s.state).toBe('ACTIVE');
    expect(s.expiresAt).toBe(at(63));
  });
});

describe('Arrêt et reprise des renouvellements', () => {
  it('arrêt : les jours payés restent ; un nouveau paiement ou une reprise l’annule', () => {
    const stopped = subscriptionStatus([paid('TPE', 0)], t0 + 5 * DAY, { events: [ev('STOP', 3)] });
    expect(stopped).toMatchObject({ plan: 'TPE', stopped: true });
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 5 * DAY, { events: [ev('STOP', 3), ev('RESTART', 4)] }).stopped).toBe(false);
    expect(subscriptionStatus([paid('TPE', 0), paid('TPE', 4)], t0 + 5 * DAY, { events: [ev('STOP', 3)] }).stopped).toBe(false);
  });
});

describe('Rappels J-7, J-3, J-1, J0, J+3', () => {
  const end = at(30);
  it('un seul jalon par fenêtre d’un jour', () => {
    expect(dueReminder(end, t0 + 23 * DAY)).toBe(7);
    expect(dueReminder(end, t0 + 27 * DAY)).toBe(3);
    expect(dueReminder(end, t0 + 29 * DAY)).toBe(1);
    expect(dueReminder(end, t0 + 30 * DAY)).toBe(0);
    expect(dueReminder(end, t0 + 33 * DAY)).toBe(-3);
    expect(dueReminder(end, t0 + 25 * DAY)).toBeNull();
    expect(dueReminder(end, t0 + 35 * DAY)).toBeNull();
  });
  it('J+3 : la dernière fin reste connue après la grâce', () => {
    expect(subscriptionStatus([paid('TPE', 0)], t0 + 33.2 * DAY).finalExpiresAt).toBe(end);
  });
  it('les rappels ne parlent jamais d’effacer des données', () => {
    for (const m of [7, 3, 1, 0, -3] as const) expect(subscriptionReminderText(m, 'X', '1er décembre').body).not.toMatch(/ser(a|ont) (effacée?s?|supprimée?s?)|(effacer|supprimer) tes données/);
    expect(subscriptionReminderText(-3, 'X', '1er décembre').body).toMatch(/données restent gardées/);
  });
});

describe('Tableau « Abonnements et fidélisation »', () => {
  it('compte TPE, PME, grâce, pause, encaissements et rétention', () => {
    const now = t0 + 70 * DAY;
    const s = subscriptionStats([
      { id: 'a', rows: [paid('TPE', 0, 5000), paid('TPE', 30, 5000), paid('TPE', 60, 5000)], events: [] },
      { id: 'b', rows: [paid('PME', 50, 15000)], events: [] },
      { id: 'c', rows: [paid('TPE', 38, 5000)], events: [] },
      { id: 'd', rows: [paid('TPE', 0, 5000)], events: [] },
    ], now);
    expect([s.tpe, s.pme, s.grace]).toEqual([1, 1, 1]);
    expect(s.revenue30).toBe(20_000);
    expect(s.retention.find(r => r.days === 60)).toEqual({ days: 60, cohort: 2, kept: 1, rate: 50 });
  });
});

describe('Garde-fous', () => {
  it('Informel Essentiel 3 000 FCFA préparé mais jamais activé', () => {
    expect(INFORMEL_ESSENTIEL).toEqual({ amount: 3_000, active: false });
  });
  it('le supplément TPE → PME compte pour la commission partenaire', () => {
    expect(COMMISSION_PRODUCTS).toContain('UPGRADE');
  });
  it('le montant du supplément est plafonné en base et le journal des pauses ne se modifie pas', () => {
    const sql = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(`drizzle/migrations/${f}`, 'utf8')).join('\n');
    expect(sql).toMatch(/p_amount < 1 OR p_amount > 10000/);
    expect(sql).toMatch(/subscription_events_no_change/);
  });
});
