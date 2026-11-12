// e-TribCom (Tribunal de commerce d'Abidjan): company modifications at the RCCM registry (browser-safe, versioned).
// No public API is documented by the court: the connector stays dormant until a signed agreement provides
// ETRIBCOM_API_URL / ETRIBCOM_API_KEY / ETRIBCOM_WEBHOOK_SECRET. Without it, staff file on the portal themselves
// and record the reference. A registry result is « reported » until staff check it at the source.
import { z } from 'zod';
import { AMENDMENTS, type AmendmentType } from './amendments';

export const ETRIBCOM_VERSION = 'ETRIBCOM-2026-11-12';
export const ETRIBCOM_PORTAL = 'https://etribcomweb.tcabidjan.ci/';
export const ETRIBCOM_GUIDE = 'https://etribcomweb.tcabidjan.ci/manuel/guide-etribcom.pdf';
export const ETRIBCOM_FORMALITIES = 'https://tribunalcommerceabidjan.ci/formalite_imm';

export type TransmissionStatus = 'PREPARED' | 'SENT' | 'ACKNOWLEDGED' | 'INFO_REQUESTED' | 'REJECTED' | 'REGISTRY_REPORTED' | 'VERIFIED' | 'FAILED';
export const STATUS_LABEL: Record<TransmissionStatus, string> = {
  PREPARED: 'Préparée, en attente de transmission', SENT: 'Transmise au greffe', ACKNOWLEDGED: 'Accusé de réception du greffe',
  INFO_REQUESTED: 'Complément demandé par le greffe', REJECTED: 'Refusée par le greffe', REGISTRY_REPORTED: 'Inscription annoncée par le greffe (à vérifier)',
  VERIFIED: 'Inscription vérifiée par Legalis Africa', FAILED: 'Transmission impossible',
};
/** Allowed status moves; an inbound event can never jump to VERIFIED (staff check only). */
const NEXT: Record<TransmissionStatus, TransmissionStatus[]> = {
  PREPARED: ['SENT', 'FAILED'], SENT: ['ACKNOWLEDGED', 'INFO_REQUESTED', 'REJECTED', 'REGISTRY_REPORTED'], ACKNOWLEDGED: ['INFO_REQUESTED', 'REJECTED', 'REGISTRY_REPORTED'],
  INFO_REQUESTED: ['SENT', 'ACKNOWLEDGED', 'REJECTED', 'REGISTRY_REPORTED'], REGISTRY_REPORTED: ['VERIFIED', 'REJECTED'], REJECTED: [], VERIFIED: [], FAILED: [],
};
export const canMove = (from: TransmissionStatus, to: TransmissionStatus) => NEXT[from]?.includes(to) ?? false;

/** AUDCG art. 52: a modification is declared within 30 days. Provisional list: no official exhaustive list was found. */
export const MODIFICATION_DEADLINE_DAYS = 30;
export const COMMON_PIECES = ['Demande d’inscription modificative signée et numéro RCCM', 'Décision ou procès-verbal de l’organe compétent', 'Statuts mis à jour, si modifiés', 'Mandat du déposant et justificatifs de paiement, s’il y a lieu'];
export function modificationPieces(type: AmendmentType): string[] {
  return [...new Set([...COMMON_PIECES, ...(AMENDMENTS[type]?.documents ?? [])])];
}
export const UNCERTAINTIES = [
  'Liste officielle exhaustive des pièces d’une inscription modificative à Abidjan : non publiée, à confirmer avec le greffe',
  'Menu de modification en ligne, pièces jointes et dépôt physique des originaux : à confirmer',
  'Aucune API publique ni programme d’intégration documenté : convention à obtenir auprès du tribunal',
];

/** Events the court platform may send back (inbound API). */
export const INBOUND_EVENTS = ['ACKNOWLEDGED', 'INFO_REQUESTED', 'REJECTED', 'REGISTERED'] as const;
export const inboundSchema = z.object({
  reference: z.string().regex(/^SNK-ETC-[A-Z0-9]{10}$/),
  event: z.enum(INBOUND_EVENTS),
  externalRef: z.string().trim().min(1).max(120).optional(),
  message: z.string().trim().max(1000).optional(),
  occurredAt: z.string().datetime({ offset: true }),
}).strict();
export type InboundEvent = z.infer<typeof inboundSchema>;
export const eventStatus = (e: InboundEvent['event']): TransmissionStatus => e === 'REGISTERED' ? 'REGISTRY_REPORTED' : e;

/** Outbound package: identification, modification and document fingerprints (files only once the channel is agreed). */
export type OutboundPackage = {
  version: string; reference: string; court: 'TRIBUNAL_COMMERCE_ABIDJAN'; formality: 'MODIFICATION_PERSONNE_MORALE';
  company: { name: string; legalForm: string; rccm: string | null; city: string };
  modification: { type: AmendmentType; label: string; fields: Record<string, string | number> };
  documents: { name: string; sha256: string }[];
};
export function buildPackage(reference: string, company: OutboundPackage['company'], type: AmendmentType, data: Record<string, unknown>, documents: { name: string; checksum: string }[]): OutboundPackage {
  const spec = AMENDMENTS[type];
  const fields = Object.fromEntries(spec.fields.map(f => [f.key, typeof data[f.key] === 'number' ? data[f.key] as number : String(data[f.key] ?? '').slice(0, 500)]));
  return { version: ETRIBCOM_VERSION, reference, court: 'TRIBUNAL_COMMERCE_ABIDJAN', formality: 'MODIFICATION_PERSONNE_MORALE', company, modification: { type, label: spec.label, fields }, documents: documents.slice(0, 30).map(d => ({ name: d.name.slice(0, 200), sha256: d.checksum })) };
}

/** Request by the owner: Côte d'Ivoire only, a complete statutory modification and an explicit mandate. */
export function requestError(country: string, entry: Record<string, unknown> | null, mandate: unknown): string | null {
  if (country !== 'CI') return 'e-TribCom concerne le Tribunal de commerce d’Abidjan (Côte d’Ivoire) uniquement.';
  if (!entry || entry['entryType'] !== 'AMENDMENT' || !AMENDMENTS[String(entry['amendmentType']) as AmendmentType]) return 'Choisis une modification statutaire enregistrée dans ton registre.';
  if (mandate !== true) return 'Confirme que tu mandates Sankofa One / Legalis Africa pour transmettre cette demande au greffe.';
  return null;
}
