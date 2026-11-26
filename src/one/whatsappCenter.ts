// Browser-safe rules for the back-office WhatsApp Business Center.
export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;
export type ConvMode = 'djeli' | 'advisor' | 'waiting' | 'closed';

/** Free-form messages are allowed only within 24 h of the client's last message (Meta rule). */
export function windowLeftMs(lastInboundAt: string | null, now = Date.now()): number {
  if (!lastInboundAt) return 0;
  const t = Date.parse(lastInboundAt);
  return Number.isFinite(t) ? Math.max(0, t + SERVICE_WINDOW_MS - now) : 0;
}

export function conversationMode(c: { handoff_at: string | null; handoff_by: string | null; closed_at: string | null }): ConvMode {
  if (c.closed_at) return 'closed';
  if (c.handoff_at && c.handoff_by) return 'advisor';
  if (c.handoff_at) return 'waiting';
  return 'djeli';
}

export function formatWindow(ms: number): string {
  if (ms <= 0) return 'Fenêtre fermée';
  const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h} h ${String(m).padStart(2, '0')} restantes`;
}
