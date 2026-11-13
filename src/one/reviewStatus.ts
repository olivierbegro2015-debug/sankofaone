// V5.4 (REC-024, REC-027) : libellés honnêtes. Un contrôle automatique n'est jamais présenté comme une revue humaine,
// et un document préparé par Sankofa One n'est jamais présenté comme certifié (FNE, DGI, avocat).
import { STATUS_LABELS } from './types';

type Item = { status: string; data?: Record<string, unknown> | null };
export const AUTO_CHECK_LABEL = 'Contrôle automatique — non revu par un juriste';

export function recordStatusLabel(item: Item): string {
  if (item.status === 'APPROVED' && item.data?.['autoValidated'] === true) return AUTO_CHECK_LABEL;
  return STATUS_LABELS[item.status] ?? item.status;
}

export function exportNotice(kind: string, country: string): string {
  if (kind === 'invoices') return country === 'CI' ? 'Document préparatoire — non certifié FNE' : 'Document préparatoire — non certifié par l’administration fiscale';
  if (kind === 'contracts') return 'Projet de contrat — non validé par un avocat, sans valeur de signature';
  return 'Document de travail — non officiel, non certifié';
}
