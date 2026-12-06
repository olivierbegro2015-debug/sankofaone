import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('IA : régression mémoire de la dépendance WebSocket corrigée', () => {
  it('borne les pong sous pression, libère les connexions et accepte encore une grosse entrée', async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [
      '--expose-gc', '--max-old-space-size=96',
      resolve('src/test/fixtures/ai-ws-pressure.cjs'),
    ], { timeout: 20_000, maxBuffer: 64 * 1024 });
    const metrics = JSON.parse(stdout.trim()) as Record<string, number>;
    expect(metrics['connections']).toBe(24);
    expect(metrics['sentPings']).toBe(24_000);
    expect(metrics['maximumPongs']).toBeLessThanOrEqual(60);
    expect(metrics['maximumQueued']).toBeLessThan(64 * 1024);
    expect(metrics['peakGrowthMiB']).toBeLessThan(48);
    expect(metrics['retainedMiB']).toBeLessThan(32);
    console.info('Pression mémoire WebSocket IA (local uniquement)', metrics);
  }, 25_000);
});