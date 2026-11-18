import { describe, expect, it } from 'vitest';
import { QUEUE_PAGE_SIZE, parseQueueQuery, queuePage, type QueueLight } from '@/one/operatorQueue';
import { SLOW_JOB_MS, jobHealth, parseJobMonitorQuery, percentile, productionStats, type MonitoredJob } from '@/one/dossierDocuments';

const ref = (id: string) => `SNK-${id.slice(0, 6).toUpperCase()}`;
const NOW = Date.parse('2026-11-13T12:00:00Z');
const item = (n: number, over: Partial<QueueLight> = {}): QueueLight => ({
  id: `id${String(n).padStart(4, '0')}`, kind: 'formalizations', status: 'IN_REVIEW', title: `Dossier ${n}`, businessName: n % 2 ? 'Akwaba SARL' : 'Kente SAS',
  updatedAt: new Date(NOW - n * 60_000).toISOString(), data: {}, business: { country: 'CI' }, ...over,
});

describe('file des dossiers paginée', () => {
  it('pages of 20, newest first, counters over the whole scope', () => {
    const items = Array.from({ length: 45 }, (_, i) => item(i + 1));
    const p1 = queuePage(items, parseQueueQuery({}), ref, NOW);
    expect(p1).toMatchObject({ page: 1, pageSize: 20, total: 45, active: 45 });
    expect(p1.ids).toHaveLength(QUEUE_PAGE_SIZE);
    expect(p1.ids[0]).toBe('id0001');
    expect(p1.counters.aControler).toBe(45);
    const p3 = queuePage(items, parseQueueQuery({ page: 3 }), ref, NOW);
    expect(p3.ids).toEqual(['id0041', 'id0042', 'id0043', 'id0044', 'id0045']);
    // A page past the end falls back to the last page instead of an empty list.
    expect(queuePage(items, parseQueueQuery({ page: 99 }), ref, NOW).page).toBe(3);
  });
  it('finalised dossiers leave the active queue but stay reachable by their step', () => {
    const items = [item(1), item(2, { status: 'OFFICIAL_PROOF_RECORDED' }), item(3, { status: 'APPROVED' })];
    const active = queuePage(items, parseQueueQuery({}), ref, NOW);
    expect(active.total).toBe(2);
    expect(active.buckets.DONE).toBe(1);
    expect(queuePage(items, parseQueueQuery({ filter: 'DONE' }), ref, NOW).ids).toEqual(['id0002']);
    expect(queuePage(items, parseQueueQuery({ filter: 'READY_FOR_FILING' }), ref, NOW).ids).toEqual(['id0003']);
  });
  it('searches the SNK reference, the title or the company, accents ignored', () => {
    const items = [item(1, { businessName: 'Société Éburnie' }), item(2)];
    expect(queuePage(items, parseQueueQuery({ search: 'eburnie' }), ref, NOW).ids).toEqual(['id0001']);
    expect(queuePage(items, parseQueueQuery({ search: 'snk-id0002' }), ref, NOW).ids).toEqual(['id0002']);
  });
  it('rejects untrusted filters', () => {
    expect(parseQueueQuery({ page: -4, filter: 'HACK', country: 'ci', search: 'x'.repeat(200) })).toEqual({ page: 1, filter: 'ACTIVE', country: null, search: 'x'.repeat(80), from: null, to: null });
    expect(parseQueueQuery({ filter: 'LEGAL_EXCEPTION', country: 'SN' })).toMatchObject({ filter: 'LEGAL_EXCEPTION', country: 'SN' });
  });
});

const job = (id: string, over: Partial<MonitoredJob> = {}): MonitoredJob => ({ id, recordId: 'r1', state: 'COMPLETED', createdAt: '2026-11-13T10:00:00Z', startedAt: '2026-11-13T10:00:00Z', finishedAt: '2026-11-13T10:00:04Z', updatedAt: '2026-11-13T10:00:04Z', ...over });

describe('suivi technique des productions', () => {
  it('a production longer than 30 s is slow, not failed', () => {
    expect(SLOW_JOB_MS).toBe(30_000);
    const slow = job('a', { finishedAt: '2026-11-13T10:00:31Z' });
    expect(jobHealth(slow, [slow], NOW)).toBe('SLOW');
    expect(jobHealth(job('b'), [], NOW)).toBe('OK');
  });
  it('a failure stays open until a later production of the same dossier completes', () => {
    const failed = job('f', { state: 'FAILED', createdAt: '2026-11-13T09:00:00Z' });
    expect(jobHealth(failed, [failed, job('other', { recordId: 'r2' })], NOW)).toBe('FAILED');
    expect(jobHealth(failed, [failed, job('later')], NOW)).toBe('RESOLVED');
    expect(jobHealth(failed, [failed, job('older', { createdAt: '2026-11-13T08:00:00Z' })], NOW)).toBe('FAILED');
  });
  it('a production still running after 3 minutes is stuck', () => {
    expect(jobHealth(job('p', { state: 'PROCESSING', finishedAt: null, updatedAt: new Date(NOW - 4 * 60_000).toISOString() }), [], NOW)).toBe('STUCK');
    expect(jobHealth(job('p', { state: 'PROCESSING', finishedAt: null, updatedAt: new Date(NOW - 60_000).toISOString() }), [], NOW)).toBe('RUNNING');
  });
  it('median and P95 durations only count completed productions', () => {
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile(Array.from({ length: 20 }, (_, i) => i + 1), 95)).toBe(19);
    expect(percentile([], 95)).toBeNull();
    const jobs = [job('a'), job('b', { finishedAt: '2026-11-13T10:00:40Z' }), job('c', { state: 'FAILED', recordId: 'r9' })];
    expect(productionStats(jobs, NOW)).toMatchObject({ total: 3, completed: 2, slow: 1, failed: 1, p50Ms: 4000, p95Ms: 40_000 });
  });
  it('monitor filters default to « à surveiller »', () => {
    expect(parseJobMonitorQuery({ filter: 'x', page: '2' })).toEqual({ page: 2, filter: 'attention', country: null });
  });
});
