// Espace des agents de l'État (guichet numérique) — règles pures, partagées par le moteur, l'écran et les tests.
// Sankofa One reçoit, prépare et transmet ; seule l'administration valide et délivre. La validation finale est faite
// par un validateur de l'administration, différent de l'agent qui a instruit le dossier (quatre yeux).

export const FILING_STATUSES = ['RECEIVED', 'IN_PROGRESS', 'NEEDS_INFO', 'PROPOSED', 'VALIDATED', 'REJECTED'] as const;
export type FilingStatus = (typeof FILING_STATUSES)[number];
export const OPEN_FILING_STATUSES: readonly FilingStatus[] = ['RECEIVED', 'IN_PROGRESS', 'NEEDS_INFO', 'PROPOSED'];
export const FILING_LABEL: Record<FilingStatus, string> = {
  RECEIVED: 'Nouveau', IN_PROGRESS: 'En traitement', NEEDS_INFO: 'Complément demandé', PROPOSED: 'À valider', VALIDATED: 'Validé et délivré', REJECTED: 'Refusé',
};

/** Rôles dans l'espace : agent (instruit), validateur (décide et délivre), équipe Sankofa (renvoie seulement les compléments). */
export type DeskRole = 'AGENT' | 'VALIDATOR' | 'STAFF';
export const AGENT_ROLES = ['AGENT', 'VALIDATOR'] as const;
export const ROLE_LABEL: Record<DeskRole, string> = { AGENT: 'Agent', VALIDATOR: 'Validateur', STAFF: 'Équipe Sankofa One' };

export type FilingAction = 'TAKE' | 'REQUEST_INFO' | 'PROPOSE' | 'VALIDATE' | 'REJECT' | 'RESUBMIT';
const FROM: Record<FilingAction, readonly FilingStatus[]> = {
  TAKE: ['RECEIVED'],
  REQUEST_INFO: ['RECEIVED', 'IN_PROGRESS', 'PROPOSED'],
  PROPOSE: ['RECEIVED', 'IN_PROGRESS'],
  VALIDATE: ['PROPOSED'],
  REJECT: ['PROPOSED'],
  RESUBMIT: ['NEEDS_INFO'],
};
export const ACTION_TO: Record<FilingAction, FilingStatus> = { TAKE: 'IN_PROGRESS', REQUEST_INFO: 'NEEDS_INFO', PROPOSE: 'PROPOSED', VALIDATE: 'VALIDATED', REJECT: 'REJECTED', RESUBMIT: 'IN_PROGRESS' };
const ALLOWED: Record<DeskRole, readonly FilingAction[]> = {
  AGENT: ['TAKE', 'REQUEST_INFO', 'PROPOSE'],
  VALIDATOR: ['TAKE', 'REQUEST_INFO', 'PROPOSE', 'VALIDATE', 'REJECT'],
  // L'équipe Sankofa ne décide jamais : elle renvoie seulement un dossier complété par l'entrepreneur.
  STAFF: ['RESUBMIT'],
};
export const isFilingAction = (v: unknown): v is FilingAction => typeof v === 'string' && v in FROM;
export const canAct = (role: DeskRole, action: FilingAction) => ALLOWED[role].includes(action);
/** Actions proposées à l'écran pour ce rôle et cet état (la validation finale est cachée à celui qui a instruit). */
export function availableActions(role: DeskRole, status: FilingStatus, actorId: string, proposedBy: string | null): FilingAction[] {
  return (Object.keys(FROM) as FilingAction[]).filter(a => canAct(role, a) && FROM[a].includes(status) && !((a === 'VALIDATE' || a === 'REJECT') && proposedBy === actorId));
}

export const MIN_NOTE = 10;
export const MAX_NOTE = 2000;
export const MAX_OFFICIAL_FILE = 5 * 1024 * 1024;
export type ActionInput = {
  action: FilingAction; role: DeskRole; status: FilingStatus; actorId: string; proposedBy: string | null;
  note?: string; reference?: string; date?: string; hasPdf?: boolean; confirmed?: boolean; today: string;
};

export function filingActionError(i: ActionInput): string | null {
  if (!canAct(i.role, i.action)) return i.action === 'VALIDATE' || i.action === 'REJECT' ? 'Seul un validateur de l’administration peut prendre la décision finale.' : 'Ton rôle ne permet pas cette action.';
  if (!FROM[i.action].includes(i.status)) return 'Ce dossier n’est plus à cette étape. Actualise la page.';
  const note = (i.note ?? '').trim();
  if (['REQUEST_INFO', 'PROPOSE', 'REJECT'].includes(i.action) && (note.length < MIN_NOTE || note.length > MAX_NOTE)) return i.action === 'REQUEST_INFO' ? 'Écris ce qui manque (10 caractères au moins).' : i.action === 'REJECT' ? 'Écris le motif du refus (10 caractères au moins).' : 'Résume ton contrôle (10 caractères au moins).';
  if (i.action === 'VALIDATE' || i.action === 'REJECT') {
    if (i.proposedBy && i.proposedBy === i.actorId) return 'La décision finale doit être prise par une autre personne que celle qui a instruit le dossier.';
  }
  if (i.action === 'VALIDATE') {
    const ref = (i.reference ?? '').trim();
    if (ref.length < 2 || ref.length > 80) return 'Écris le numéro délivré par l’administration (RCCM ou autre).';
    const d = i.date ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d > i.today) return 'Date de délivrance invalide ou future.';
    if (!i.hasPdf) return 'Joins le document officiel délivré par l’administration (PDF).';
    if (i.confirmed !== true) return 'Confirme que tu valides ce dossier au nom de ton administration.';
  }
  return null;
}

/** Numéro court du dossier au guichet, lisible au téléphone. */
export const filingReference = (id: string) => `GN-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

export const STATE_DESK_NOTICE = 'Sankofa One reçoit et prépare les dossiers. Seule l’administration valide et délivre les documents officiels.';

export type FilingLite = { status: FilingStatus };
export function deskCounts(filings: FilingLite[]): Record<FilingStatus, number> {
  const out = Object.fromEntries(FILING_STATUSES.map(s => [s, 0])) as Record<FilingStatus, number>;
  for (const f of filings) out[f.status] += 1;
  return out;
}

/** Ajout d'un agent par le responsable : adresse d'un compte existant, rôle connu. */
export function agentError(input: { email: unknown; role: unknown }): string | null {
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254) return 'Adresse e-mail invalide.';
  if (!(AGENT_ROLES as readonly string[]).includes(String(input.role))) return 'Choisis le rôle : agent ou validateur.';
  return null;
}

/** Données du dossier montrées aux agents : seulement ce qu'il faut pour instruire (pas les champs internes de Sankofa). */
export const SUMMARY_FIELDS: [string, string][] = [
  ['companyName', 'Nom de l’entreprise'], ['legalForm', 'Forme'], ['activity', 'Activité'], ['capital', 'Capital'], ['city', 'Ville'], ['address', 'Adresse du siège'],
  ['manager', 'Dirigeant'], ['idDocumentType', 'Pièce d’identité'], ['idNumber', 'Numéro de la pièce'], ['idSurname', 'Nom'], ['idGivenNames', 'Prénoms'],
  ['idBirthDate', 'Date de naissance'], ['idNationality', 'Nationalité'], ['contact', 'Contact'],
];
export function filingSummary(data: Record<string, unknown>): { label: string; value: string }[] {
  return SUMMARY_FIELDS.map(([k, label]) => ({ label, value: typeof data[k] === 'string' || typeof data[k] === 'number' ? String(data[k]).trim().slice(0, 300) : '' })).filter(x => x.value);
}

/** Dossier en attente au guichet de l'administration : ni l'équipe Sankofa ni la lecture automatique n'y enregistrent de preuve. */
export const atStateDesk = (status: string, data: Record<string, unknown>) => status === 'DEPOSIT_REPORTED' && typeof data['stateFilingId'] === 'string';
export const STATE_DESK_LOCK = 'Ce dossier est au guichet de l’administration : elle seule le valide et délivre les documents.';
