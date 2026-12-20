// Cahiers du 19 décembre 2026, suite : rafale de téléchargements (C11.02), escalade au suppléant (C11.03),
// second code obligatoire pour le back-office et les guichets (C01.01), relances du suivi (GUDE-PME SV-02).
import { describe, expect, it } from 'vitest';
import { burstAlertKey, burstReached, burstWindowStart, DOWNLOAD_BURST_MAX, DOWNLOAD_BURST_WINDOW_MS } from '../one/downloadBurst';
import { assignmentAcked, opsEscalations, opsItems, securityAnomalies, type OpsAssignment } from '../one/opsQueue';
import { staffPath } from '../one/staffSecondCode';
import { SWITCHES } from '../one/switches';
import { followupAttempt, followupReminderKey } from '../one/desk/followup';
import { capLevel } from '../one/authOtp';
import { LINK_CODE_TTL_MS } from '../one/whatsappBot';

const DAY = 86_400_000;
describe('C11.02 — 20 téléchargements en 5 minutes', () => {
  it('le 20e passe, le 21e est refusé', () => {
    expect([DOWNLOAD_BURST_MAX, DOWNLOAD_BURST_WINDOW_MS]).toEqual([20, 300_000]);
    expect(burstReached(19)).toBe(false);
    expect(burstReached(20)).toBe(true);
  });
  it('fenêtre glissante de 5 minutes et une alerte par tranche', () => {
    const now = Date.parse('2026-12-20T10:07:00Z');
    expect(burstWindowStart(now)).toBe('2026-12-20T10:02:00.000Z');
    expect(burstAlertKey('u', now)).toBe(burstAlertKey('u', now + 60_000));
    expect(burstAlertKey('u', now)).not.toBe(burstAlertKey('u', now + 5 * 60_000));
  });
  it('une rafale est une anomalie à elle seule, sans compter comme échec de connexion', () => {
    const at = '2026-12-20T10:00:00Z';
    const r = securityAnomalies([{ userId: 'a', result: 'refused', createdAt: at, event: 'download_burst' }, { userId: 'b', result: 'failed', createdAt: at, event: 'login' }]);
    expect(r.map(x => [x.userId, x.burst, x.failures])).toEqual([['a', true, 0]]);
  });
});

describe('C11.03 — suppléant prévenu après 10 minutes sans accusé', () => {
  const t0 = Date.parse('2026-12-20T10:00:00Z');
  const row = (o: Partial<OpsAssignment>): OpsAssignment => ({ itemKey: 'k', assignee: 'resp', backup: 'supp', dueAt: '2026-12-21T10:00:00Z', note: 'Dossier', createdBy: 'chef', createdAt: new Date(t0).toISOString(), ...o });
  it('rien à 9 minutes, le suppléant à 10 minutes', () => {
    expect(opsEscalations([row({})], t0 + 9 * 60_000)).toEqual([]);
    expect(opsEscalations([row({})], t0 + 10 * 60_000).map(a => a.backup)).toEqual(['supp']);
  });
  it('« J’ai vu » du responsable, tâche prise soi-même ou absence de suppléant : pas d’alerte', () => {
    const ack = row({ createdBy: 'resp', createdAt: new Date(t0 + 60_000).toISOString() });
    expect(assignmentAcked(ack)).toBe(true);
    expect(opsEscalations([row({}), ack], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({ createdBy: 'resp' })], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({ backup: null })], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({})], t0 + 25 * 3600_000)).toEqual([]);
  });
  it('la file dit si le responsable a vu', () => {
    const src = [{ key: 'k', kind: 'dossier' as const, country: 'CI', title: 't', reason: 'r', since: new Date(t0).toISOString() }];
    expect(opsItems(src, [row({})], t0)[0]!.acked).toBe(false);
    expect(opsItems(src, [row({}), row({ createdBy: 'resp', createdAt: new Date(t0 + 1000).toISOString() })], t0)[0]!.acked).toBe(true);
  });
});

describe('C01.01 — second code obligatoire, back-office et guichets seulement', () => {
  it('chemins concernés', () => {
    expect(staffPath('/v2/admin/switches')).toBe(true);
    expect(staffPath('/v2/desk/census')).toBe(true);
    expect(staffPath('/v2/businesses/abc/documents')).toBe(false);
    expect(staffPath('/v2/administration')).toBe(false);
  });
  it('fermé par défaut : personne n’est bloqué sans décision', () => {
    expect(SWITCHES.staff_second_code_required.default).toBe(false);
  });
});

describe('GUDE-PME SV-02 — relances à l’échéance, J+7, J+14 puis référent à J+21', () => {
  const due = Date.parse('2026-04-30T00:00:00Z');
  const item = { dueAt: new Date(due).toISOString(), doneAt: null };
  it('une seule relance à la fois', () => {
    expect([-1, 0, 6, 7, 13, 14, 20, 21, 60].map(d => followupAttempt(item, due + d * DAY))).toEqual([null, 'R0', 'R0', 'R7', 'R7', 'R14', 'R14', 'REFERENT', 'REFERENT']);
  });
  it('rendez-vous noté : plus de relance', () => {
    expect(followupAttempt({ ...item, doneAt: '2026-05-02T00:00:00Z' }, due + 30 * DAY)).toBeNull();
  });
  it('clé sans doublon par dossier, jalon et tentative', () => {
    expect(followupReminderKey('c1', 'M3', 'R0')).toBe('desk-followup:c1:M3');
    expect(followupReminderKey('c1', 'M3', 'R14')).toBe('desk-followup:c1:M3:R14');
  });
});

describe('C06.03 et C08.01 — plafond de messages et code de liaison', () => {
  it('alerte à 80 % puis au plafond', () => {
    expect([capLevel(1599, 2000), capLevel(1600, 2000), capLevel(2000, 2000), capLevel(0, 0)]).toEqual(['OK', 'ALERT_80', 'ALERT_100', 'ALERT_100']);
  });
  it('le code de liaison WhatsApp vaut 5 minutes', () => {
    expect(LINK_CODE_TTL_MS).toBe(300_000);
  });
});
