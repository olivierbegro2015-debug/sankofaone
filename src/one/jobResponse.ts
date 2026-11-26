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
