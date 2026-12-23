// Browser-safe, deterministic guidance over workspace data (cahier additionnel § tableau de bord, informel,
// passeport de confiance). Every suggestion carries its reason; nothing here files, pays or signs, and the
// trust passport is an internal indicator, not a certification or a credit guarantee.
import type { DocumentItem, RecordItem } from './types';
import { deadlines } from './insights';

export const GUIDANCE_VERSION = 'SANKOFA-GUIDANCE-2026-11';
const REVIEWED = ['APPROVED', 'PREPARED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'];
const SUBMITTED = ['IN_REVIEW', ...REVIEWED];

const latestForm = (records: RecordItem[]) => records.filter(r => r.kind === 'formalizations').sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
const hasIdentity = (docs: DocumentItem[]) => docs.some(d => d.category === 'Identité');

export type ActivityStatus = 'INFORMAL' | 'FORMALIZING' | 'REGISTERED';
/** An activity is « registered » only once the official proof is recorded by staff. */
export function activityStatus(records: RecordItem[]): ActivityStatus {
  const forms = records.filter(r => r.kind === 'formalizations');
  if (forms.some(r => r.status === 'OFFICIAL_PROOF_RECORDED')) return 'REGISTERED';
  return forms.length ? 'FORMALIZING' : 'INFORMAL';
}
export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  INFORMAL: 'Mon entreprise en cours de création',
  FORMALIZING: 'Mon entreprise en cours de création',
  REGISTERED: 'Entreprise immatriculée',
};

export type NextAction = { id: string; title: string; reason: string; target: 'create' | 'documents' | 'manage' | 'secure'; tool?: 'obligations' | 'invoices' };

/** The single most useful next step, with the rule that chose it. */
export function nextBestAction(records: RecordItem[], documents: DocumentItem[], now = new Date()): NextAction {
  const dl = deadlines(records, now);
  const overdue = dl.find(d => d.overdue);
  if (overdue) return { id: 'overdue', title: `Régulariser : ${overdue.title}`, reason: `Échéance dépassée depuis ${-overdue.daysLeft} jour(s).`, target: 'manage', tool: 'obligations' };
  const form = latestForm(records);
  if (!hasIdentity(documents) && (!form || !REVIEWED.includes(form.status))) return { id: 'identity', title: 'Ajouter ta pièce d’identité', reason: 'C’est la seule pièce indispensable pour préparer ton dossier.', target: 'documents' };
  if (!form) return { id: 'start', title: 'Commencer ton dossier de création', reason: 'Ton activité n’a pas encore de dossier de formalisation.', target: 'create' };
  if (form.status === 'DRAFT') return { id: 'submit', title: 'Terminer et envoyer ton dossier', reason: 'Ton dossier est encore en brouillon : l’équipe ne peut pas le contrôler.', target: 'create' };
  if (form.status !== 'OFFICIAL_PROOF_RECORDED') return { id: 'track', title: 'Suivre ton dossier', reason: form.status === 'IN_REVIEW' ? 'L’équipe contrôle ton dossier ; tu seras notifié.' : 'Ton dossier avance auprès du guichet ; tu seras notifié.', target: 'create' };
  const soon = dl.find(d => d.daysLeft <= 15);
  if (soon) return { id: 'deadline', title: `Préparer : ${soon.title}`, reason: soon.daysLeft === 0 ? 'Échéance aujourd’hui.' : `Échéance dans ${soon.daysLeft} jour(s).`, target: 'manage', tool: 'obligations' };
  if (!records.some(r => r.kind === 'invoices' && r.data?.['docType'] !== 'QUOTE')) return { id: 'invoice', title: 'Faire ta première facture', reason: 'Ton entreprise est immatriculée et n’a encore émis aucune facture.', target: 'manage', tool: 'invoices' };
  if (!dl.length) return { id: 'obligations', title: 'Ajouter tes échéances', reason: 'Aucune échéance n’est suivie pour ton entreprise.', target: 'manage', tool: 'obligations' };
  return { id: 'ok', title: 'Tout est à jour', reason: 'Aucune échéance proche ni action en attente.', target: 'manage', tool: 'obligations' };
}

export type TrustLevel = 'MISSING' | 'DECLARED' | 'DOCUMENTED' | 'VERIFIED' | 'OFFICIAL';
export const TRUST_LABEL: Record<TrustLevel, string> = { MISSING: 'Non renseigné', DECLARED: 'Déclaré', DOCUMENTED: 'Justificatif déposé', VERIFIED: 'Vérifié par l’équipe', OFFICIAL: 'Confirmé officiellement' };
export type TrustItem = { id: string; label: string; level: TrustLevel };

/** Trust passport: what is only declared, documented, checked by staff or confirmed by an official proof. */
export function trustPassport(records: RecordItem[], documents: DocumentItem[]): TrustItem[] {
  const form = latestForm(records);
  const data = (form?.data ?? {}) as Record<string, unknown>;
  const reviewed = Boolean(form && REVIEWED.includes(form.status));
  const official = form?.status === 'OFFICIAL_PROOF_RECORDED';
  const identity: TrustLevel = reviewed && hasIdentity(documents) ? 'VERIFIED' : hasIdentity(documents) ? 'DOCUMENTED' : data['idNumber'] ? 'DECLARED' : 'MISSING';
  const company: TrustLevel = official ? 'OFFICIAL' : reviewed ? 'VERIFIED' : form && SUBMITTED.includes(form.status) ? 'DOCUMENTED' : form ? 'DECLARED' : 'MISSING';
  const leaseDoc = documents.some(d => /bail|lease|plan de localisation/i.test(d.name));
  const seat: TrustLevel = leaseDoc && reviewed ? 'VERIFIED' : leaseDoc ? 'DOCUMENTED' : data['address'] ? 'DECLARED' : 'MISSING';
  const overdue = deadlines(records).some(d => d.overdue);
  const tracked = records.some(r => r.kind === 'obligations');
  const obligations: TrustLevel = !tracked ? 'MISSING' : overdue ? 'DECLARED' : records.some(r => r.kind === 'obligations' && r.status === 'CLOSED' && r.data['proofDocumentId']) ? 'DOCUMENTED' : 'DECLARED';
  return [
    { id: 'identity', label: 'Identité du dirigeant', level: identity },
    // UX-012 : avant la preuve officielle, c'est le dossier qui est contrôlé, pas l'existence de l'entreprise.
    { id: 'company', label: official ? 'Existence de l’entreprise' : 'Dossier de création', level: company },
    { id: 'seat', label: 'Siège et bail', level: seat },
    { id: 'obligations', label: 'Échéances suivies', level: obligations },
  ];
}
