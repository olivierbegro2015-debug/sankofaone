import { CASHIER_ONLY_MESSAGE } from './cashier';
// Per-request engine context: the verified actor, database access, audit trail and shared dossier helpers.
import type { SupabaseClient } from '@supabase/supabase-js';
import { generateFormalizationDossier } from './documents.server';
import { type GenerationTrigger } from './dossierDocuments';
import { EXISTING_ORIGIN } from './existingRegistration';
import { runPrecheck, companyNameKey, type DuplicateSignals, type PrecheckResult } from './v52/precheck';
import { CONFLICTING_STATUSES, referenceKey } from './v52/existingCompany';
import { EMPTY_TAX_PROFILE, type TaxProfile } from './v52/taxProfile';
import { ENTREPRENANT_FORM, ENTREPRENANT_ORIGIN } from './entrepreneurStatus';
import { redirectOnlyEntreprenant } from './eEntreprenant';
import { alertFor } from './alerts';
import { staffAlertFor } from './staffAlerts';
import { alertStaffForAudit } from './staffAlerts.server';
import { notifyUsers, type WaAlert } from './notify.server';
import { BIRTH_EXTRACT_FIELD, dossierChecks, EVIDENCE_FIELDS, formalizationNextAction } from './compliance';
import { atStateDesk, STATE_DESK_LOCK } from './stateDesk';
import { SEAT_DOC_FIELDS } from './seatPlan';
import type { Business, RecordItem, ResourceKind, Session } from './types';
import { sha256Hex as sha } from './hash';
import { fail, now, text, data, ALLOWED_FIELDS, toBusiness, toRecord, toDoc, b64encode } from './engineBase.server';
import type { Actor, Data, Row } from './engineBase.server';
import { BENIN_CREATION_VERSION } from './beninCreation';

export function makeEngineContext(db: SupabaseClient<any>, actor: Actor) {
  const q = async <T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> => { const { data, error } = await p; if (error) { console.error('db error', error.message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); } return data; };
  // The audit_chain_serial trigger locks the business, reads the previous hash and computes the chained hash itself,
  // so no prior read is needed; several events go in one ordered insert (each row chains onto the previous one).
  const auditMany = async (businessId: string, events: { action: string; targetId: string }[]) => {
    if (!events.length) return;
    const at = Date.now();
    const rows = events.map((e, i) => ({ id: crypto.randomUUID(), business_id: businessId, actor: actor.name, action: e.action, target_id: e.targetId, created_at: new Date(at + i).toISOString(), previous_hash: 'GENESIS', hash: 'PENDING' }));
    await q(db.from('audit').insert(rows));
    for (const e of events) { const alert = alertFor(e.action); if (alert) await notifyOwners(businessId, alert.title, alert.body); }
    // Team alerts: only for client events (never when an admin acts), in-app now, e-mail by the sweep job.
    if (rows.some(r => staffAlertFor(r.action))) await alertStaffForAudit(db, businessId, actor.id, rows.map(r => ({ id: r.id, action: r.action })));
  };
  const audit = (businessId: string, action: string, targetId: string) => auditMany(businessId, [{ action, targetId }]);
  const businessesFor = async (): Promise<Business[]> => {
    const rows = await q(db.from('memberships').select('role, businesses(*)').eq('user_id', actor.id)) as Row[];
    const list = rows.filter(r => r.businesses).map(r => toBusiness(r.businesses, r.role)).sort((a, b) => a.name.localeCompare(b.name));
    // Lecture impossible : l'étape reste inconnue (rien n'est affiché), sans bloquer l'espace client.
    const stages = await (await import('./lifeStage.server')).lifeStages(db, list.map(b => b.id)).catch((e: unknown) => { console.error('life stages', e instanceof Error ? e.message : e); return null; });
    return stages ? list.map(b => { const st = stages.get(b.id); return st ? { ...b, lifeStage: st } : b; }) : list;
  };
  // A cashier is a member for the carnet only: every other caller is refused here, once, for all routes.
  const businessFor = async (businessId: string, opts: { cashier?: boolean } = {}): Promise<Business> => {
    if (!/^[0-9a-f-]{36}$/i.test(businessId)) fail(403, 'FORBIDDEN', 'Cette entreprise ne fait pas partie de tes accès actifs.');
    const row = await q(db.from('memberships').select('role, businesses(*)').eq('user_id', actor.id).eq('business_id', businessId).maybeSingle()) as Row | null;
    if (!row?.businesses) fail(403, 'FORBIDDEN', 'Cette entreprise ne fait pas partie de tes accès actifs.');
    if (row!.role === 'CASHIER' && !opts.cashier) fail(403, 'CASHIER_LIMITED', CASHIER_ONLY_MESSAGE);
    return toBusiness(row!.businesses, row!.role);
  };
  const owner = (b: Business) => { if (b.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Cette action nécessite le rôle dirigeant.'); };
  const findRecord = async (bid: string, kind: ResourceKind, id: string) => {
    const row = await q(db.from('records').select('*').eq('id', id).eq('business_id', bid).eq('kind', kind).maybeSingle());
    if (!row) fail(404, 'NOT_FOUND', 'Élément introuvable dans cette entreprise.');
    return toRecord(row as Row);
  };
  const hasDocument = async (bid: string, documentId: unknown) => typeof documentId === 'string' && /^[0-9a-f-]{36}$/i.test(documentId) && Boolean(await q(db.from('documents').select('id').eq('id', documentId).eq('business_id', bid).maybeSingle()));
  const anyDocument = async (bid: string) => Boolean(await q(db.from('documents').select('id').eq('business_id', bid).limit(1).maybeSingle()));
  const assertLinks = async (bid: string, f: Data) => { for (const key of ['proofDocumentId', ...EVIDENCE_FIELDS, BIRTH_EXTRACT_FIELD, ...SEAT_DOC_FIELDS, 'marriageDocumentId', 'authorizationDocumentId', 'decisionDocumentId', 'statutesDocumentId']) if (f[key] && !(await hasDocument(bid, f[key]))) fail(400, 'INVALID_PROOF', 'Le justificatif doit appartenir à cette entreprise.'); };
  const checkDossier = async (business: Business, record: RecordItem) => {
    const documents = await q(db.from('documents').select('*').eq('business_id', business.id)) as Row[];
    const missing = dossierChecks(business, record, documents.map(toDoc)).filter(check => !check.ok);
    if (missing.length) fail(409, 'INCOMPLETE_RECORD', missing.map(check => check.label).join(' ; '));
  };

  /** V5.2 PreCheck run on the server copy of the dossier, stored for traceability (never an official status). */
  /** Same-name companies in the country and other open creation dossiers of this company (counts only, nothing exposed). */
  const duplicateSignals = async (business: Business, record: RecordItem): Promise<DuplicateSignals> => {
    try {
      const name = String(record.data['companyName'] ?? business.name ?? '');
      const key = companyNameKey(name);
      const words = key.split(' ').filter(w => w.length >= 3).sort((a, b) => b.length - a.length);
      let sameNameElsewhere = 0;
      if (key && words[0]) {
        const others = await q(db.from('businesses').select('id, name').eq('country', business.country).neq('id', business.id).ilike('name', `%${words[0]}%`).limit(200)) as Row[];
        sameNameElsewhere = others.filter(o => companyNameKey(String(o.name ?? '')) === key).length;
      }
      const open = await q(db.from('records').select('id, status').eq('business_id', business.id).eq('kind', 'formalizations').neq('id', record.id).not('status', 'in', '(DRAFT,REJECTED,CANCELLED,ARCHIVED,OFFICIAL_PROOF_RECORDED)').limit(10)) as Row[];
      return { sameNameElsewhere, otherOpenDossiers: open.length };
    } catch (e) { console.error('duplicate signals', (e as Error).message); return { sameNameElsewhere: 0, otherOpenDossiers: 0 }; }
  };
  const storePrecheck = async (business: Business, record: RecordItem, trigger: 'MANUAL' | 'SUBMISSION' | 'EXPORT'): Promise<PrecheckResult> => {
    const documents = await q(db.from('documents').select('*').eq('business_id', business.id)) as Row[];
    const duplicates = await duplicateSignals(business, record);
    const result = runPrecheck({ record, businessLegalForm: business.legalForm, country: business.country, documents: documents.map(toDoc), actorRole: business.role, duplicates });
    try { await q(db.from('precheck_runs').insert({ business_id: business.id, record_id: record.id, rules_version: result.version, state: result.state, anomalies: result.anomalies.slice(0, 100), trigger, created_by: actor.id })); }
    catch (e) { console.error('precheck store', (e as Error).message); }
    return result;
  };
  const toTaxProfile = (r: Row | null): TaxProfile => r ? { status: r.status, taxpayerId: r.taxpayer_id, regime: r.tax_regime, center: r.tax_center, effectiveOn: r.effective_on, evidenceDocumentId: r.evidence_document_id, reviewNote: r.review_note, reviewedAt: r.reviewed_at, revision: r.revision } : EMPTY_TAX_PROFILE;

  let deskRolePromise: Promise<'HEAD' | 'AGENT' | null> | null = null;
  const deskRoleOf = () => deskRolePromise ??= (async () => {
    const r = await db.rpc('agency_desk_role', { _user: actor.id });
    if (r.error) { console.error('desk role', r.error.message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); }
    return (r.data as 'HEAD' | 'AGENT' | null) ?? null;
  })();
  const actorIsAdmin = async () => { const r = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' }); if (r.error) throw new Error(`role check ${r.error.code}`); return Boolean(r.data); };
  const deskCtx = () => ({ db, actor, q, fail, audit, notifyOwners, funnelEvent, sha });
  /** Desk dossiers (V6.1): no payment is required before the review; the entrepreneur's share is checked before the deposit. */
  const deskPaymentGate = async (_businessId: string) => {};
  /** Desk dossiers: the acts signed on paper at the desk are scanned, and the entrepreneur's share paid, before any deposit. */
  const deskSignatureGate = async (businessId: string) => {
    const d = await q(db.from('desk_dossiers').select('signed_scan_document_id').eq('business_id', businessId).maybeSingle()) as Row | null;
    if (d && !d.signed_scan_document_id) fail(409, 'DESK_SIGNATURE_REQUIRED', 'Dossier du guichet : l’agent doit d’abord envoyer le scan des actes signés sur papier par l’entrepreneur.');
    if (d) { const { deskChargesGate } = await import('./desk/institution.server'); await deskChargesGate(deskCtx(), businessId); }
  };

  async function session(): Promise<Session> {
    const [{ data: isAdmin, error: roleErr }, partner, businesses] = await Promise.all([
      db.rpc('has_role', { _user_id: actor.id, _role: 'admin' }),
      q(db.from('partner_applications').select('status').eq('user_id', actor.id).maybeSingle()) as Promise<Row | null>,
      businessesFor(),
    ]);
    // Unreadable role: no session shown as a plain client to an admin.
    if (roleErr) throw new Error(`role check ${roleErr.code}`);
    // Un agent de l'État sans candidature partenaire ouvre l'espace partenaire, qui affiche alors le guichet.
    const agent = partner ? null : await q(db.from('state_agents').select('id').eq('user_id', actor.id).eq('active', true).maybeSingle()) as Row | null;
    const desk = await deskRoleOf();
    // Lot B : second relecteur désigné (espace « Relecture » limité).
    const reviewer = await (await import('./regulatoryRules.server')).reviewerOf(db, actor.id);
    // Lecture impossible : erreur comme pour le rôle admin, jamais un relecteur montré comme simple client.
    // Only an account with no company, no partner file and no other role can be invited as a desk agent.
    const deskInvite = !desk && !partner && !agent && !isAdmin && businesses.length === 0
      ? await (await import('./agencyDesk.server')).pendingDeskInvite(deskCtx()) : null;
    return { user: actor, businesses, mode: 'development', isAdmin: Boolean(isAdmin), isPartner: partner?.status === 'APPROVED' || Boolean(agent) || Boolean(desk), partnerStatus: partner?.status ?? (agent || desk ? 'APPROVED' : null), desk, deskInvite, reviewer: reviewer ? { countries: reviewer.countries, rights: reviewer.rights } : null };
  }

  /** In-app notification to the owners; with `alert`, also a WhatsApp alert for clients who enabled that module. */
  const notifyOwners = async (businessId: string, title: string, body: string, alert?: WaAlert) => {
    const owners = await q(db.from('memberships').select('user_id').eq('business_id', businessId).eq('role', 'OWNER')) as Row[];
    if (!owners.length) return;
    try { await notifyUsers(db, owners.map(o => String(o.user_id)), { businessId, title, body, ...(alert ? { alert } : {}) }); }
    catch (e) { console.error('notify owners', (e as Error).message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); }
  };
  /** Server-side funnel milestone (V5.1 § 11): PII-free, deduplicated per journey and event. */
  const funnelEvent = async (businessId: string, event: string) => { try { await funnelEventUnsafe(businessId, event); } catch (e) { console.error('funnel event', (e as Error).message); } };
  const funnelEventUnsafe = async (businessId: string, event: string) => {
    const b = await db.from('businesses').select('id, intake_correlation_id, onboarding_channel, country, initial_intent, is_test').eq('id', businessId).maybeSingle();
    const r = b.data as Row | null;
    if (!r) return;
    const { error } = await db.from('funnel_events').upsert({ correlation_id: r.intake_correlation_id ?? r.id, event, channel: r.onboarding_channel ?? 'web', country: r.country, intent: r.initial_intent, is_test: r.is_test }, { onConflict: 'correlation_id,event', ignoreDuplicates: true });
    if (error) console.error('funnel event', error.message);
  };
  const newToken = () => { const bytes = crypto.getRandomValues(new Uint8Array(32)); let bin = ''; for (const x of bytes) bin += String.fromCharCode(x); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const statusFr: Record<string, string> = { DRAFT: 'Brouillon', IN_REVIEW: 'En revue', APPROVED: 'Validé en interne', PREPARED: 'Dossier préparé', OPEN: 'Ouvert', IN_PROGRESS: 'En cours', WON: 'Gagnée', LOST: 'Perdue', CLOSED: 'Clôturé', REVOKED: 'Consentement révoqué' };

  /** Documents of a formalization dossier: the three families are produced at the same time (journal order kept). */
  const produceFormalizationDocuments = async (business: Business, draft: RecordItem): Promise<{ id: string; action: string }[]> => {
    if (business.legalForm === ENTREPRENANT_FORM) {
      if (redirectOnlyEntreprenant(business.country)) fail(409, 'ENTREPRENANT_REDIRECT_ONLY', 'SANKOFA ONE ne génère aucun dossier d’entreprenant en Côte d’Ivoire.');
      const { generateEntreprenantSummary } = await import('./documents.server');
      return [{ id: await generateEntreprenantSummary(db, business, draft), action: 'ENTREPRENANT_SUMMARY_GENERATED' }];
    }
    const { autoActsCountry } = await import('./nationalLaw');
    const { globalActsCountry } = await import('./globalLaw');
    const tag = (action: string) => (ids: string[]) => ids.map(id => ({ id, action }));
    const groups = await Promise.all([
      generateFormalizationDossier(db, business, draft, actor.name).then(id => [{ id, action: 'FORMALIZATION_DOSSIER_GENERATED' }]),
      import('./documents.server').then(m => m.generateMandate(db, business, draft)).then(id => [{ id, action: 'MANDATE_GENERATED' }]),
      // Côte d'Ivoire: official CEPICI forms for companies, OSC forms for associations, ONG and foundations.
      business.country === 'CI' ? import('./cepiciForms.server').then(m => m.generateCepiciOfficialForms(db, business, draft)).then(tag('CEPICI_OFFICIAL_FORM_FILLED')) : Promise.resolve([]),
      // Other OHADA states enabled in cepiciFormat.ts: the same documents in the CEPICI layout, as unofficial drafts.
      (await import('./cepiciFormat')).cepiciFormatCountry(business.country) ? import('./cepiciFormat.server').then(m => m.generateCepiciFormatForms(db, business, draft)).then(tag('LIBRARY_DRAFT_GENERATED')) : Promise.resolve([]),
      business.country === 'CI' ? import('./oscFormalization.server').then(m => m.generateOscFormalization(db, business, draft)).then(tag('OSC_FORM_FILLED')) : Promise.resolve([]),
      autoActsCountry(business.country) ? import('./libraryPack.server').then(m => m.generateLibraryPack(db, business, draft, actor.name)).then(tag('LIBRARY_DRAFT_GENERATED'))
        : globalActsCountry(business.country) ? import('./globalPack.server').then(m => m.generateGlobalPack(db, business, draft, actor.name)).then(tag('NATIONAL_DRAFT_GENERATED'))
        : Promise.resolve([]),
    ]);
    return groups.flat();
  };
  /** Fingerprint of what the client declared (server-owned review/proof fields excluded) + form and country. */
  const dossierInputHash = (business: Business, title: string, d: Data) => {
    // Consent ticks do not change the documents' content (except the entreprenant summary), so they stay out of the fingerprint:
    // documents prepared on the draft are reused as-is when the client then sends the dossier.
    const consents = business.legalForm === ENTREPRENANT_FORM ? [] : ['mandate', 'honourDeclaration', 'transmissionConsent'];
    const keys = (ALLOWED_FIELDS['formalizations'] ?? []).filter(k => k in d && !consents.includes(k)).sort();
    return sha(JSON.stringify({ country: business.country, legalForm: business.legalForm, title, data: keys.map(k => [k, d[k]]), ...(business.country === 'BJ' ? { nationalModelVersion: BENIN_CREATION_VERSION } : {}) }));
  };
  const runTrackedGeneration = async (business: Business, draft: RecordItem, trigger: GenerationTrigger, inputHash: string) => {
    const jobs = await import('./dossierDocuments.server');
    const start = await jobs.startGenerationJob(db, { businessId: business.id, recordId: draft.id, revision: draft.revision ?? 0, trigger, inputHash, requestedBy: actor.id });
    if (start.kind === 'BUSY') fail(409, 'GENERATION_IN_PROGRESS', 'Les documents de ce dossier sont en cours de production. Réessaie dans un instant.');
    if (start.kind === 'WAIT') fail(429, 'GENERATION_RETRY_LATER', 'Dernière tentative trop récente : réessaie dans 30 secondes.');
    if (start.kind === 'REUSE') return { jobId: start.job.state === 'COMPLETED' ? null : start.job.id, reused: true, items: start.job.documentIds.map(id => ({ id, action: 'FORMALIZATION_DOCUMENT_REUSED' })) };
    try {
      const items = await produceFormalizationDocuments(business, draft);
      await jobs.jobGenerated(db, start.job.id, items.map(i => i.id));
      return { jobId: start.job.id, reused: false, items };
    } catch (e) { await jobs.jobFailed(db, start.job.id, e); throw e; }
  };

  /** Documents already produced for these exact inputs (any trigger), so nothing is produced twice. */
  const completedJobFor = async (recordId: string, inputHash: string) => {
    const { GENERATOR_VERSION } = await import('./dossierDocuments');
    const { data, error } = await db.from('document_generation_jobs').select('id, document_ids').eq('record_id', recordId).eq('input_hash', inputHash).eq('generator_version', GENERATOR_VERSION).eq('state', 'COMPLETED').order('created_at', { ascending: false }).limit(1);
    // Unreadable history: stop rather than produce a duplicate version.
    if (error) throw new Error(`generation jobs ${error.code}`);
    const row = (data ?? [])[0] as Row | undefined;
    return row ? { id: String(row.id), documentIds: ((row.document_ids as string[] | null) ?? []).map(String) } : null;
  };

  /**
   * Automatic reading of an official proof (OCR) followed by the deterministic checks of proofScan.ts.
   * All checks pass → the proof is recorded automatically (1 in 5 also queued for a random team check);
   * otherwise the reading is kept on the dossier for the team. The AI never decides alone: it only reads.
   */
  async function scanProof(businessId: string, recordId: string, documentId: string, trigger: 'CLIENT' | 'STAFF' | 'AUTO') {
    const { aiAllowed, AI_OFF_MESSAGE } = await import('./aiAvailability.server');
    if (!aiAllowed('identity_ocr')) fail(503, 'AI_DISABLED', AI_OFF_MESSAGE);
    const P = await import('./proofScan');
    const { NATIONAL_FORMALIZATION } = await import('./countries');
    const { NATIONAL_CONFIGS } = await import('./entrepreneurStatus');
    const current = await findRecord(businessId, 'formalizations', recordId);
    const origin = current.data['origin'];
    const flow: 'CREATION' | 'CLAIM' | 'ENTREPRENANT' = origin === EXISTING_ORIGIN ? 'CLAIM' : origin === ENTREPRENANT_ORIGIN ? 'ENTREPRENANT' : 'CREATION';
    if (formalizationNextAction(current.status, origin) !== 'OFFICIAL_PROOF_RECORDED') fail(409, 'NOT_READY', 'Ce dossier n’attend pas de preuve officielle.');
    if (atStateDesk(current.status, current.data)) fail(409, 'STATE_DESK', STATE_DESK_LOCK);
    const biz = await q(db.from('businesses').select('id, name, country').eq('id', businessId).single()) as Row;
    const doc = await q(db.from('documents').select('*').eq('id', documentId).eq('business_id', businessId).maybeSingle()) as Row | null;
    if (!doc || doc.category === 'Formalisation') fail(409, 'INVALID_EVIDENCE', 'Choisis la pièce reçue de l’autorité, pas un document préparé par Sankofa.');
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(doc.mime_type)) fail(415, 'UNSUPPORTED_FILE', 'La pièce doit être une photo (JPEG, PNG) ou un PDF.');
    const dl = await db.storage.from('documents').download(doc.storage_path);
    if (dl.error || !dl.data) fail(409, 'INVALID_EVIDENCE', 'Pièce illisible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    if (bytes.length > 6 * 1024 * 1024) fail(413, 'FILE_TOO_LARGE', 'Pièce trop lourde pour la lecture automatique (6 Mo maximum).');
    if (await sha(bytes) !== doc.checksum) fail(409, 'INVALID_EVIDENCE', 'L’intégrité de la pièce ne peut pas être confirmée.');
    const b64 = b64encode(bytes);
    const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
    const media = doc.mime_type === 'application/pdf'
      ? { type: 'input_file' as const, filename: String(doc.name).slice(0, 120), file_data: `data:application/pdf;base64,${b64}` }
      : { type: 'input_image' as const, detail: 'high' as const, image_url: `data:${doc.mime_type};base64,${b64}` };
    let res;
    try { res = await generateResponse({ model: P.PROOF_MODEL, input: [{ role: 'user' as const, content: [{ type: 'input_text' as const, text: P.PROOF_PROMPT }, media] }] }); }
    catch (e) {
      const st = e instanceof GatewayError ? e.httpStatus : 0;
      console.error('proof ocr', st, (e as Error).message);
      return fail(503, st === 402 ? 'AI_CREDITS' : st === 403 ? 'AI_DENIED' : st === 429 ? 'AI_RATE_LIMIT' : 'OCR_ERROR', 'Lecture automatique indisponible pour le moment.');
    }
    const answer = res.output.flatMap(o => o.type === 'message' ? o.content : []).map(c => c.type === 'output_text' ? c.text : '').join('');
    const ocr = P.parseProofOcr(answer);
    const key = ocr.reference ? referenceKey(biz.country, ocr.reference) : '';
    const elsewhere = key ? (await q(db.from('records').select('id').eq('kind', 'formalizations').neq('business_id', businessId).in('status', [...CONFLICTING_STATUSES]).or(`data->>referenceKey.eq.${key},data->>officialReferenceKey.eq.${key}`).limit(1)) as Row[]).length > 0 : false;
    const claimKey = current.data['referenceKey'];
    const claimConflict = flow === 'CLAIM' && (current.data['conflict'] === true || (typeof claimKey === 'string' && (await q(db.from('records').select('id').eq('kind', 'formalizations').eq('data->>referenceKey', claimKey).neq('business_id', businessId).in('status', [...CONFLICTING_STATUSES]).limit(1)) as Row[]).length > 0));
    const ctx = { flow, country: biz.country, businessName: biz.name, referenceUsedElsewhere: elsewhere, today: now().slice(0, 10), conflict: claimConflict,
      ...(typeof current.data['claimedReference'] === 'string' ? { claimedReference: current.data['claimedReference'] as string } : {}),
      ...(typeof current.data['depositDate'] === 'string' ? { depositDate: current.data['depositDate'] as string } : {}) };
    const checks = P.proofChecks(ocr, ctx);
    const ok = P.autoRecordable(checks);
    const scan = { documentId, ocr, checks, ok, trigger, model: P.PROOF_MODEL, rulesVersion: P.PROOF_RULES_VERSION, scannedAt: now() };
    let patch: Record<string, unknown> = { proofScan: scan };
    let status = current.status;
    if (ok) {
      const source = flow === 'ENTREPRENANT' ? NATIONAL_CONFIGS[biz.country]?.officialUrl : NATIONAL_FORMALIZATION[biz.country]?.source;
      const spot = P.teamRecheckRequired();
      patch = { ...patch, officialReference: ocr.reference, officialReferenceKey: key, officialDate: ocr.issueDate, officialDocumentId: documentId, officialSource: source && source.startsWith('https://') ? source : 'https://sankofaone.com/', officialRecordedBy: 'Contrôle automatique SANKOFA ONE (OCR)', officialRecordedAt: now(), officialChecksum: doc.checksum, officialVerificationNote: P.proofNote(ocr, checks), officialAuto: true, proofSpotCheck: spot ? 'PENDING' : 'NONE' };
      status = 'OFFICIAL_PROOF_RECORDED';
    }
    const row = await q(db.from('records').update({ status, data: { ...current.data, ...patch }, updated_at: now() }).eq('id', current.id).eq('business_id', businessId).eq('status', current.status).eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(businessId, ok ? 'FORMALIZATION_OFFICIAL_PROOF_RECORDED' : 'FORMALIZATION_PROOF_SCANNED', current.id);
    if (ok) {
      await funnelEvent(businessId, 'official_proof_verified');
      await notifyOwners(businessId, flow === 'CLAIM' ? 'Immatriculation confirmée' : 'Preuve officielle enregistrée', flow === 'CLAIM' ? 'Ton certificat a été lu et contrôlé automatiquement. Tu peux maintenant choisir ton abonnement.' : 'Ta pièce officielle a été lue et contrôlée automatiquement. Ton entreprise est enregistrée dans SANKOFA ONE.', { type: 'official_proof', params: [current.title], key: `${current.id}:proof` });
    } else if (trigger === 'CLIENT') {
      await notifyOwners(businessId, 'Pièce reçue', 'Ta pièce a été lue. Un point doit être vérifié par l’équipe ; tu seras prévenu dès que c’est fait.');
    }
    return { scan, recorded: ok, record: toRecord(row as Row) };
  }
  return { db, actor, q, auditMany, audit, businessesFor, businessFor, owner, findRecord, hasDocument, anyDocument, assertLinks, checkDossier, storePrecheck, toTaxProfile, deskRoleOf, actorIsAdmin, deskCtx, deskPaymentGate, deskSignatureGate, session, notifyOwners, funnelEvent, funnelEventUnsafe, newToken, statusFr, produceFormalizationDocuments, dossierInputHash, runTrackedGeneration, completedJobFor, scanProof };
}
export type EngineContext = ReturnType<typeof makeEngineContext>;
