// Guichet numérique des agences (GUDE-PME en Côte d'Ivoire, agences de développement des PME ailleurs).
// Browser-safe rules shared by the desk screens, the engine and the tests. The agent does everything for the
// entrepreneur, who signs on paper at the desk; Legalis Africa still reviews, deposits and checks the proof.
import { isPhoneNumber } from './entrepreneurStatus';
import { PAYABLE } from './payments';

export type DeskRole = 'HEAD' | 'AGENT';
export const DESK_FEE = PAYABLE.FORMALISATION.amount;
export const DESK_HANDOVER_DAYS = 30;
export const DESK_MAX_HANDOVER_ATTEMPTS = 5;
export const DESK_ONLY_MESSAGE = 'Sur le guichet numérique, tu peux seulement préparer et suivre les dossiers de tes entrepreneurs.';

/** Company forms an agent can prepare at the desk (the entreprenant has its own official path). */
export const DESK_LEGAL_FORMS = ['EI', 'SARLU', 'SARL', 'SASU', 'SAS'] as const;
export const DESK_FORM_LABELS: Record<(typeof DESK_LEGAL_FORMS)[number], string> = {
  EI: 'Entreprise individuelle', SARLU: 'SARL à associé unique', SARL: 'SARL à plusieurs associés', SASU: 'SAS à associé unique', SAS: 'SAS à plusieurs associés',
};

export type DeskStage = 'PAYMENT' | 'DOSSIER' | 'REVIEW' | 'SIGNATURE' | 'DEPOSIT' | 'CREATED' | 'HANDED_OVER';
export const DESK_STAGES: { id: DeskStage; label: string }[] = [
  { id: 'PAYMENT', label: 'Paiement au guichet' },
  { id: 'DOSSIER', label: 'Dossier à remplir' },
  { id: 'REVIEW', label: 'Vérification par Legalis Africa' },
  { id: 'SIGNATURE', label: 'Signature sur papier' },
  { id: 'DEPOSIT', label: 'Dépôt auprès de l’administration' },
  { id: 'CREATED', label: 'Entreprise créée' },
  { id: 'HANDED_OVER', label: 'Remise à l’entrepreneur' },
];

/** Where a desk dossier stands, from persisted facts only (never changes a status). */
export function deskStage(d: { paid: boolean; signedScan: boolean; claimed: boolean }, recordStatus: string | null | undefined): DeskStage {
  if (d.claimed) return 'HANDED_OVER';
  if (recordStatus === 'OFFICIAL_PROOF_RECORDED') return 'CREATED';
  if (recordStatus === 'DEPOSIT_REPORTED') return 'DEPOSIT';
  if (recordStatus === 'APPROVED' || recordStatus === 'PREPARED') return d.signedScan ? 'DEPOSIT' : 'SIGNATURE';
  if (recordStatus === 'IN_REVIEW') return 'REVIEW';
  return d.paid ? 'DOSSIER' : 'PAYMENT';
}

const len = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

export type DeskEntrepreneurInput = { firstName: unknown; lastName: unknown; phone?: unknown; companyName: unknown; legalForm: unknown; activity: unknown; city: unknown; paperMandate: unknown };
/** First error of the « Nouvel entrepreneur » form, or '' (same check in the browser and in the engine). */
export function deskEntrepreneurError(v: DeskEntrepreneurInput): string {
  if (!len(v.firstName, 1, 60)) return 'Écris le prénom de l’entrepreneur (60 caractères maximum).';
  if (!len(v.lastName, 1, 60)) return 'Écris le nom de l’entrepreneur (60 caractères maximum).';
  if (v.phone !== undefined && v.phone !== null && v.phone !== '' && !isPhoneNumber(v.phone)) return 'Le numéro de téléphone n’est pas valide.';
  if (!len(v.companyName, 2, 120)) return 'Écris le nom de l’entreprise (2 à 120 caractères).';
  if (!(DESK_LEGAL_FORMS as readonly string[]).includes(String(v.legalForm))) return 'Choisis la forme de l’entreprise.';
  if (!len(v.activity, 2, 400)) return 'Écris l’activité de l’entreprise.';
  if (!len(v.city, 2, 120)) return 'Écris la ville de l’entreprise.';
  if (v.paperMandate !== true) return 'Confirme que l’entrepreneur a signé son mandat sur papier au guichet.';
  return '';
}

/** Receipt number given to the entrepreneur when paying at the desk. */
export const deskReceiptError = (ref: unknown) => typeof ref === 'string' && /^[A-Za-z0-9][A-Za-z0-9 /._-]{1,59}$/.test(ref.trim()) ? '' : 'Écris le numéro du reçu remis à l’entrepreneur (2 à 60 caractères).';

/** ID number typed by the entrepreneur to take over the company: compared without spaces, dashes or case. */
export const normalizeIdNumber = (v: unknown) => typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
export const sameIdNumber = (typed: unknown, stored: unknown) => { const a = normalizeIdNumber(typed), b = normalizeIdNumber(stored); return a.length >= 4 && a === b; };

const BUSINESS_SECTIONS = new Set(['workspace', 'activity', 'documents', 'formalizations', 'subscription']);
const RECORD_ACTIONS_REFUSED = new Set(['sign', 'pay', 'share', 'certify']);
/**
 * Desk accounts (agency head and agents) may only reach the desk itself, their own partner agreement and the
 * formalization of the desk dossiers they hold. Everything else (Gérer, Sécuriser, Développer, signatures, shares,
 * creating other companies…) is refused by the engine. `parts` = path after /v2/.
 */
export function deskRequestAllowed(method: string, parts: readonly string[], deskBusinessIds: ReadonlySet<string>): boolean {
  const [a, b, c, d, e] = parts;
  if (a === 'session') return method === 'GET';
  if (a === 'notifications' || a === 'desk') return true;
  if (a === 'partner') return b === 'me' || b === 'contract';
  if (a !== 'businesses') return false;
  if (!b) return method === 'GET';
  if (!deskBusinessIds.has(b) || !c || !BUSINESS_SECTIONS.has(c)) return false;
  if (c === 'documents') return (!d && method === 'POST') || (Boolean(d) && e === 'download' && method === 'GET' && parts.length === 5);
  if (c === 'formalizations') return !(e && RECORD_ACTIONS_REFUSED.has(e));
  return method === 'GET';
}
