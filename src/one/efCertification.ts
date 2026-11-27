// Financial statements must be certified by a chartered accountant (expert-comptable) before any print or
// transmission to the tax office via e-impôts (Olivier, 27/11/2026). Browser-safe, deterministic.
export type EfCertificationInput = { expertName: string; orderNumber: string; certifiedOn: string };

export function certificationError(i: EfCertificationInput, today: string): string | null {
  if (i.expertName.trim().length < 3) return 'Indique le nom de l’expert-comptable.';
  if (i.orderNumber.trim().length < 3) return 'Indique son numéro d’inscription à l’Ordre des experts-comptables.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.certifiedOn) || i.certifiedOn > today) return 'Date de certification invalide.';
  return null;
}

/** The client gets the PDF/Excel only once certified; Legalis staff can download earlier to send them to the accountant. */
export const canDownloadStatements = (o: { staff: boolean; certified: boolean }) => o.staff || o.certified;

export const NOT_CERTIFIED_MESSAGE = 'Ces états doivent d’abord être certifiés par un expert-comptable. Tu pourras les imprimer et les déposer sur e-impôts ensuite.';
