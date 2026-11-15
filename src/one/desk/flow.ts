// Guichet numérique V6.1 : les 16 étapes du suivi, calculées seulement à partir des faits enregistrés côté serveur
// (recensement, dossier, statut de la formalisation, scan signé, frais, retours de l'administration, remise).
// Three notions stay separate: the automatic check, the agency's legal control, and the official decision/proof.

export const FLOW = [
  { id: 'RECENSE', label: 'Recensé' },
  { id: 'DIAGNOSTIC', label: 'Situation analysée' },
  { id: 'ORIENTATION_VALIDEE', label: 'Parcours choisi' },
  { id: 'DOSSIER_OUVERT', label: 'Dossier ouvert' },
  { id: 'PIECES_MANQUANTES', label: 'Pièces manquantes' },
  { id: 'DOSSIER_COMPLET', label: 'Dossier complet' },
  { id: 'CONTROLE_JURIDIQUE', label: 'Contrôle juridique' },
  { id: 'ACTES_A_SIGNER', label: 'Actes à signer' },
  { id: 'PRET_A_DEPOT', label: 'Prêt pour le dépôt' },
  { id: 'TRANSMIS', label: 'Déposé' },
  { id: 'EN_INSTRUCTION', label: 'En traitement à l’administration' },
  { id: 'COMPLEMENT_DEMANDE', label: 'Complément demandé' },
  { id: 'IMMATRICULATION_CONFIRMEE', label: 'Immatriculation confirmée' },
  { id: 'REFUS_OFFICIEL', label: 'Refus officiel' },
  { id: 'DOCUMENTS_REMIS', label: 'Documents remis' },
  { id: 'ACCOMPAGNEMENT_ACTIF', label: 'Accompagnement en cours' },
] as const;
export type FlowStatus = (typeof FLOW)[number]['id'];
export const flowLabel = (s: string) => FLOW.find(f => f.id === s)?.label ?? s;
export const isFlowStatus = (s: unknown): s is FlowStatus => FLOW.some(f => f.id === s);

export type FlowFacts = {
  diagnosedAt: string | null; orientationValidatedAt: string | null; dossierOpened: boolean;
  record: { status: string; complete: boolean } | null;
  signedScan: boolean; entrepreneurDue: number;
  instructionAt: string | null; complementOpen: boolean; refusalAt: string | null;
  delivered: boolean; followupStartedAt: string | null;
};
export type Blocker = 'SIGNATURE' | 'PAYMENT';
/** Current step and what still blocks the next one. Pure: same facts, same answer. */
export function flowStatus(f: FlowFacts): { status: FlowStatus; blockers: Blocker[] } {
  const r = f.record?.status;
  if (f.followupStartedAt && f.delivered) return { status: 'ACCOMPAGNEMENT_ACTIF', blockers: [] };
  if (f.delivered && r === 'OFFICIAL_PROOF_RECORDED') return { status: 'DOCUMENTS_REMIS', blockers: [] };
  if (r === 'OFFICIAL_PROOF_RECORDED') return { status: 'IMMATRICULATION_CONFIRMEE', blockers: [] };
  if (f.refusalAt) return { status: 'REFUS_OFFICIEL', blockers: [] };
  if (r === 'DEPOSIT_REPORTED') return { status: f.complementOpen ? 'COMPLEMENT_DEMANDE' : f.instructionAt ? 'EN_INSTRUCTION' : 'TRANSMIS', blockers: [] };
  if (r === 'APPROVED' || r === 'PREPARED') {
    const blockers: Blocker[] = [];
    if (!f.signedScan) blockers.push('SIGNATURE');
    if (f.entrepreneurDue > 0) blockers.push('PAYMENT');
    return { status: blockers.length ? 'ACTES_A_SIGNER' : 'PRET_A_DEPOT', blockers };
  }
  if (r === 'IN_REVIEW') return { status: 'CONTROLE_JURIDIQUE', blockers: [] };
  if (r === 'DRAFT') return { status: f.record!.complete ? 'DOSSIER_COMPLET' : 'PIECES_MANQUANTES', blockers: [] };
  if (f.dossierOpened) return { status: 'DOSSIER_OUVERT', blockers: [] };
  if (f.orientationValidatedAt) return { status: 'ORIENTATION_VALIDEE', blockers: [] };
  if (f.diagnosedAt) return { status: 'DIAGNOSTIC', blockers: [] };
  return { status: 'RECENSE', blockers: [] };
}

/** Milestones after a status change: the first time each step is reached is kept, never moved. */
export function withMilestone(milestones: Record<string, string>, status: FlowStatus, at: string): Record<string, string> {
  return milestones[status] ? milestones : { ...milestones, [status]: at };
}

export type FlowAction = 'diagnose' | 'orient' | 'open' | 'instruction' | 'complement' | 'complement-resolved' | 'refusal' | 'delivered' | 'followup' | 'abandon' | 'resume';
const WHEN: Record<FlowAction, readonly FlowStatus[]> = {
  diagnose: ['RECENSE', 'DIAGNOSTIC', 'ORIENTATION_VALIDEE'],
  orient: ['DIAGNOSTIC', 'ORIENTATION_VALIDEE'],
  open: ['ORIENTATION_VALIDEE'],
  instruction: ['TRANSMIS'],
  complement: ['TRANSMIS', 'EN_INSTRUCTION'],
  'complement-resolved': ['COMPLEMENT_DEMANDE'],
  refusal: ['TRANSMIS', 'EN_INSTRUCTION', 'COMPLEMENT_DEMANDE'],
  delivered: ['IMMATRICULATION_CONFIRMEE'],
  followup: ['DOCUMENTS_REMIS'],
  abandon: ['RECENSE', 'DIAGNOSTIC', 'ORIENTATION_VALIDEE', 'DOSSIER_OUVERT', 'PIECES_MANQUANTES', 'DOSSIER_COMPLET', 'ACTES_A_SIGNER', 'PRET_A_DEPOT', 'COMPLEMENT_DEMANDE', 'REFUS_OFFICIEL'],
  resume: FLOW.map(f => f.id),
};
/** Whether an agent action is possible now (the engine re-checks it with the facts it reloads). */
export function flowActionAllowed(action: FlowAction, status: FlowStatus, abandoned: boolean, path: string | null = null): boolean {
  if (action === 'resume') return abandoned;
  if (abandoned) return false;
  if (action === 'open' && path !== 'FORMALIZE') return false;
  return WHEN[action].includes(status);
}

/** Internal follow-up landmarks (days without change before a dossier counts as late). Not a legal deadline. */
export const FLOW_SLA_DAYS: Partial<Record<FlowStatus, number>> = {
  RECENSE: 2, DIAGNOSTIC: 2, ORIENTATION_VALIDEE: 3, DOSSIER_OUVERT: 3, PIECES_MANQUANTES: 7, DOSSIER_COMPLET: 1, CONTROLE_JURIDIQUE: 1,
  ACTES_A_SIGNER: 3, PRET_A_DEPOT: 3, TRANSMIS: 15, EN_INSTRUCTION: 15, COMPLEMENT_DEMANDE: 7, IMMATRICULATION_CONFIRMEE: 7,
};
export function isLate(row: { status: string; statusAt: string; abandonedAt: string | null; path: string | null }, now: number): boolean {
  if (row.abandonedAt) return false;
  if (row.status === 'ORIENTATION_VALIDEE' && row.path !== 'FORMALIZE') return false;
  const days = FLOW_SLA_DAYS[row.status as FlowStatus];
  return days !== undefined && now - Date.parse(row.statusAt) > days * 86_400_000;
}
