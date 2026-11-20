import { describe, expect, it } from 'vitest';
import { ackError, autopilotTasks, hiddenKeys, ESTIMATE_NOTE } from '../one/autopilot';
import type { DocumentItem, RecordItem } from '../one/types';

const NOW = new Date('2026-11-15T10:00:00Z');
let n = 0;
const rec = (kind: RecordItem['kind'], title: string, data: RecordItem['data'], status = 'OPEN', createdAt = '2026-11-01T00:00:00Z'): RecordItem => ({ id: `r${++n}`, businessId: 'b', kind, title, status, createdAt, updatedAt: createdAt, data });
const formed = rec('formalizations', 'Création', {}, 'OFFICIAL_PROOF_RECORDED');
const idDoc = { id: 'd1', category: 'Identité' } as unknown as DocumentItem;

describe('Mes tâches (F04 Autopilot)', () => {
  it('aucun rappel en double : la même échéance saisie deux fois n’apparaît qu’une fois', () => {
    const a = rec('obligations', 'Déclaration TVA', { dueDate: '2026-11-20' });
    const b = rec('obligations', 'Déclaration  TVA', { dueDate: '2026-11-20' });
    const tasks = autopilotTasks({ records: [formed, a, b], documents: [idDoc] }, [], NOW).filter(t => t.kind === 'FISCAL');
    expect(tasks).toHaveLength(1);
  });

  it('une échéance automatique non confirmée est marquée estimée, avec sa source', () => {
    const auto = rec('obligations', 'Déclaration mensuelle', { dueDate: '2026-11-20', automatic: true, confirmed: false, responsible: 'DGI Côte d’Ivoire', legalSource: 'Code général des impôts CI' });
    const [t] = autopilotTasks({ records: [formed, auto], documents: [idDoc] }, [], NOW).filter(x => x.kind === 'FISCAL');
    expect(t!.estimate).toBe(true);
    expect(t!.source).toBe('DGI Côte d’Ivoire · Code général des impôts CI');
    expect(ESTIMATE_NOTE).toMatch(/pas un avis officiel/);
  });

  it('le retard passe avant le reste, puis ce qui arrive dans les 7 jours', () => {
    const late = rec('obligations', 'En retard', { dueDate: '2026-11-10' });
    const soon = rec('obligations', 'Bientôt', { dueDate: '2026-11-18' });
    const later = rec('obligations', 'Plus loin', { dueDate: '2026-12-15' });
    const titles = autopilotTasks({ records: [formed, later, soon, late], documents: [idDoc] }, [], NOW).map(t => t.title);
    expect(titles.slice(0, 3)).toEqual(['En retard', 'Bientôt', 'Plus loin']);
  });

  it('« c’est fait » cache la tâche ; « plus tard » la cache 7 jours seulement', () => {
    const acks = [{ key: 'A', action: 'DONE' as const, at: '2026-11-10T00:00:00Z' }, { key: 'B', action: 'SNOOZED' as const, at: '2026-11-01T00:00:00Z' }, { key: 'C', action: 'SNOOZED' as const, at: '2026-11-14T00:00:00Z' }];
    expect([...hiddenKeys(acks, NOW)].sort()).toEqual(['A', 'C']);
    expect(hiddenKeys([...acks, { key: 'A', action: 'REOPENED', at: '2026-11-12T00:00:00Z' }], NOW).has('A')).toBe(false);
  });

  it('aucune action engageante : seuls « fait », « plus tard » et « remettre » existent, et le dossier ne se coche pas', () => {
    expect(ackError({ key: 'FISCAL:r1:2026-11-20', action: 'PAY' })).not.toBe('');
    expect(ackError({ key: 'FISCAL:r1:2026-11-20', action: 'DONE' })).toBe('');
    expect(ackError({ key: 'DOSSIER:submit:r9', action: 'DONE' })).not.toBe('');
    expect(ackError({ key: 'OTHER:x', action: 'DONE' })).not.toBe('');
  });

  it('le dossier de création en cours passe avant les tâches sans date proche', () => {
    const draft = rec('formalizations', 'Création', {}, 'DRAFT');
    const inv = rec('invoices', 'Facture 1', { client: 'Awa', amount: 10000 }, 'APPROVED', '2026-09-01T00:00:00Z');
    const tasks = autopilotTasks({ records: [draft, inv], documents: [idDoc] }, [], NOW);
    expect(tasks[0]!.kind).toBe('DOSSIER');
    expect(tasks.some(t => t.kind === 'INVOICE')).toBe(true);
  });
});
