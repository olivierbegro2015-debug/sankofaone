import { describe, expect, it } from 'vitest';
import { assignmentError, dossierSince, coversItem, opsItems, opsView, parseOpsFilter, securityAnomalies, OPS_SLA_HOURS, type OpsSource } from '../one/opsQueue';

const NOW = Date.parse('2026-11-15T12:00:00Z');
const h = (n: number) => new Date(NOW + n * 3600_000).toISOString();
const src = (key: string, kind: OpsSource['kind'], since: string, country: string | null = 'CI'): OpsSource => ({ key, kind, country, title: key, reason: 'r', since });

describe('À faire (F09)', () => {
  it('uses the default handling time when nobody set a deadline, and lists late items first', () => {
    const items = opsItems([src('a', 'appointment', h(-1)), src('b', 'document', h(-5))], [], NOW);
    expect(OPS_SLA_HOURS.document).toBe(4);
    expect(items.map(i => [i.key, i.late])).toEqual([['b', true], ['a', false]]);
  });
  it('applies the latest assignment of the append-only history', () => {
    const [i] = opsItems([src('a', 'dossier', h(-30))], [
      { itemKey: 'a', assignee: 'u1', backup: null, dueAt: h(2), note: 'x', createdBy: 'u0', createdAt: h(-3) },
      { itemKey: 'a', assignee: 'u2', backup: 'u1', dueAt: h(10), note: 'y', createdBy: 'u0', createdAt: h(-1) },
    ], NOW);
    expect([i!.assignee, i!.backup, i!.late, i!.history]).toEqual(['u2', 'u1', false, 2]);
  });
  it('« Mes tâches » includes the items where I am the backup', () => {
    const items = opsItems([src('a', 'dossier', h(-1)), src('b', 'dossier', h(-1))], [{ itemKey: 'a', assignee: 'u2', backup: 'me', dueAt: h(5), note: 'x', createdBy: 'u0', createdAt: h(-1) }], NOW);
    expect(opsView(items, 'me', { view: 'mine' }).items.map(i => i.key)).toEqual(['a']);
    expect(opsView(items, 'me', { view: 'unassigned' }).items.map(i => i.key)).toEqual(['b']);
  });
  it('a country admin covers only their countries; country-less items need a global admin', () => {
    expect(coversItem({ global: false, countries: ['CI'] }, 'CI')).toBe(true);
    expect(coversItem({ global: false, countries: ['CI'] }, 'SN')).toBe(false);
    expect(coversItem({ global: false, countries: ['CI'] }, null)).toBe(false);
    expect(coversItem({ global: true, countries: [] }, null)).toBe(true);
  });
  it('an assignment needs an eligible owner and backup, a future deadline within 90 days and a reason', () => {
    const ok = { assignee: 'u1', backup: 'u2', dueAt: h(24), note: 'Vérifier la CNI' };
    const team = new Set(['u1', 'u2']);
    expect(assignmentError(ok, team, NOW)).toBeNull();
    expect(assignmentError({ ...ok, assignee: 'x' }, team, NOW)).toMatch(/ne peut pas/);
    expect(assignmentError({ ...ok, backup: 'u1' }, team, NOW)).toMatch(/autre personne/);
    expect(assignmentError({ ...ok, dueAt: h(-1) }, team, NOW)).toMatch(/futur/);
    expect(assignmentError({ ...ok, dueAt: h(24 * 91) }, team, NOW)).toMatch(/90 jours/);
    expect(assignmentError({ ...ok, note: ' ' }, team, NOW)).toMatch(/raison/);
  });
  it('3 failed or refused sign-ins of one account in the window make an anomaly', () => {
    const ev = (userId: string, result: string) => ({ userId, result, createdAt: h(-1) });
    expect(securityAnomalies([ev('a', 'failed'), ev('a', 'refused'), ev('a', 'failed'), ev('b', 'failed'), ev('b', 'failed'), ev('b', 'ok')]).map(a => [a.userId, a.failures])).toEqual([['a', 3]]);
  });
  it('filters are bounded', () => {
    expect(parseOpsFilter({ kind: 'nope', view: 'x', country: 'ci', page: -3 })).toEqual({ kind: null, view: 'all', country: null, page: 1 });
  });
});

describe('Responsable qui a perdu ses droits', () => {
  const asg = (assignee: string, backup: string | null) => ({ itemKey: 'a', assignee, backup, dueAt: h(5), note: 'test', createdBy: 'x', createdAt: h(-1) });
  const allowed = (ok: string[]) => (u: string) => ok.includes(u);
  it('le suppléant reprend la tâche', () => {
    const [i] = opsItems([src('a', 'dossier', h(-1))], [asg('ancien', 'sup')], NOW, allowed(['sup']));
    expect(i!.assignee).toBe('sup'); expect(i!.backup).toBeNull();
  });
  it('sans suppléant valable, la tâche redevient sans responsable', () => {
    const [i] = opsItems([src('a', 'dossier', h(-1))], [asg('ancien', null)], NOW, allowed([]));
    expect(i!.assignee).toBeNull();
    expect(opsView([i!], 'moi').unassigned).toBe(1);
  });
  it('un responsable toujours autorisé reste en place', () => {
    const [i] = opsItems([src('a', 'dossier', h(-1))], [asg('p', 'sup')], NOW, allowed(['p', 'sup']));
    expect(i!.assignee).toBe('p'); expect(i!.backup).toBe('sup');
  });
});

describe('Délai des dossiers', () => {
  it("part de l'entrée dans l'étape, pas de la dernière modification", () => {
    const since = dossierSince({ status_changed_at: h(-30), updated_at: h(-1) });
    const [i] = opsItems([src('a', 'dossier', since)], [], NOW);
    expect(i!.late).toBe(true);
  });
  it('sans date d’étape, reprend la dernière modification', () => {
    expect(dossierSince({ status_changed_at: null, updated_at: h(-1) })).toBe(h(-1));
  });
});
