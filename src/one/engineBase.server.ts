import { INVOICE_CLIENT_FIELDS, quoteFieldError } from './salesChain';
import { EXTRA_KEYS, EXTRA_KEYS_2, registryExtraError, registryExtraError2 } from './registryExtras';
import { associatesError, contributionKind, parseAssociates } from './associates';
import { regulatedFormError } from './regulatedActivities';
// Shared building blocks of the SANKOFA ONE engine: input validation, record rules, row mappers and errors.
import { FNE_FIELDS, fneFieldError } from './eInvoice';
import { AMENDMENT_KEYS, amendmentError } from './amendments';
import { bookingFee } from './payments';
import { contractError, KORA_TEMPLATES } from './kora';
import { referenceKey } from './v52/existingCompany';
import { STRUCTURE_CODES } from './legalStructures';
import { BIRTH_EXTRACT_FIELD, ENTREPRENANT_CLIENT_FIELDS, EVIDENCE_FIELDS, WORKFLOW_FIELDS } from './compliance';
import { contactError, piecesLaterError } from './v5/express';
import { LEASE_FIELDS, SEAT_DOC_FIELDS, SEAT_FIELDS, seatFieldsError } from './seatPlan';
import type { AuditItem, Business, Connector, DocumentItem, LedgerEntry, LedgerLine, RecordItem, ResourceKind } from './types';

export type Data = Record<string, string | number | boolean>;
export type Row = any;
export type Actor = { id: string; name: string; email: string };

export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const kinds = new Set<ResourceKind>(['formalizations', 'invoices', 'contracts', 'obligations', 'financing', 'opportunities', 'tickets', 'permits', 'registry']);
export const officialStatuses = new Set(['CERTIFIED', 'PAID', 'REGISTERED', 'SIGNED', 'SUBMITTED', 'CONFIRMED', 'TRANSMITTED', 'LEGAL', 'REGISTERED_VERIFIED', 'CERTIFIED_VERIFIED', 'SIGNED_PROOF', 'AUTHORIZED', 'GRANTED']);
export const LEGAL_FORMS = ['ENTREPRENANT', 'EI', 'SARLU', 'SARL', 'SAS', 'SASU', 'SA', 'SCOOPS', 'COOP-CA', 'ASSOCIATION', 'ONG', 'FONDATION', ...STRUCTURE_CODES];
export const connectors: Connector[] = [
  { id: 'cepici', name: 'CEPICI / RCCM', description: 'Dépôt assisté et suivi de la formalisation.', status: 'BLOCKED', requirement: 'Convention, mandat et preuve de dépôt par un canal habilité.' },
  { id: 'fne', name: 'DGI · FNE', description: 'Circuit de certification fiscale des factures.', status: 'BLOCKED', requirement: 'Profil fiscal validé, autorisation DGI et recette sandbox.' },
  { id: 'payment', name: 'PAY · Mobile Money', description: 'Encaissements via un prestataire de paiement.', status: 'BLOCKED', requirement: 'Contrat PSP, webhook signé et rapprochement vérifié.' },
  { id: 'signature', name: 'Signature électronique', description: 'Signature avec identité, habilitation et dossier de preuve.', status: 'BLOCKED', requirement: 'Prestataire qualifié, mandat et contrôle du cadre national.' },
  { id: 'whatsapp', name: 'WhatsApp Business', description: 'Notifications et accompagnement sur consentement.', status: 'BLOCKED', requirement: 'Compte Meta, modèles approuvés, consentement et webhook officiel.' },
];

export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); } }
// Explicit annotation so TypeScript knows code after fail(...) is unreachable.
export const fail: (status: number, code: string, message: string, details?: unknown) => never = (status, code, message, details) => { throw new ApiError(status, code, message, details); };
/** IA-2 : erreurs métier de la correction assistée → réponse API ; le reste (dont ScopeError) remonte. */
export async function correctionCall<T>(c: typeof import('./docCorrections.server'), fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { if (e instanceof c.CorrectionError) fail(e.status, e.code, e.message); throw e; }
}
export const now = () => new Date().toISOString();

export function object(value: unknown, label = "Données"): any {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(400, 'INVALID_INPUT', `${label} invalides.`);
  return value;
}
export function text(value: unknown, label: string, max = 200, required = true): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) fail(400, 'INVALID_INPUT', `${label} doit contenir de 1 à ${max} caractères.`);
  return (value as string).trim();
}
export function data(value: unknown): Data {
  const raw = object(value ?? {});
  if (Object.keys(raw).length > 40) fail(400, 'INVALID_INPUT', 'Trop de champs.');
  const result: Data = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(key) || [...WORKFLOW_FIELDS, 'depositNote', 'businessId', 'tenantId', 'status', 'officialProof', 'officialId', 'checksum', 'signedAt', 'paidAt', 'certifiedAt', 'referenceKey', 'conflict', 'conflictDetectedAt', 'relation', 'mandateDocumentId', 'precheckState', 'precheckVersion'].includes(key)) fail(400, 'INVALID_INPUT', 'Champ réservé ou inconnu.');
    if (typeof val === 'string') result[key] = text(val, key, 4000, false);
    else if (typeof val === 'number' && Number.isFinite(val) && Math.abs(val) <= 1e12) result[key] = val;
    else if (typeof val === 'boolean') result[key] = val;
    else fail(400, 'INVALID_INPUT', `Valeur invalide : ${key}.`);
  }
  return result;
}
export function positiveInteger(value: unknown, label: string, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > 1e12) fail(400, 'INVALID_INPUT', `${label} doit être un nombre entier ${allowZero ? 'positif ou nul' : 'strictement positif'}.`);
  return value as number;
}
export const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(new Date(`${v}T12:00:00Z`).getTime()) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;

export const KORA_KEYS = ['template', ...new Set(KORA_TEMPLATES.flatMap(t => t.fields.map(f => f.key)))];
export const ALLOWED_FIELDS: Record<string, readonly string[]> = {
  formalizations: ['companyName', 'legalForm', 'manager', 'contact', 'activity', 'address', 'mandate', ...EVIDENCE_FIELDS, BIRTH_EXTRACT_FIELD, 'idDocumentType', 'idNumber', 'idSurname', 'idGivenNames', 'idBirthDate', 'idExpiryDate', 'idNationality', 'domiciliationMonths', 'dfeRequested', 'importExportRequested', 'circuit', 'contributionType', 'capital', 'city', 'associates', 'shareValue', ...LEASE_FIELDS, ...SEAT_FIELDS, ...SEAT_DOC_FIELDS, ...ENTREPRENANT_CLIENT_FIELDS, 'piecesLater'],
  invoices: INVOICE_CLIENT_FIELDS,
  contracts: KORA_KEYS,
  permits: ['sector', 'authority', 'source', 'expiryDate', 'notes'],
  obligations: ['dueDate', 'responsible', 'source', 'proofDocumentId'],
  financing: ['amount', 'purpose', 'consent'],
  opportunities: ['client', 'amount', 'notes'],
  tickets: ['category', 'message'],
  registry: ['entryType', 'name', 'shares', 'contribution', 'role', 'decisionDate', 'decisionType', 'summary', ...AMENDMENT_KEYS, 'decisionDocumentId', 'statutesDocumentId', ...EXTRA_KEYS, ...EXTRA_KEYS_2],
};
export function validateData(kind: ResourceKind, raw: unknown, previous?: Data, country = ''): Data {
  const incoming = data(raw);
  const allowed = ALLOWED_FIELDS[kind] ?? [];
  if (Object.keys(incoming).some(k => !allowed.includes(k))) fail(400, 'INVALID_INPUT', 'Champ non autorisé pour ce type de dossier.');
  if (kind === 'invoices') {
    // FNE fields only describe the invoice in the DGI format (closed lists checked by fneFieldError); no tax amount, number or certification can be entered.
    if (Object.keys(incoming).some(key => !(FNE_FIELDS as readonly string[]).includes(key) && /tax|vat|tva|certif|paid|payment|fne|rccm/i.test(key))) fail(400, 'UNVERIFIED_TAX_RULE', 'Une règle fiscale validée est nécessaire. Aucune taxe ni certification ne peut être saisie manuellement.');
    if ('reference' in incoming) fail(400, 'SERVER_CALCULATED', 'La référence est calculée côté serveur.');
  }
  const result = { ...previous, ...incoming };
  if (kind === 'contracts') { const error = contractError(result); if (error) fail(400, 'INVALID_CONTRACT', error); }
  if (kind === 'invoices') {
    text(result['client'], 'Client');
    const fneError = fneFieldError(result); if (fneError) fail(400, 'INVALID_INPUT', fneError);
    const quoteError = quoteFieldError(result, previous); if (quoteError) fail(400, 'INVALID_INPUT', quoteError);
    if (result['validUntil'] === '') delete result['validUntil'];
    const amount = positiveInteger(result['quantity'], 'Quantité') * positiveInteger(result['unitPrice'], 'Prix unitaire');
    if (!Number.isSafeInteger(amount) || amount > 1e12) fail(400, 'INVALID_INPUT', 'Montant trop élevé.');
    if (result['currency'] && result['currency'] !== 'XOF') fail(400, 'INVALID_INPUT', 'Seul le XOF est accepté pour le moment.');
    result['amount'] = amount; result['currency'] = 'XOF'; result['taxStatus'] = 'NOT_CONFIGURED';
  }
  if (['financing', 'opportunities'].includes(kind) && 'amount' in result) positiveInteger(result['amount'], 'Montant', kind === 'opportunities');
  for (const key of ['dueDate', 'expiryDate']) if (result[key] && !validDate(String(result[key]))) fail(400, 'INVALID_INPUT', 'Date d’échéance invalide.');
  if (kind === 'formalizations' && result['seatTenure'] !== undefined && !['', 'PROPRIETAIRE', 'HEBERGE', 'DOMICILIE'].includes(String(result['seatTenure']))) fail(400, 'INVALID_INPUT', 'Type de local invalide.');
  if (kind === 'formalizations' && result['domiciliationMonths'] !== undefined && !['', '0', '3', '6', '12'].includes(String(result['domiciliationMonths']))) fail(400, 'INVALID_INPUT', 'Durée de domiciliation invalide (3, 6 ou 12 mois).');
  if (kind === 'formalizations' && result['circuit'] !== undefined && !['', 'ssp', 'notarie'].includes(String(result['circuit']))) fail(400, 'INVALID_INPUT', 'Circuit invalide.');
  if (kind === 'formalizations' && result['contributionType'] !== undefined && !['', 'numeraire', 'nature', 'mixte'].includes(String(result['contributionType']))) fail(400, 'INVALID_INPUT', 'Nature des apports invalide.');
  if (kind === 'formalizations' && result['associates'] !== undefined && String(result['associates']) !== '') {
    const list = parseAssociates(result['associates']); if (!list) fail(400, 'INVALID_INPUT', 'Liste des associés invalide.');
    if (result['shareValue'] !== undefined && String(result['shareValue']) !== '' && !/^\d{1,13}$/.test(String(result['shareValue']))) fail(400, 'INVALID_INPUT', 'Valeur d’une part invalide.');
    const err = associatesError(list!, Number(result['capital']) || undefined, Number(result['shareValue']) || undefined, String(result['legalForm'] ?? ''));
    if (err) fail(400, 'INVALID_ASSOCIATES', err);
    result['contributionType'] = contributionKind(list!); // la nature des apports suit toujours la saisie des associés
  }
  if (kind === 'formalizations' && result['activity'] !== undefined && result['legalForm'] !== undefined) {
    const formErr = regulatedFormError(String(result['activity']), country, String(result['legalForm']));
    if (formErr) fail(400, 'REGULATED_FORM', formErr);
  }
  if (kind === 'formalizations' && piecesLaterError(result['piecesLater'])) fail(400, 'INVALID_INPUT', piecesLaterError(result['piecesLater'])!);
  if (kind === 'formalizations' && result['capital'] !== undefined && String(result['capital']) !== '' && !/^\d{1,13}$/.test(String(result['capital']))) fail(400, 'INVALID_INPUT', 'Capital invalide.');
  if (kind === 'formalizations' && result['dfeRequested'] !== undefined && !['', 'oui', 'non'].includes(String(result['dfeRequested']))) fail(400, 'INVALID_INPUT', 'Choix DFE invalide.');
  if (kind === 'formalizations' && result['importExportRequested'] !== undefined && !['', 'oui', 'non'].includes(String(result['importExportRequested']))) fail(400, 'INVALID_INPUT', 'Choix code import-export invalide.');
  if (kind === 'formalizations' && result['legalForm'] && !LEGAL_FORMS.includes(String(result['legalForm']))) fail(400, 'INVALID_INPUT', 'Forme juridique non prise en charge.');
  if (kind === 'formalizations' && contactError(result['contact'])) fail(400, 'INVALID_INPUT', contactError(result['contact']));
  if (kind === 'formalizations' && seatFieldsError(result)) fail(400, 'INVALID_INPUT', seatFieldsError(result));
  if (kind === 'formalizations' && result['mandate'] !== undefined && typeof result['mandate'] !== 'boolean') fail(400, 'INVALID_INPUT', 'La confirmation doit être explicite.');
  if (kind === 'formalizations' && result['maritalStatus'] !== undefined && !['', 'SINGLE', 'MARRIED', 'OTHER'].includes(String(result['maritalStatus']))) fail(400, 'INVALID_INPUT', 'Situation matrimoniale invalide.');
  for (const key of ['honourDeclaration', 'transmissionConsent']) if (kind === 'formalizations' && result[key] !== undefined && typeof result[key] !== 'boolean') fail(400, 'INVALID_INPUT', 'Le consentement doit être explicite.');
  if (kind === 'registry') {
    if (!['ASSOCIATE', 'DECISION', 'AMENDMENT', 'BENEFICIARY', 'SURETY', 'STOCK', 'TRADEMARK', 'TENDER', 'PROSPECT', 'PURCHASE', 'EMPLOYEE', 'TRANSFER', 'LICENCE'].includes(String(result['entryType']))) fail(400, 'INVALID_INPUT', 'Type d’inscription invalide.');
    text(result['name'], 'Nom ou intitulé');
    if (result['entryType'] === 'ASSOCIATE') { positiveInteger(result['shares'], 'Nombre de parts'); positiveInteger(result['contribution'] ?? 0, 'Apport', true); }
    if (result['entryType'] === 'AMENDMENT') { const err = amendmentError(result); if (err) fail(400, 'INVALID_INPUT', err); }
    { const err = registryExtraError(result) ?? registryExtraError2(result); if (err) fail(400, 'INVALID_INPUT', err); }
    if (result['entryType'] === 'DECISION' && !validDate(String(result['decisionDate'] ?? ''))) fail(400, 'INVALID_INPUT', 'Date de décision invalide.');
  }
  if ('consent' in result && typeof result['consent'] !== 'boolean') fail(400, 'INVALID_INPUT', 'Le consentement doit être explicite.');
  return result;
}

export function validateLedger(body: any): { label: string; date: string; documentId: string; lines: LedgerLine[] } {
  if (Object.keys(body).some(key => !['label', 'date', 'lines', 'documentId'].includes(key))) fail(400, 'INVALID_INPUT', 'Champ de journal inconnu.');
  const label = text(body.label, 'Libellé de l’écriture', 200);
  const date = text(body.date, 'Date comptable', 10);
  if (!validDate(date)) fail(400, 'INVALID_INPUT', 'Date comptable invalide.');
  const documentId = text(body.documentId, 'Justificatif', 80);
  if (!Array.isArray(body.lines) || body.lines.length < 2 || body.lines.length > 100) fail(400, 'INVALID_LEDGER', 'Une écriture doit contenir entre 2 et 100 lignes.');
  const lines = (body.lines as unknown[]).map(raw => {
    const line = object(raw, 'Ligne');
    if (Object.keys(line).some(key => !['account', 'label', 'debit', 'credit'].includes(key))) fail(400, 'INVALID_LEDGER', 'Champ de ligne inconnu.');
    const account = text(line.account, 'Compte', 8);
    if (!/^\d{3,8}$/.test(account)) fail(400, 'INVALID_LEDGER', 'Le compte doit comporter de 3 à 8 chiffres ; validation du plan comptable requise.');
    const lineLabel = text(line.label, 'Libellé de ligne', 200);
    const debit = positiveInteger(line.debit, 'Débit XOF', true);
    const credit = positiveInteger(line.credit, 'Crédit XOF', true);
    if ((debit > 0) === (credit > 0)) fail(400, 'INVALID_LEDGER', 'Chaque ligne contient un débit OU un crédit strictement positif.');
    return { account, label: lineLabel, debit, credit };
  });
  const debit = lines.reduce((s, l) => s + l.debit, 0), credit = lines.reduce((s, l) => s + l.credit, 0);
  if (!Number.isSafeInteger(debit) || !Number.isSafeInteger(credit) || debit !== credit) fail(400, 'UNBALANCED_LEDGER', 'Le total des débits doit être égal au total des crédits en XOF.');
  return { label, date, documentId, lines };
}

export const recordTransitions: Record<ResourceKind, Record<string, string[]>> = {
  invoices: { DRAFT: ['IN_REVIEW'], IN_REVIEW: ['DRAFT', 'APPROVED'] },
  contracts: { DRAFT: ['IN_REVIEW'], IN_REVIEW: ['DRAFT', 'APPROVED'] },
  formalizations: { DRAFT: ['IN_REVIEW'], IN_REVIEW: ['DRAFT', 'APPROVED'] },
  financing: { DRAFT: ['PREPARED'] },
  opportunities: { DRAFT: ['IN_PROGRESS'], IN_PROGRESS: ['WON', 'LOST', 'DRAFT'] },
  obligations: { OPEN: ['IN_PROGRESS', 'CLOSED'], IN_PROGRESS: ['CLOSED', 'OPEN'] },
  tickets: { OPEN: ['IN_PROGRESS', 'CLOSED'], IN_PROGRESS: ['CLOSED', 'OPEN'] },
  permits: { DRAFT: ['IN_REVIEW'], IN_REVIEW: ['DRAFT'] },
  registry: { OPEN: ['CLOSED'] },
};
export const canTransition = (kind: ResourceKind, from: string, to: string) => Boolean(recordTransitions[kind][from]?.includes(to));
export const ownerOnlyStatus = (status: string) => ['APPROVED', 'PREPARED', 'CLOSED', 'WON'].includes(status);

export const toBusiness = (b: Row, role: string): Business => ({ id: b.id, name: b.name, legalForm: b.legal_form, country: b.country, activity: b.activity, city: b.city, status: b.status, role: role as Business['role'], publicProfile: Boolean(b.public_profile), publicDescription: b.public_description ?? '', publicPhone: b.public_phone ?? '', initialIntent: b.initial_intent ?? null });
export const toRecord = (r: Row): RecordItem => ({ id: r.id, businessId: r.business_id, kind: r.kind, title: r.title, status: r.status, data: r.data ?? {}, createdAt: r.created_at, updatedAt: r.updated_at, revision: r.revision ?? 0 });
export const toDoc = (d: Row): DocumentItem => ({ id: d.id, businessId: d.business_id, name: d.name, category: d.category, mimeType: d.mime_type, size: d.size, checksum: d.checksum, version: d.version, createdAt: d.created_at });
export const toLedger = (j: Row): LedgerEntry => ({ id: j.id, businessId: j.business_id, label: j.label, date: j.date, lines: j.lines, documentId: j.document_id, status: j.status, createdAt: j.created_at });
export const toAudit = (a: Row): AuditItem => ({ id: a.id, businessId: a.business_id, actor: a.actor, action: a.action, targetId: a.target_id, createdAt: a.created_at, hash: a.hash });

export const toService = (r: Row) => ({ id: r.id, title: r.title, description: r.description, price: r.price_fcfa, bookingFee: bookingFee(r.price_fcfa), delayDays: r.delay_days, profession: r.profession, country: r.country, active: r.active });
export const toOrder = (r: Row) => ({ id: r.id, businessName: r.businesses?.name ?? null, businessCity: r.businesses?.city ?? null, title: r.title, price: r.price_fcfa, bookingFee: r.booking_fee_fcfa, note: r.note, status: r.status, createdAt: r.created_at });
export const toProduct = (r: Row) => ({ id: r.id, name: r.name, description: r.description ?? '', price: r.price_fcfa });
export const toAppt = (r: Row) => ({ id: r.id, businessId: r.business_id, businessName: r.businesses?.name ?? null, businessCity: r.businesses?.city ?? null, profession: r.profession, topic: r.topic, mode: r.mode, slots: r.preferred_slots ?? [], status: r.status, scheduledAt: r.scheduled_at, fee: r.fee_fcfa, bookingFee: r.booking_fee_fcfa ?? null, bookingPaidAt: r.booking_paid_at ?? null, partnerNote: r.partner_note, createdAt: r.created_at });
export function b64decode(s: string): Uint8Array { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
export function b64encode(bytes: Uint8Array): string { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }
