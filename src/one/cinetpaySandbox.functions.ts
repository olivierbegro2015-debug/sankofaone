import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Explicit staff-only smoke test: five hosted sandbox initializations, no direct
// debit, no phone/OTP, no business payment rows or entitlement finalization.
export const cinetpaySandboxFiveTests = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    confirmedSandbox: z.literal(true),
    batchId: z.string().uuid(),
    customer: z.object({ firstName: z.string().trim().min(1).max(100), lastName: z.string().trim().min(1).max(100), email: z.string().email().max(254) }),
  }))
  .handler(async ({ data, context }) => {
    const { assertGlobalAdmin } = await import('./adminScope');
    await assertGlobalAdmin(context.supabase as never, context.userId);
    const { cinetpayV1Config, sandboxTestReference } = await import('./cinetpayV1');
    const { cinetpayV1Login, cinetpayV1Init, cinetpayV1Check, CI_SANDBOX_METHODS, CinetpayV1Error } = await import('./cinetpayV1.server');
    const cfg = cinetpayV1Config(process.env);
    if (!cfg) return { ok: false, reason: 'MISSING_SANDBOX_CONFIGURATION', tests: [] };
    // Source of all callback hosts is server configuration, never a browser URL.
    const base = process.env['PUBLIC_APP_URL'];
    if (!base) return { ok: false, reason: 'MISSING_PUBLIC_URL', tests: [] };
    let accessToken: string;
    try { accessToken = await cinetpayV1Login(cfg); }
    catch (error) { return { ok: false, reason: error instanceof CinetpayV1Error ? error.reason : 'NETWORK', tests: [] }; }
    const cases = [...CI_SANDBOX_METHODS, 'CHECKOUT'] as const;
    const tests: { method: string; reference: string; outcome: string }[] = [];
    for (const [index, method] of cases.entries()) {
      // Same batch + case always reuses the same merchant reference on retry.
      const reference = await sandboxTestReference(context.userId, data.batchId, index);
      try {
        const result = await cinetpayV1Init(cfg, { reference, amount: 500, label: `Essai sandbox Sankofa One ${index + 1}`, customer: data.customer, base, ...(method === 'CHECKOUT' ? {} : { method }) }, accessToken);
        if (result.kind === 'existing') {
          const checked = await cinetpayV1Check(cfg, reference, accessToken);
          tests.push({ method, reference, outcome: `EXISTING_${checked.status}` });
        } else tests.push({ method, reference, outcome: 'HOSTED_CHECKOUT_INITIATED_NOT_PAID' });
      } catch (error) { tests.push({ method, reference, outcome: error instanceof CinetpayV1Error ? error.reason : 'NETWORK' }); }
    }
    return { ok: tests.every(test => test.outcome === 'HOSTED_CHECKOUT_INITIATED_NOT_PAID' || test.outcome.startsWith('EXISTING_')), reason: 'INITIALIZATION_ONLY_NO_SETTLEMENT', tests };
  });