import { describe, expect, it } from 'vitest';
import { latestRequest } from '@/one/latestRequest';

describe('réponses de connexion concurrentes', () => {
  it('ne rétablit pas une session après une déconnexion plus récente', async () => {
    const guard = latestRequest();
    let release!: () => void;
    const delayed = new Promise<void>(resolve => { release = resolve; });
    let session: string | null = null;
    const first = guard.begin();
    const load = delayed.then(() => { if (first()) session = 'ancien compte'; });
    const signedOut = guard.begin();
    if (signedOut()) session = null;
    release(); await load;
    expect(session).toBeNull();
  });
  it('conserve le nouveau compte quand une ancienne réponse arrive après lui', () => {
    const guard = latestRequest();
    const old = guard.begin();
    const current = guard.begin();
    expect(current()).toBe(true);
    expect(old()).toBe(false);
  });
  it('ignore les réponses après expiration ou démontage', () => {
    const guard = latestRequest();
    const pending = guard.begin();
    guard.invalidate();
    expect(pending()).toBe(false);
  });
});