// Daily automatic security check (browser-safe rules): level of a report from the database findings.
export const SECURITY_CHECK_VERSION = 'SECURITE-2026-11-14';
export type SecurityFinding = { level: 'WARN' | 'ALERT'; key: string; label: string; detail: string };
export type SecurityLevel = 'OK' | 'WARN' | 'ALERT';

export function parseFindings(raw: unknown): SecurityFinding[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object').map(f => ({
    level: f['level'] === 'ALERT' ? 'ALERT' as const : 'WARN' as const,
    key: String(f['key'] ?? '').slice(0, 40), label: String(f['label'] ?? '').slice(0, 120), detail: String(f['detail'] ?? '').slice(0, 200),
  })).slice(0, 200);
}
export const reportLevel = (findings: SecurityFinding[]): SecurityLevel => findings.some(f => f.level === 'ALERT') ? 'ALERT' : findings.length ? 'WARN' : 'OK';
