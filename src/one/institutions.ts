// Back-office « Administrations » (Côte d'Ivoire): the 30 institutional accesses grouped by the four modules.
// Browser-safe. `url` is set only for a portal that answered and identified itself when checked on 16 Dec. 2026,
// or (confirmed: 'OWNER') for an official address the owner confirmed while it did not answer our automatic check;
// every other access is an internal procedure until its portal is confirmed. Nothing here files, signs or
// calls an administration: an automatic link exists only after a signed agreement (see connectors.ts).
export type Module = 'CREATE' | 'MANAGE' | 'SECURE' | 'GROW';
export const MODULE_LABEL: Record<Module, string> = { CREATE: 'Créer', MANAGE: 'Gérer', SECURE: 'Sécuriser', GROW: 'Développer' };
export const MODULES: Module[] = ['CREATE', 'MANAGE', 'SECURE', 'GROW'];
/** Back-office tab or public page where SANKOFA ONE already handles this procedure. */
export type InternalTool = { tab: 'queue' | 'changes' | 'desks' | 'docs' | 'integrations' } | { href: string };
export interface Institution {
  id: string; module: Module; institution: string; button: string; use: string;
  priority: 'HIGH' | 'MEDIUM'; launch?: number; url: string | null; tool?: InternalTool; toolLabel?: string;
  /** Address confirmed by the owner (16 Dec. 2026) but not reachable from our automatic check. */
  confirmed?: 'OWNER';
  /** Second official portal of the same access (e.g. the regional office next to the national one). */
  more?: { label: string; url: string };
}

const i = (id: string, module: Module, institution: string, button: string, use: string, priority: 'HIGH' | 'MEDIUM', url: string | null, extra: Partial<Institution> = {}): Institution =>
  ({ id, module, institution, button, use, priority, url, ...extra });
const queue: Partial<Institution> = { tool: { tab: 'queue' }, toolLabel: 'File des dossiers' };

export const INSTITUTIONS: readonly Institution[] = [
  i('cepici', 'CREATE', 'CEPICI', '225Invest', 'Création d’entreprise et réservation de dénomination', 'HIGH', 'https://www.225invest.ci', { launch: 1, ...queue }),
  i('rccm', 'CREATE', 'Tribunal de commerce', 'RCCM', 'Immatriculation, modification, radiation et extraits', 'HIGH', 'https://etribcomweb.tcabidjan.ci/', { launch: 2, tool: { tab: 'changes' }, toolLabel: 'Modifications' }),
  i('dgi-dfe', 'CREATE', 'Direction générale des impôts', 'DGI', 'DFE, identification et situation fiscale', 'HIGH', 'https://www.dgi.gouv.ci', { confirmed: 'OWNER', launch: 3, tool: { tab: 'integrations' }, toolLabel: 'Connexions & API (e-DFE)' }),
  i('ecnps', 'CREATE', 'CNPS', 'e-CNPS', 'Immatriculation employeur et salariés', 'HIGH', 'https://e.cnps.ci', { launch: 6 }),
  i('inspection', 'CREATE', 'Inspection du travail', 'Déclaration d’établissement', 'Ouverture et suivi administratif', 'HIGH', null, { launch: 7, ...queue }),
  i('oneci', 'CREATE', 'ONECI', 'Identification', 'Vérification d’identité selon habilitation', 'MEDIUM', 'https://www.oneci.ci', queue),
  i('laposte', 'CREATE', 'La Poste de Côte d’Ivoire', 'Adresse postale', 'Boîte postale et adressage', 'MEDIUM', 'https://www.laposte.ci'),
  i('pnri', 'CREATE', 'Ministère du Commerce', 'PNRI', 'Parcours de formalisation du secteur informel', 'HIGH', null, { launch: 9, tool: { href: '/transition' }, toolLabel: 'Parcours « Mon activité, mon avenir »' }),
  i('cnmci', 'CREATE', 'Chambre nationale de métiers', 'Artisanat', 'Immatriculation et carte professionnelle d’artisan', 'MEDIUM', 'https://cnmci.ci', { confirmed: 'OWNER' }),
  i('interieur', 'CREATE', 'Ministère de l’Intérieur', 'Associations', 'Constitution et suivi des associations', 'MEDIUM', null, { tool: { href: '/osc' }, toolLabel: 'Parcours associations' }),

  i('eimpots', 'MANAGE', 'DGI', 'e-Impôts', 'Déclarations et paiements fiscaux', 'HIGH', 'https://e-impots.gouv.ci', { launch: 4 }),
  i('fne', 'MANAGE', 'DGI', 'FNE', 'Facturation normalisée électronique', 'HIGH', 'https://fne.dgi.gouv.ci', { confirmed: 'OWNER', launch: 5 }),
  i('etats', 'MANAGE', 'DGI', 'États financiers', 'Suivi du dépôt des états financiers', 'HIGH', null),
  i('cnps-cotis', 'MANAGE', 'CNPS', 'Cotisations sociales', 'Déclarations, paiements et attestations', 'HIGH', 'https://e.cnps.ci'),
  i('cnam', 'MANAGE', 'CNAM', 'CMU', 'Suivi de la couverture maladie', 'MEDIUM', 'https://ipscnam.ci'),
  i('fdfp', 'MANAGE', 'FDFP', 'Formation professionnelle', 'Taxes et financement de formations', 'MEDIUM', 'https://fdfp.ci'),
  i('tresor', 'MANAGE', 'Trésor public', 'TrésorPay', 'Paiements administratifs compatibles', 'MEDIUM', 'https://pay.tresor.gouv.ci'),
  i('douanes', 'MANAGE', 'Douanes ivoiriennes', 'Douanes', 'Formalités douanières', 'MEDIUM', 'https://www.douanes.ci'),

  i('ejustice', 'SECURE', 'Ministère de la Justice', 'e-Justice', 'Documents et démarches judiciaires disponibles', 'HIGH', 'https://www.e-justice.ci', queue),
  i('rbe', 'SECURE', 'Registre des bénéficiaires effectifs', 'Bénéficiaires effectifs', 'Déclaration et actualisation', 'HIGH', null, { launch: 10 }),
  i('marques', 'SECURE', 'OIPI / OAPI', 'Protection des marques', 'Marques, brevets, dessins et modèles', 'HIGH', 'https://oipi.ci', { more: { label: 'OAPI', url: 'https://oapi.int' } }),
  i('artci', 'SECURE', 'ARTCI', 'Données personnelles', 'Formalités de protection des données', 'HIGH', 'https://artci.ci'),
  i('elicences', 'SECURE', 'CEPICI', 'e-Licences', 'Autorisations et permis d’affaires', 'HIGH', 'https://www.225invest.ci', { launch: 11 }),
  i('jo', 'SECURE', 'Journal officiel / annonces légales', 'Publications légales', 'Suivi des publications obligatoires', 'MEDIUM', null),
  i('transports', 'SECURE', 'Ministère des Transports', 'Registre des transporteurs', 'Agréments et cartes de transporteur', 'MEDIUM', 'https://www.transports.gouv.ci'),

  i('gude', 'GROW', 'GUDE-PME', 'Accompagnement et financement', 'Formalisation, structuration et orientation financière', 'HIGH', 'https://gudepme.ci', { launch: 8, tool: { tab: 'desks' }, toolLabel: 'Guichets agences' }),
  i('sigomap', 'GROW', 'DGMP', 'SIGOMAP', 'Accès aux marchés publics', 'HIGH', 'https://www.marchespublics.ci', { launch: 12 }),
  i('guce', 'GROW', 'GUCE', 'Commerce extérieur', 'Importation et exportation', 'HIGH', 'https://guce.gouv.ci'),
  i('cci', 'GROW', 'Chambre de commerce et d’industrie', 'CCI-CI', 'Opportunités commerciales et accompagnement', 'MEDIUM', 'https://www.cci.ci'),
  i('aej', 'GROW', 'Agence Emploi Jeunes', 'Emploi et entrepreneuriat', 'Recrutement et programmes de financement', 'MEDIUM', 'https://agenceemploijeunes.ci'),
];

/** Level 1 = verified portal opened in a new tab; otherwise the access is handled inside SANKOFA ONE. */
export const connectionLevel = (x: Institution): 'REDIRECT' | 'INTERNAL' => (x.url ? 'REDIRECT' : 'INTERNAL');
export type InstitutionFilter = 'ALL' | 'LAUNCH' | Module;
export function filterInstitutions(filter: InstitutionFilter, search = ''): Institution[] {
  const q = search.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const list = INSTITUTIONS.filter(x => (filter === 'ALL' || (filter === 'LAUNCH' ? x.launch !== undefined : x.module === filter))
    && (!q || plain(`${x.institution} ${x.button} ${x.use}`).includes(q)));
  return filter === 'LAUNCH' ? [...list].sort((a, b) => (a.launch ?? 0) - (b.launch ?? 0)) : list;
}

// ---- Fiche par administration : journal interne des opérations (append-only, see institutionOps.server.ts) ----
/** The nine actions of a fiche. PORTAL and HISTORY are read-only; the others add a journal line. */
export const OP_ACTIONS = ['PREPARE', 'TRANSMIT', 'TRACK', 'RETRIEVE', 'PAYMENT', 'REMINDER', 'INFORM'] as const;
export type OpAction = typeof OP_ACTIONS[number];
export const OP_LABEL: Record<OpAction | 'REMINDER_DONE', string> = {
  PREPARE: 'Dossier préparé', TRANSMIT: 'Dossier transmis', TRACK: 'Suivi mis à jour', RETRIEVE: 'Document récupéré',
  PAYMENT: 'Frais payés', REMINDER: 'Relance prévue', REMINDER_DONE: 'Relance faite', INFORM: 'Client informé',
};
export const OP_BUTTON: Record<OpAction, string> = {
  PREPARE: 'Préparer le dossier', TRANSMIT: 'Transmettre', TRACK: 'Suivre', RETRIEVE: 'Récupérer',
  PAYMENT: 'Paiement', REMINDER: 'Relancer', INFORM: 'Informer le client',
};
export interface Operation {
  id: string; institutionId: string; action: OpAction | 'REMINDER_DONE'; subject: string; reference: string; note: string;
  amountFcfa: number | null; dueOn: string | null; closes: string | null; by: string; at: string;
}
export interface OperationInput { action: OpAction; subject: string; reference: string; note: string; amountFcfa: number | null; dueOn: string | null }
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** First problem of a journal line, or null. `today` is YYYY-MM-DD. Amounts are whole FCFA; a reminder needs a date from today on. */
export function operationError(i: OperationInput, today: string): string | null {
  if (!(OP_ACTIONS as readonly string[]).includes(i.action)) return 'Action inconnue.';
  if (i.subject.trim().length < 2 || i.subject.length > 120) return 'Indique l’entreprise ou le dossier concerné.';
  if (i.reference.length > 120 || i.note.length > 600) return 'Texte trop long.';
  if (i.action === 'PAYMENT') {
    if (i.amountFcfa === null || !Number.isInteger(i.amountFcfa) || i.amountFcfa <= 0 || i.amountFcfa > 100_000_000) return 'Indique le montant payé en FCFA.';
    if (!i.reference.trim()) return 'Indique la référence du reçu.';
  } else if (i.amountFcfa !== null) return 'Un montant ne se note que pour un paiement.';
  if (i.action === 'REMINDER') {
    if (!i.dueOn || !DATE.test(i.dueOn) || Number.isNaN(Date.parse(i.dueOn)) || i.dueOn < today) return 'Choisis une date de relance à partir d’aujourd’hui.';
  } else if (i.dueOn !== null) return 'Une date ne se note que pour une relance.';
  return null;
}
/** Reminders not yet marked done, earliest first; `late` when the date is before today. */
export function openReminders(ops: readonly Operation[], today: string): (Operation & { late: boolean })[] {
  const closed = new Set(ops.filter(o => o.action === 'REMINDER_DONE').map(o => o.closes));
  return ops.filter(o => o.action === 'REMINDER' && !closed.has(o.id))
    .map(o => ({ ...o, late: (o.dueOn ?? '') < today }))
    .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''));
}
/** Total of the administrative fees noted in the journal. */
export const paidTotal = (ops: readonly Operation[]) => ops.reduce((n, o) => n + (o.action === 'PAYMENT' ? o.amountFcfa ?? 0 : 0), 0);
