// Callback assignment rules; no background sender or automatic phone call.
export const CALLBACK_DELAY_MS = 24 * 60 * 60_000;
export type CallbackAssignment = { userId: string; name: string; dueAt: string; createdAt: string };
export function callbackAssignment(o: Record<string, unknown>, createdAt: string): CallbackAssignment | null {
  if (typeof o['callbackAssignee'] !== 'string' || !o['callbackAssignee']) return null;
  const start = typeof o['callbackCreatedAt'] === 'string' ? o['callbackCreatedAt'] : createdAt;
  const t = Date.parse(start);
  if (!Number.isFinite(t)) return null;
  return { userId: o['callbackAssignee'], name: String(o['callbackAssigneeName'] ?? ''), createdAt: start, dueAt: new Date(t + CALLBACK_DELAY_MS).toISOString() };
}
export const callbackOverdue = (dueAt: string, now = new Date()) => Number.isFinite(Date.parse(dueAt)) && now.getTime() >= Date.parse(dueAt);
export const callbackVisible = (manager: boolean, actor: string, o: Record<string, unknown>) => manager || o['callbackAssignee'] === actor;
