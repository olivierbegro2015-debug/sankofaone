/** A contract or invoice auto-approved and drawn for a team spot check that has not been handled yet. */
export const isSpotCheckPending = (kind: string, status: string, data: Record<string, unknown>): boolean =>
  (kind === 'contracts' || kind === 'invoices') && status === 'APPROVED' && data['spotCheck'] === true;
