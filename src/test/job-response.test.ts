import { describe, it, expect } from 'vitest';
import { jobResponse, jobStep } from '@/one/jobResponse';

describe('scheduled job answers', () => {
  it('a failed run answers 500', () => {
    expect(jobResponse(false, {}).status).toBe(500);
    expect(jobResponse(true, {}).status).toBe(200);
  });
  it('a failing step does not stop the run and is reported', async () => {
    const a = await jobStep('x', async () => { throw new Error('boom'); }, 0);
    const b = await jobStep('y', async () => 3, 0);
    expect(a).toEqual({ value: 0, ok: false });
    expect(b).toEqual({ value: 3, ok: true });
  });
});
