// Espaces partenaires — visite en mode test pour l'équipe Legalis Africa (back-office « Partenaires »).
// Each profession sees its own tabs (billets d'avion, rendez-vous, clients…) with local sample data only.
// Every partner read is answered here, every write is refused: nothing is saved and nothing is sent.
import { ApiRequestError } from './api';
import { L } from './appI18n';
import { COUNTRIES } from './countries';
import { CLIENT_STAGE_LABEL } from './partnerClientele';
import { AGENCY_PROFESSIONS, CI_ONLY_PROFESSIONS, PROFESSION_LABELS } from './partnerProfessions';
import { contractLang } from './partnerContract';
import { stateDeskDemoRoute } from './stateDeskDemo';

/** Agencies (GUDE-PME…) work in the « Guichets agences » visit, which already exists. */
export const PARTNER_DEMO_PROFESSIONS = Object.keys(PROFESSION_LABELS).filter(p => !AGENCY_PROFESSIONS.includes(p));
export const PARTNER_DEMO_ORG = 'Cabinet d’exemple';
const DAY = 86_400_000;
export const PARTNER_DEMO_REFUSED = 'Mode test : rien n’est enregistré ni envoyé. Cette action marche seulement dans un vrai espace partenaire.';

/** FENACCI, UCCI and GUDE-PME only work in Côte d'Ivoire: the visit follows the same rule as the sign-up. */
export const demoCountry = (profession: string, country: string) => CI_ONLY_PROFESSIONS.includes(profession) ? 'CI' : country.toUpperCase();

export function partnerDemo(profession: string, countryCode: string, now = Date.now()) {
  const country = demoCountry(profession, countryCode);
  const c = COUNTRIES.find(x => x.code === country);
  const currency = c?.currency ?? 'XOF';
  const cfa = currency === 'XOF' || currency === 'XAF';
  const iso = (t: number) => new Date(t).toISOString();
  const date = (d: number) => iso(now + d * DAY).slice(0, 10);
  const slot = (d: number, h: number) => { const x = new Date(now + d * DAY); x.setHours(h, 0, 0, 0); return x.toISOString(); };
  const app = { profession, organization: PARTNER_DEMO_ORG, country, registrationNumber: 'TEST-0000', phone: '+000 00 00 00 00', message: null, status: 'APPROVED' as const, reviewNote: null };
  const contract = { status: 'COUNTERSIGNED' as const, version: 'mode-test', lang: contractLang(country), basis: c?.ohada ? 'OHADA' as const : 'NATIONAL' as const, country, title: L('Convention de partenariat (exemple)'), refs: L('Exemple — aucune convention réelle'), draftId: null, signedId: null, countersignedId: null, signedAt: iso(now - 30 * DAY), signerName: 'Partenaire d’exemple', countersignedAt: iso(now - 29 * DAY) };
  const biz = (n: number) => [['Maquis Chez Adjoua', 'Abidjan'], ['Brou Transport', 'Bouaké'], ['Mariam Agro', 'Bouaké'], ['SK Bâtiment', 'Abidjan']][n % 4]!;
  const appointment = (n: number, status: 'REQUESTED' | 'CONFIRMED' | 'DONE', d: number) => ({ id: `demo-rdv-${n}`, businessName: `${biz(n)[0]} (exemple)`, businessCity: biz(n)[1], profession, topic: ['Rédiger les statuts de ma société', 'Contrat de bail du local', 'Déclarations fiscales du trimestre'][n % 3]!, mode: (['visio', 'telephone', 'presentiel'] as const)[n % 3]!, slots: [slot(d, 10), slot(d + 1, 15)], status, scheduledAt: status === 'REQUESTED' ? null : slot(d, 10), fee: status === 'REQUESTED' ? null : 25_000, bookingFee: status === 'REQUESTED' ? null : 2_500, bookingPaidAt: status === 'REQUESTED' ? null : iso(now - DAY), partnerNote: null });
  const amount = cfa ? 650_000 : 1_200;
  const travel = (n: number, status: 'REQUESTED' | 'QUOTED' | 'ACCEPTED' | 'TICKETED', d: number) => ({
    id: `demo-travel-${n}`, origin: ['Abidjan', 'Dakar', 'Douala', 'Lomé'][n % 4]!, destination: ['Paris', 'Casablanca', 'Accra', 'Dubaï'][n % 4]!, departDate: date(d), returnDate: n % 2 ? date(d + 6) : null, travelers: (n % 3) + 1,
    cabin: 'ECONOMY' as const, flexible: n % 2 === 0, purpose: ['Salon professionnel', 'Rendez-vous avec un fournisseur', 'Formation'][n % 3]!, status, agencyName: PARTNER_DEMO_ORG,
    quote: status === 'REQUESTED' ? null : { amount: amount * ((n % 3) + 1), currency, validUntil: date(Math.min(d - 1, 7)), note: 'Exemple : vol direct, 1 bagage en soute.' },
    ticketReference: status === 'TICKETED' ? 'TEST-BILLET-0001' : null, revision: 1, createdAt: iso(now - 2 * DAY),
    businessName: `${biz(n)[0]} (exemple)`, businessCity: biz(n)[1],
    contact: status === 'ACCEPTED' || status === 'TICKETED' ? { travelerNames: 'Voyageur d’exemple', name: 'Dirigeant d’exemple', email: 'dirigeant.exemple@sankofa-test.invalid', phone: null } : null,
  });
  const fees: Record<string, [string, number]> = { notaire: ['Statuts de SARL et formalités', 150_000], avocat: ['Relecture d’un contrat commercial', 75_000], expert_comptable: ['États financiers annuels', 200_000], courtier_assurance: ['Assurance multirisque du local', 40_000], banque: ['Ouverture d’un compte professionnel', 0], agence_voyage: ['Organisation d’un voyage d’affaires', 20_000] };
  const [title, price] = fees[profession] ?? ['Accompagnement d’une entreprise', 50_000];
  return {
    country,
    app, contract,
    services: [{ id: 'demo-svc-1', title: `${title} (exemple)`, description: 'Prestation d’exemple affichée seulement pendant la visite.', price, bookingFee: Math.round(price * 0.1), delayDays: 5, profession, active: true }, { id: 'demo-svc-2', title: 'Rendez-vous conseil (exemple)', description: 'Prestation d’exemple masquée.', price: 15_000, bookingFee: 1_500, delayDays: 2, profession, active: false }],
    orders: [{ id: 'demo-order-1', businessName: `${biz(0)[0]} (exemple)`, businessCity: biz(0)[1], title: `${title} (exemple)`, price, bookingFee: Math.round(price * 0.1), note: 'Exemple : disponible le matin.', status: 'PAID' as const }, { id: 'demo-order-2', businessName: `${biz(3)[0]} (exemple)`, businessCity: biz(3)[1], title: `${title} (exemple)`, price, bookingFee: Math.round(price * 0.1), note: null, status: 'ACCEPTED' as const }],
    appointments: { open: [appointment(1, 'REQUESTED', 2), appointment(2, 'REQUESTED', 4)], mine: [appointment(3, 'CONFIRMED', 1), appointment(4, 'DONE', -5)] },
    travel: { open: [travel(1, 'REQUESTED', 20), travel(2, 'REQUESTED', 35)], mine: [travel(3, 'QUOTED', 15), travel(4, 'ACCEPTED', 10), travel(5, 'TICKETED', 6)] },
    portfolio: [0, 1, 2].map(n => ({ id: `demo-client-${n}`, name: `${biz(n)[0]} (exemple)`, legalForm: ['SARLU', 'SARL', 'EI'][n]!, country, city: biz(n)[1], openObligations: 3 - n, invoicesInReview: n, draftEntries: 4 - n, entriesInReview: n + 1 })),
    batches: [{ id: 'demo-batch-1', label: 'Coopérative des couturières (exemple)', country, billing: 'ENTREPRENEUR' as const, conventionReference: null, createdAt: iso(now - 6 * DAY), billable: 1,
      items: [['Awa', 'Couture', 'INVITED', 'Invitation envoyée'], ['Koffi', 'Garage', 'DOSSIER', 'Dossier en préparation'], ['Fatou', 'Coiffure', 'REGISTERED', 'Immatriculation prouvée']].map(([firstName, activity, stage, stageLabel], i) => ({ id: `demo-item-${i}`, firstName: firstName!, activity: activity!, city: biz(i)[1], stage: stage!, stageLabel: stageLabel! })) }],
    clientele: {
      country, code: 'DEMO0000', rateBp: 0,
      clients: ([['Awa', 'LINK', 'CREATING'], ['Koffi', 'CREATED', 'CREATED'], ['Fatou', 'BATCH', 'MANAGING'], ['Moussa', 'LINK', 'GROWING']] as const).map(([firstName, source, stage], i) => ({ id: `demo-ref-${i}`, firstName, source, since: iso(now - (20 - i * 4) * DAY), stage, stageLabel: CLIENT_STAGE_LABEL[stage], businesses: 1, commission: 0 })),
      commissions: { due: 0, paid: 0, items: [] },
      owned: [{ id: 'demo-owned-1', name: `${biz(4)[0]} (exemple)`, country, linkExpiresAt: null }],
    },
    api: { apps: [{ publicId: 'demo_app_0001', name: 'Logiciel du cabinet (exemple)', family: 'PARTNER', countries: [country], scopes: ['catalog:read'], keyPrefix: 'test', status: 'ACTIVE', lastUsedAt: iso(now - DAY), grants: 2, calls30d: 120, errors30d: 1, submissions: {} }], requests: [{ id: 'demo-req-1', appName: 'Logiciel du cabinet (exemple)', family: 'PARTNER', scopes: ['catalog:read'], status: 'APPROVED', reviewNote: '', createdAt: iso(now - 40 * DAY) }] },
  };
}

/** Answers the partner-space reads during the visit, refuses every write, lets other reads through. */
export function partnerDemoRoute(profession: string, country: string) {
  const data = partnerDemo(profession, country);
  const state = profession === 'administration' ? stateDeskDemoRoute('AGENT') : null;
  const refuse = (m: string) => Promise.reject(new ApiRequestError(L(m), 409, 'DEMO'));
  const reads: Record<string, unknown> = {
    '/v2/partner/me': data.app, '/v2/partner/contract': data.contract, '/v2/partner/services': data.services, '/v2/partner/orders': data.orders,
    '/v2/partner/appointments': data.appointments, '/v2/partner/travel': data.travel, '/v2/partner/portfolio': data.portfolio,
    '/v2/partner/batches': data.batches, '/v2/partner/api': data.api, '/v2/partner/clientele': data.clientele,
  };
  return (method: string, path: string): Promise<unknown> | undefined => {
    if (method !== 'GET') return refuse(PARTNER_DEMO_REFUSED);
    const p = path.split('?')[0]!;
    if (p.startsWith('/v2/state')) return state ? state(method, p) : refuse('Mode test : cette partie s’ouvre seulement dans un vrai espace.');
    if (!p.startsWith('/v2/partner') && !p.startsWith('/v2/businesses/demo-')) return undefined;
    return p in reads ? Promise.resolve(reads[p]) : refuse('Mode test : cette partie s’ouvre seulement dans un vrai espace.');
  };
}
