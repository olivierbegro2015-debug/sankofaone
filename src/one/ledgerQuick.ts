// Simple entry flow for the journal (browser-safe). The server still enforces every transition
// (DRAFT → IN_REVIEW → APPROVED, approval by the owner only); this only chains the allowed steps.
import type { LedgerEntry } from './types';

type Status = LedgerEntry['status'];

/** Statuses to send, in order, so that an entry counts in the figures. Assistants can only ask for the review. */
export function validationSteps(status: Status, isOwner: boolean): Status[] {
  if (status === 'APPROVED') return [];
  if (!isOwner) return status === 'DRAFT' ? ['IN_REVIEW'] : [];
  return status === 'DRAFT' ? ['IN_REVIEW', 'APPROVED'] : ['APPROVED'];
}

/** Entries that do not count yet in revenue, treasury and statements. */
export const awaitingValidation = (entries: LedgerEntry[]) => entries.filter(e => e.status !== 'APPROVED');

/** Accepted proof files for an entry: receipt photos (read automatically) or a PDF invoice (stored only). */
export const PROOF_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const proofFileError = (type: string, size: number) =>
  !(PROOF_TYPES as readonly string[]).includes(type) ? 'Choisis une photo (JPG, PNG) ou un PDF.' : size > 5 * 1024 * 1024 ? 'Le fichier dépasse 5 Mo.' : '';
