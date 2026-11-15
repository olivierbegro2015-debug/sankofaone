// Lot C0 : contrôle quotidien des fichiers stockés (lecture seule). Chaque jour, un lot différent de documents est
// relu et son empreinte SHA-256 recalculée ; en quelques semaines, tout le coffre est repassé. Rien n'est jamais effacé.
export const INTEGRITY_SAMPLE = 15;

/** Position du lot du jour dans la liste triée des documents (tourne jour après jour, revient au début). */
export function sampleOffset(total: number, dayIndex: number, size = INTEGRITY_SAMPLE): number {
  if (total <= size) return 0;
  const windows = Math.ceil(total / size);
  return (((dayIndex % windows) + windows) % windows) * size;
}

export type IntegrityResult = { id: string; ok: boolean; reason?: 'MISSING' | 'CHANGED' };
/** Points à signaler dans le rapport de sécurité. */
export function integrityFindings(results: readonly IntegrityResult[]) {
  const missing = results.filter(r => r.reason === 'MISSING').length;
  const changed = results.filter(r => r.reason === 'CHANGED').length;
  const out: { level: 'ALERT'; key: string; label: string; detail: string }[] = [];
  if (changed) out.push({ level: 'ALERT', key: 'checksum_mismatch', label: 'Fichier différent de son empreinte enregistrée', detail: `${changed} sur ${results.length} contrôlés` });
  if (missing) out.push({ level: 'ALERT', key: 'missing_files', label: 'Documents dont le fichier a disparu', detail: `${missing} sur ${results.length} contrôlés` });
  return out;
}
