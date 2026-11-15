// Guichet de l'État — visite en mode test pour l'équipe Legalis Africa (back-office « Guichets État »).
// Local sample files only, actions computed by the shared rules in stateDesk.ts; every write is refused.
import { ApiRequestError } from './api';
import { L } from './appI18n';
import { availableActions, type FilingStatus } from './stateDesk';
import { DEMO_REFUSED } from './desk/demo';

export type StateDemoRole = 'AGENT' | 'VALIDATOR' | 'MANAGER';
export const STATE_DEMO_ROLES: { id: StateDemoRole; label: string }[] = [
  { id: 'AGENT', label: 'Agent' }, { id: 'VALIDATOR', label: 'Validateur' }, { id: 'MANAGER', label: 'Responsable' },
];
const DAY = 86_400_000;
const ME = 'demo-state-visitor';
const FILES: { n: number; status: FilingStatus; name: string; form: string; city: string; activity: string; days: number; proposedBy: string | null; assigned: string | null }[] = [
  { n: 1, status: 'RECEIVED', name: 'Ami Distribution', form: 'SARLU', city: 'Abidjan', activity: 'Commerce de vivriers', days: 0, proposedBy: null, assigned: null },
  { n: 2, status: 'IN_PROGRESS', name: 'Brou Transport', form: 'SARLU', city: 'Bouaké', activity: 'Livraison à moto', days: 1, proposedBy: null, assigned: 'Agent Kouadio (exemple)' },
  { n: 3, status: 'NEEDS_INFO', name: 'Yao Menuiserie', form: 'EI', city: 'Abidjan', activity: 'Menuiserie', days: 3, proposedBy: null, assigned: 'Agent Kouadio (exemple)' },
  { n: 4, status: 'PROPOSED', name: 'Mariam Agro', form: 'SARL', city: 'Bouaké', activity: 'Transformation de manioc', days: 2, proposedBy: 'demo-other-agent', assigned: 'Agent Kouadio (exemple)' },
  { n: 5, status: 'VALIDATED', name: 'SK Bâtiment', form: 'SARLU', city: 'Abidjan', activity: 'Maçonnerie', days: 6, proposedBy: 'demo-other-agent', assigned: 'Agent Kouadio (exemple)' },
];

export function stateDeskDemo(role: StateDemoRole, now = Date.now()) {
  const iso = (t: number) => new Date(t).toISOString();
  const deskRole = role === 'AGENT' ? 'AGENT' : 'VALIDATOR';
  const desk = { administrationId: 'demo-admin', organization: 'Administration d’exemple', country: 'CI', role: deskRole, manager: role === 'MANAGER', name: 'Visite de l’équipe Legalis Africa' } as const;
  const details = FILES.map(f => ({
    id: `demo-filing-${f.n}`, reference: `TEST-ETAT-${String(f.n).padStart(4, '0')}`, status: f.status, businessName: f.name, legalForm: f.form, city: f.city,
    transmittedAt: iso(now - (f.days + 1) * DAY), assignedName: f.assigned, proposedName: f.proposedBy ? 'Agent Kouadio (exemple)' : null, updatedAt: iso(now - f.days * DAY),
    activity: f.activity, title: `Création de ${f.name}`,
    summary: [{ label: 'Forme', value: f.form }, { label: 'Ville', value: f.city }, { label: 'Activité', value: f.activity }, { label: 'Dirigeant', value: 'Entrepreneur d’exemple' }],
    proposalNote: f.status === 'PROPOSED' || f.status === 'VALIDATED' ? 'Exemple : dossier complet, pièces conformes.' : null,
    infoRequest: f.status === 'NEEDS_INFO' ? 'Exemple : le bail signé manque.' : null,
    decisionNote: null, decidedName: f.status === 'VALIDATED' ? 'Validateur d’exemple' : null,
    officialReference: f.status === 'VALIDATED' ? 'TEST-RCCM-0000' : null, officialDate: f.status === 'VALIDATED' ? iso(now - f.days * DAY).slice(0, 10) : null,
    documents: [],
    events: [{ actorName: 'Sankofa One', actorRole: 'STAFF', action: 'TRANSMIT', from: null, to: 'RECEIVED', note: null, at: iso(now - (f.days + 1) * DAY) }],
    actions: availableActions(deskRole, f.status, ME, f.proposedBy), revision: 1,
  }));
  const agents = [
    { id: 'demo-sa-1', name: 'Agent Kouadio (exemple)', email: 'agent.exemple@sankofa-test.invalid', role: 'AGENT', active: true, createdAt: iso(now - 20 * DAY) },
    { id: 'demo-sa-2', name: 'Validateur d’exemple', email: 'validateur.exemple@sankofa-test.invalid', role: 'VALIDATOR', active: true, createdAt: iso(now - 20 * DAY) },
  ];
  return { desk, details, agents };
}

/** Answers the State desk reads during the visit; refuses every write; lets other reads through. */
export function stateDeskDemoRoute(role: StateDemoRole) {
  const data = stateDeskDemo(role);
  const refuse = (m: string) => Promise.reject(new ApiRequestError(L(m), 409, 'DEMO'));
  return (method: string, path: string): Promise<unknown> | undefined => {
    if (method !== 'GET') return refuse(DEMO_REFUSED);
    if (!path.startsWith('/v2/state')) return undefined;
    if (path === '/v2/state/me') return Promise.resolve({ desk: data.desk, reason: null });
    if (path === '/v2/state/filings') return Promise.resolve({ items: data.details.map(({ id, reference, status, businessName, legalForm, city, transmittedAt, assignedName, proposedName, updatedAt }) => ({ id, reference, status, businessName, legalForm, city, transmittedAt, assignedName, proposedName, updatedAt })) });
    if (path === '/v2/state/agents') return Promise.resolve(data.agents);
    const d = data.details.find(x => path === `/v2/state/filings/${x.id}`);
    return d ? Promise.resolve(d) : refuse('Mode test : cette partie s’ouvre seulement avec un vrai dossier.');
  };
}
