import { AMENDMENTS } from './amendments';
import { KORA_TEMPLATES } from './kora';

const AMENDMENT_LABELS: Record<string, string> = Object.fromEntries(Object.values(AMENDMENTS).flatMap(a => a.fields.map(f => [f.key, f.label])));

/** Label of a saved field in a record's detail. A contract uses the labels of its own template (the ones shown in its form);
 *  company-change labels (e.g. « Prix de cession ») apply only to legal-register entries. */
export function recordFieldLabel(kind: string, key: string, base: Record<string, string>, data: Record<string, unknown> = {}): string | undefined {
  if (kind === 'contracts') {
    const own = KORA_TEMPLATES.find(t => t.id === data['template'])?.fields.find(f => f.key === key)?.label;
    if (own) return own;
  }
  if (kind === 'registry' && AMENDMENT_LABELS[key]) return AMENDMENT_LABELS[key];
  return base[key] ?? AMENDMENT_LABELS[key];
}
