// Scheduled job HTTP answers: a failed run must answer 500 so the scheduler history shows it.
export function jobResponse(success: boolean, body: Record<string, unknown>): Response {
  return Response.json({ ...body, success }, { status: success ? 200 : 500 });
}

// Runs one independent step; a failure is logged and reported without stopping the next steps.
export async function jobStep<T>(name: string, run: () => Promise<T>, fallback: T): Promise<{ value: T; ok: boolean }> {
  try {
    return { value: await run(), ok: true };
  } catch (e) {
    console.error(name, e instanceof Error ? e.message : String(e));
    return { value: fallback, ok: false };
  }
}

// The scheduler gives up after 5 s. A run still busy after JOB_BUDGET_MS keeps going in the background
// (waitUntil) and answers 202 « continuing »; quicker runs keep their real 200/500 answer.
export const JOB_BUDGET_MS = 4000;
type JobCtx = { request: Request };
export function budgeted<C extends JobCtx>(handler: (ctx: C) => Promise<Response>, budgetMs = JOB_BUDGET_MS) {
  return async (ctx: C): Promise<Response> => {
    const work = handler(ctx).catch((e) => { console.error('job failed', e instanceof Error ? e.message : String(e)); return jobResponse(false, {}); });
    const req = ctx.request as Request & { waitUntil?: (p: Promise<unknown>) => void };
    if (typeof req.waitUntil !== 'function') return work;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), budgetMs); });
    const first = await Promise.race([work, late]);
    clearTimeout(timer);
    if (first) return first;
    req.waitUntil(work);
    return Response.json({ success: true, continuing: true }, { status: 202 });
  };
}
