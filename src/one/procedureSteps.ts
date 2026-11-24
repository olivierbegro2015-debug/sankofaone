// Post-registration tracking is independent of the immutable registration dossier and paid-module gates.
export const PROCEDURE_CODES = ['DGI', 'IDU', 'CNPS'] as const;
export type ProcedureCode = typeof PROCEDURE_CODES[number];
export const PROCEDURE_STATUSES = ['IN_PROGRESS', 'PROOF_RECEIVED', 'VERIFIED', 'NOT_APPLICABLE'] as const;
export type ProcedureStatus = typeof PROCEDURE_STATUSES[number];
export const PROCEDURE_LABELS: Record<ProcedureCode, string> = {
  DGI: 'DGI · Démarche fiscale', IDU: 'IDU · Identifiant unique', CNPS: 'CNPS · Démarche sociale',
};
export const PROCEDURE_STATUS_LABELS: Record<ProcedureStatus | 'TO_CONFIRM', string> = {
  TO_CONFIRM: 'Applicabilité à confirmer', IN_PROGRESS: 'Démarche en cours',
  PROOF_RECEIVED: 'Pièce reçue · à vérifier', VERIFIED: 'Preuve vérifiée par l’équipe',
  NOT_APPLICABLE: 'Ne s’applique pas · motif conservé',
};
export interface ProcedureEvent {
  id: string; step: ProcedureCode; status: ProcedureStatus; note: string; source: string;
  documentId: string | null; reference: string; issueDate: string | null;
  checksum: string | null; actorName: string; createdAt: string; previousEventId: string | null;
}
export interface ProcedureInput {
  step: unknown; status: unknown; note?: unknown; source?: unknown; documentId?: unknown;
  reference?: unknown; issueDate?: unknown; authenticityConfirmed?: unknown; previousEventId?: unknown;
}
export function proceduresOffered(country: string, record: { status: string; data: Record<string, unknown> }): boolean {
  return country === 'CI' && record.status === 'OFFICIAL_PROOF_RECORDED'
    && record.data['origin'] !== 'ENTREPRENANT_DECLARATION';
}
export function procedureInputError(input: ProcedureInput, hasEvidence: boolean, today: string): string | null {
  if (!PROCEDURE_CODES.some(code => code === input.step)) return 'Démarche inconnue.';
  if (!PROCEDURE_STATUSES.some(status => status === input.status)) return 'Étape inconnue.';
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (note.length < 3 || note.length > 2000) return 'Indique le compte rendu de cette étape.';
  if (input.status === 'PROOF_RECEIVED' || input.status === 'VERIFIED') {
    if (!hasEvidence) return 'Choisis une pièce de cette entreprise, reçue de l’autorité.';
  }
  if (input.status === 'VERIFIED' || input.status === 'NOT_APPLICABLE' || input.source) {
    try {
      const url = new URL(typeof input.source === 'string' ? input.source : '');
      if (url.protocol !== 'https:' || url.username || url.password) return 'Indique une source HTTPS du contrôle.';
    } catch { return 'Indique une source HTTPS du contrôle.'; }
  }
  if (input.status === 'NOT_APPLICABLE' && note.length < 10) return 'Explique pourquoi cette démarche ne s’applique pas.';
  if (input.status === 'VERIFIED') {
    if (input.authenticityConfirmed !== true) return 'Confirme le contrôle de la pièce auprès de l’autorité.';
    if (typeof input.reference !== 'string' || !input.reference.trim() || input.reference.length > 160) return 'Recopie la référence de la pièce.';
    const date = typeof input.issueDate === 'string' ? input.issueDate : '';
    const parsed = new Date(`${date}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date > today) return 'Date de pièce invalide ou future.';
  }
  return null;
}
export function latestProcedureEvents(events: readonly ProcedureEvent[]): Partial<Record<ProcedureCode, ProcedureEvent>> {
  // Server returns append order: dates alone cannot break ties between concurrent events.
  const result: Partial<Record<ProcedureCode, ProcedureEvent>> = {};
  for (const event of events) result[event.step] = event;
  return result;
}
export const procedureClosed = (event: ProcedureEvent | undefined) => event?.status === 'VERIFIED' || event?.status === 'NOT_APPLICABLE';