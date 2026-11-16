import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { templateFingerprint } from '@/one/actTemplates';
import { OPEN_TYPES } from '@/one/corporateChange';
it('fp', async () => { const o: Record<string, string> = {}; for (const t of OPEN_TYPES) o[t] = await templateFingerprint('CI', t); writeFileSync(process.env.FP_OUT ?? '/tmp/review/fp_before.json', JSON.stringify(o, null, 1)); });
