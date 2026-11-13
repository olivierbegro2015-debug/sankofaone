// Browser-safe catalogue of the outbound API adapters prepared for external services (administrations, finance partners).
// Each adapter stays dormant until its HTTPS address and access key exist server-side; the request shapes below are the
// expected contract, to be aligned with each service's official specification when it is received. A response never
// counts as an official proof: only a document checked by the staff does (see documentStatus.ts).
import { COUNTRIES } from './countries';
import { FORMALITIES } from './countryFormalities';

export type OutboundOp = {
  id: string; label: string; method: 'GET' | 'POST';
  /** Path relative to the service base URL; `{ref}` is replaced by a validated reference. */
  path: string;
  /** true when client data leaves Sankofa One: the staff must confirm the client's written consent. */
  consent: boolean;
};
export type OutboundAdapter = { id: string; env: [url: string, key: string]; ops: OutboundOp[] };

const op = (id: string, label: string, method: 'GET' | 'POST', path: string, consent: boolean): OutboundOp => ({ id, label, method, path, consent });
const deskOps = [op('deposit', 'Transmettre le dossier de création validé', 'POST', 'dossiers', true), op('status', 'Suivre un dossier transmis', 'GET', 'dossiers/{ref}', false)];
const financeOps = [op('submit', 'Transmettre le dossier de l’entreprise', 'POST', 'applications', true), op('status', 'Suivre une demande', 'GET', 'applications/{ref}', false)];

const STATIC_ADAPTERS: OutboundAdapter[] = [
  { id: 'CI_ONECI', env: ['ONECI_API_URL', 'ONECI_API_KEY'], ops: [op('verify-identity', 'Vérifier la CNI du dirigeant', 'POST', 'identity/verifications', true)] },
  { id: 'CI_EJUSTICE', env: ['EJUSTICE_API_URL', 'EJUSTICE_API_KEY'], ops: [op('criminal-record', 'Demander l’extrait de casier judiciaire du dirigeant', 'POST', 'criminal-records/requests', true), op('rccm-check', 'Vérifier un numéro RCCM', 'GET', 'rccm/{ref}', false)] },
  { id: 'CI_LAPOSTE', env: ['LAPOSTE_API_URL', 'LAPOSTE_API_KEY'], ops: [op('domiciliation', 'Demander une domiciliation ou une boîte postale', 'POST', 'domiciliations', true), op('registered-mail', 'Envoyer un acte en recommandé', 'POST', 'registered-mail', true), op('status', 'Suivre une demande', 'GET', 'requests/{ref}', false)] },
  { id: 'CI_DGI', env: ['DGI_API_URL', 'DGI_API_KEY'], ops: [op('fne-certify', 'Demander la certification FNE d’une facture', 'POST', 'fne/invoices', true), op('taxpayer', 'Vérifier un compte contribuable', 'GET', 'taxpayers/{ref}', false)] },
  { id: 'CI_PME', env: ['CIPME_API_URL', 'CIPME_API_KEY'], ops: [op('declaration', 'Transmettre une déclaration d’entreprenant', 'POST', 'declarations', true), op('status', 'Suivre une déclaration', 'GET', 'declarations/{ref}', false)] },
  { id: 'EGUFE', env: ['EGUFE_API_URL', 'EGUFE_API_KEY'], ops: deskOps },
  { id: 'BANKS', env: ['BANKS_API_URL', 'BANKS_API_KEY'], ops: financeOps },
  { id: 'MICROFINANCE', env: ['MICROFINANCE_API_URL', 'MICROFINANCE_API_KEY'], ops: financeOps },
  { id: 'INSURANCE', env: ['INSURANCE_API_URL', 'INSURANCE_API_KEY'], ops: [op('quote', 'Demander un devis d’assurance', 'POST', 'quotes', true), op('status', 'Suivre un devis', 'GET', 'quotes/{ref}', false)] },
];
const DESK_ADAPTERS: OutboundAdapter[] = COUNTRIES.filter(c => c.code !== 'CI' && FORMALITIES[c.code]).map(c => ({ id: `${c.code}_DESK`, env: [`${c.code}_DESK_API_URL`, `${c.code}_DESK_API_KEY`], ops: deskOps }));

export const OUTBOUND: Record<string, OutboundAdapter> = Object.fromEntries([...STATIC_ADAPTERS, ...DESK_ADAPTERS].map(a => [a.id, a]));

/** Reference safe to put in a path segment: no slash, no "..", 1–160 characters. */
export const validReference = (ref: string) => ref.length <= 160 && /^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/.test(ref);
