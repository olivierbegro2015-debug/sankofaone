// Back-office « Administrations » (Côte d'Ivoire): the 30 institutional accesses grouped by the four modules.
// Browser-safe. `url` is set only for a portal that answered and identified itself when checked on 16 Dec. 2026;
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
}

const i = (id: string, module: Module, institution: string, button: string, use: string, priority: 'HIGH' | 'MEDIUM', url: string | null, extra: Partial<Institution> = {}): Institution =>
  ({ id, module, institution, button, use, priority, url, ...extra });
const queue: Partial<Institution> = { tool: { tab: 'queue' }, toolLabel: 'File des dossiers' };

export const INSTITUTIONS: readonly Institution[] = [
  i('cepici', 'CREATE', 'CEPICI', '225Invest', 'Création d’entreprise et réservation de dénomination', 'HIGH', 'https://www.225invest.ci', { launch: 1, ...queue }),
  i('rccm', 'CREATE', 'Tribunal de commerce', 'RCCM', 'Immatriculation, modification, radiation et extraits', 'HIGH', 'https://etribcomweb.tcabidjan.ci/', { launch: 2, tool: { tab: 'changes' }, toolLabel: 'Modifications' }),
  i('dgi-dfe', 'CREATE', 'Direction générale des impôts', 'DGI', 'DFE, identification et situation fiscale', 'HIGH', null, { launch: 3, tool: { tab: 'integrations' }, toolLabel: 'Connexions & API (e-DFE)' }),
  i('ecnps', 'CREATE', 'CNPS', 'e-CNPS', 'Immatriculation employeur et salariés', 'HIGH', 'https://e.cnps.ci', { launch: 6 }),
  i('inspection', 'CREATE', 'Inspection du travail', 'Déclaration d’établissement', 'Ouverture et suivi administratif', 'HIGH', null, { launch: 7, ...queue }),
  i('oneci', 'CREATE', 'ONECI', 'Identification', 'Vérification d’identité selon habilitation', 'MEDIUM', 'https://www.oneci.ci', queue),
  i('laposte', 'CREATE', 'La Poste de Côte d’Ivoire', 'Adresse postale', 'Boîte postale et adressage', 'MEDIUM', 'https://www.laposte.ci'),
  i('pnri', 'CREATE', 'Ministère du Commerce', 'PNRI', 'Parcours de formalisation du secteur informel', 'HIGH', null, { launch: 9, tool: { href: '/transition' }, toolLabel: 'Parcours « Mon activité, mon avenir »' }),
  i('cnmci', 'CREATE', 'Chambre nationale de métiers', 'Artisanat', 'Immatriculation et carte professionnelle d’artisan', 'MEDIUM', null),
  i('interieur', 'CREATE', 'Ministère de l’Intérieur', 'Associations', 'Constitution et suivi des associations', 'MEDIUM', null, { tool: { href: '/osc' }, toolLabel: 'Parcours associations' }),

  i('eimpots', 'MANAGE', 'DGI', 'e-Impôts', 'Déclarations et paiements fiscaux', 'HIGH', 'https://e-impots.gouv.ci', { launch: 4 }),
  i('fne', 'MANAGE', 'DGI', 'FNE', 'Facturation normalisée électronique', 'HIGH', null, { launch: 5 }),
  i('etats', 'MANAGE', 'DGI', 'États financiers', 'Suivi du dépôt des états financiers', 'HIGH', null),
  i('cnps-cotis', 'MANAGE', 'CNPS', 'Cotisations sociales', 'Déclarations, paiements et attestations', 'HIGH', 'https://e.cnps.ci'),
  i('cnam', 'MANAGE', 'CNAM', 'CMU', 'Suivi de la couverture maladie', 'MEDIUM', 'https://ipscnam.ci'),
  i('fdfp', 'MANAGE', 'FDFP', 'Formation professionnelle', 'Taxes et financement de formations', 'MEDIUM', 'https://fdfp.ci'),
  i('tresor', 'MANAGE', 'Trésor public', 'TrésorPay', 'Paiements administratifs compatibles', 'MEDIUM', null),
  i('douanes', 'MANAGE', 'Douanes ivoiriennes', 'Douanes', 'Formalités douanières', 'MEDIUM', 'https://www.douanes.ci'),

  i('ejustice', 'SECURE', 'Ministère de la Justice', 'e-Justice', 'Documents et démarches judiciaires disponibles', 'HIGH', 'https://www.e-justice.ci', queue),
  i('rbe', 'SECURE', 'Registre des bénéficiaires effectifs', 'Bénéficiaires effectifs', 'Déclaration et actualisation', 'HIGH', null, { launch: 10 }),
  i('marques', 'SECURE', 'OIPI / OAPI', 'Protection des marques', 'Marques, brevets, dessins et modèles', 'HIGH', 'https://oapi.int'),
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
