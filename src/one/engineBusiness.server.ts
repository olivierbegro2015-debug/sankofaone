// Engine routes of /businesses: list and creation, then one business (workspace, marketplace, documents, signatures, sharing); reached only through createEngine.
import { advisorError } from './partnerAccess';
import { cashierGrantError } from './cashier';
import { appointmentError } from './appointments';
import { bookingFee } from './payments';
import { productError, MAX_PRODUCTS_PER_BUSINESS } from './marketplace';
import { countryPack } from './countries';
import { intakeColumns, sanitizeIntake } from './intake';
import { claimError, EXISTING_ORIGIN, isRegistrationClaim } from './existingRegistration';
import { FEATURES } from './featureFlags';
import { CONFLICTING_STATUSES, isClaimRelation, referenceKey, relationError } from './v52/existingCompany';
import { taxProfileError } from './v52/taxProfile';
import { ENTREPRENANT_FORM, ENTREPRENANT_ORIGIN, canPrepare, qualifyEntreprenant, sanitizeAnswers } from './entrepreneurStatus';
import { integrationCapabilities } from './ciEEntreprenant';
import { redirectOnlyEntreprenant, E_ENTREPRENANT } from './eEntreprenant';
import { CAPABILITY_VERSION } from './countryCapability';
import { notifyUsers } from './notify.server';
import { isStructure, structureOffered } from './legalStructures';
import { toHex as hex, sha256Hex as sha } from './hash';
import { recordRoutes } from './engineRecords.server';
import { MAX_FILE_SIZE, LEGAL_FORMS, connectors, fail, now, object, text, data, toBusiness, toRecord, toDoc, toLedger, toAudit, toService, toOrder, toProduct, toAppt, b64decode, b64encode } from './engineBase.server';
import type { Data, Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { readPages } from './pagedRead';
const allRows = (page: (from: number, to: number) => PromiseLike<unknown>) => readPages(page as (from: number, to: number) => PromiseLike<unknown[]>, 500_000);

export async function businessRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown, whatsappCreationId?: string): Promise<unknown> {
  const { db, actor, q, audit, businessesFor, businessFor, owner, findRecord, hasDocument, storePrecheck, toTaxProfile, notifyOwners, scanProof } = ctx;
  if (parts.length === 1) {
    if (method === 'GET') return businessesFor();
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const b = object(body);
    const name = text(b.name, 'Dénomination', 120);
    const legalForm = text(b.legalForm, 'Forme juridique', 20);
    if (!LEGAL_FORMS.includes(legalForm)) fail(400, 'INVALID_INPUT', 'Forme juridique non prise en charge.');
    const activity = text(b.activity, 'Activité', 400), city = text(b.city, 'Ville', 120);
    const country = b.country === undefined ? 'CI' : text(b.country, 'Pays', 2);
    if (!countryPack(country)) fail(400, 'UNSUPPORTED_COUNTRY', 'Ce pays ne dispose pas encore d’un contexte préparatoire.');
    // SCI, GIE, succursale, bureau de représentation: offered only in the OHADA states (sourced rules in legalStructures.ts).
    // Hors OHADA : la forme de société du pays remplace SARLU / SAS / SASU / SA (Olivier, 20 nov. 2026).
    { const { formAllowed, FORM_NOT_IN_COUNTRY } = await import('./countryForms'); if (!formAllowed(legalForm, country)) fail(400, 'UNSUPPORTED_FORM', FORM_NOT_IN_COUNTRY); }
    if (isStructure(legalForm) && !structureOffered(legalForm, country)) fail(400, 'UNSUPPORTED_FORM', 'Cette structure n’est proposée que dans les pays de l’OHADA pour le moment.');
    // Entreprenant (OHADA, natural person): the five answers are re-qualified here; companies and other countries take another path.
    let entreprenant: { answers: ReturnType<typeof sanitizeAnswers>; result: ReturnType<typeof qualifyEntreprenant> } | null = null;
    if (legalForm === ENTREPRENANT_FORM) {
      if (redirectOnlyEntreprenant(country)) fail(409, 'ENTREPRENANT_REDIRECT_ONLY', `Inscris-toi sur ${E_ENTREPRENANT.url} : SANKOFA ONE ne prépare aucun dossier d’entreprenant en Côte d’Ivoire.`);
      const answers = sanitizeAnswers(b.entreprenant);
      if (!answers) fail(409, 'QUALIFICATION_REQUIRED', 'Réponds d’abord aux 5 questions d’orientation.');
      if (answers.country !== country) fail(409, 'COUNTRY_MISMATCH', 'Le pays de ton orientation doit être celui de ton activité.');
      const result = qualifyEntreprenant(answers);
      if (!canPrepare(result)) fail(409, 'ENTREPRENANT_NOT_APPLICABLE', result.reasons[0] ?? 'Le statut d’entreprenant ne convient pas à ta situation.');
      entreprenant = { answers, result };
    }
    // V5.1 intake: PII-free answers from the diagnostic. One journey id = one business (double click, reconnection).
    let intake = sanitizeIntake(b.intake);
    if (intake) {
      const existing = await q(db.from('businesses').select('id').eq('intake_correlation_id', intake.correlationId).maybeSingle()) as Row | null;
      if (existing) {
        const mine = await q(db.from('memberships').select('business_id').eq('business_id', existing.id).eq('user_id', actor.id).maybeSingle());
        if (mine) return businessFor(existing.id as string);
        intake = null; // another account's journey id: never attach to it
      }
    }
    if (intake?.partner) {
      const partner = await q(db.from('partner_applications').select('status').eq('user_id', intake.partner).maybeSingle()) as Row | null;
      if (partner?.status !== 'APPROVED') delete intake.partner;
    }
    // Partner batch: attribution comes only from an invitation this account accepted, never from the browser.
    let batchItem: Row | null = null;
    if (intake?.batchItem && FEATURES.partner_batch_v51) {
      batchItem = await q(db.from('partner_batch_items').select('id, batch_id, intent, partner_batches(partner_user_id, country)').eq('id', intake.batchItem).eq('user_id', actor.id).eq('status', 'ACCEPTED').is('business_id', null).maybeSingle()) as Row | null;
      if (batchItem) {
        if (batchItem.partner_batches?.country !== country) fail(409, 'COUNTRY_MISMATCH', 'Ton partenaire t’accompagne dans un autre pays : choisis ce pays.');
        intake = { ...intake, partner: batchItem.partner_batches.partner_user_id, channel: 'partner', campaign: `lot-${batchItem.batch_id}`, intent: intake.intent ?? batchItem.intent };
      }
    }
    const id = crypto.randomUUID();
    const inserted = await db.from('businesses').insert({ id, name, legal_form: legalForm, country, activity, city, status: 'DRAFT', ...intakeColumns(intake, CAPABILITY_VERSION) });
    if (inserted.error) {
      if (inserted.error.code === '23505' && intake) {
        const again = await q(db.from('businesses').select('id').eq('intake_correlation_id', intake.correlationId).maybeSingle()) as Row | null;
        const mine = again && await q(db.from('memberships').select('business_id').eq('business_id', again.id).eq('user_id', actor.id).maybeSingle());
        if (again && mine) return businessFor(again.id as string);
      }
      console.error('db error', inserted.error.message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.');
    }
    await q(db.from('memberships').insert({ user_id: actor.id, business_id: id, role: 'OWNER' }));
    if (batchItem) await q(db.from('partner_batch_items').update({ status: 'LINKED', business_id: id }).eq('id', batchItem.id).eq('status', 'ACCEPTED'));
    await audit(id, 'BUSINESS_CREATED_DRAFT', id);
    if (entreprenant) {
      // Draft visible right away in « Mes démarches », with the ruleset applied at qualification time (T16).
      const { result } = entreprenant;
      const qualification = { answers: entreprenant.answers, outcome: result.outcome, reasons: result.reasons, ruleset: result.ruleset, at: now() };
      const rid = crypto.randomUUID();
      await q(db.from('records').insert({ id: rid, business_id: id, kind: 'formalizations', title: `Déclaration d’entreprenant · ${name}`.slice(0, 160), status: 'DRAFT', data: { companyName: name, activity, legalForm, origin: ENTREPRENANT_ORIGIN, qualification } }));
      await audit(id, 'ENTREPRENANT_QUALIFIED', rid);
    }
    { const { syncBusinessFiscal } = await import('./fiscal.server'); await syncBusinessFiscal(db, { id, country, legal_form: legalForm }).catch(e => console.error('fiscal', e)); }
    return businessFor(id);
  }
  const business = await businessFor(parts[1]!);
  /** C11.02 : 20 téléchargements en 5 minutes par la même personne arrêtent les suivants et l'export ; l'équipe est prévenue. */
  const burstGuard = async () => {
    const { burstReached, burstWindowStart, burstAlertKey, DOWNLOAD_BURST_EVENT, DOWNLOAD_BURST_MAX } = await import('./downloadBurst');
    const at = Date.now();
    const r = await db.from('audit').select('id', { count: 'exact', head: true }).eq('business_id', business.id).eq('actor', actor.name).eq('action', 'DOCUMENT_DOWNLOADED').gte('created_at', burstWindowStart(at));
    if (r.error) fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.');
    if (!burstReached(r.count ?? 0)) return;
    const [{ securityEvent }, { alertStaffNow }] = await Promise.all([import('./authOtp.server'), import('./staffAlerts.server')]);
    await securityEvent(db, { userId: actor.id, event: DOWNLOAD_BURST_EVENT, result: 'refused' });
    await alertStaffNow(db, { key: burstAlertKey(actor.id, at), title: 'Téléchargements en rafale : exports suspendus', body: `${DOWNLOAD_BURST_MAX} documents téléchargés en 5 minutes dans une même entreprise. Les téléchargements suivants sont refusés pendant quelques minutes. À vérifier dans « À faire », rubrique Connexions.`, country: business.country ?? null });
    fail(429, 'DOWNLOAD_BURST', 'Trop de téléchargements en peu de temps. Attends quelques minutes ; l’équipe est prévenue.');
  };
  const bid = business.id;
  const [, , a, b2, c] = parts;
  if (a === 'formalizations' && b2 && c === 'procedures') {
    if (method !== 'GET') fail(403, 'FORBIDDEN', 'Seule l’équipe habilitée peut ajouter une étape de démarche.');
    return (await import('./procedureSteps.server')).readProcedureBundle(ctx, bid, b2);
  }
  if (a === 'formalizations' && b2 && (c === 'precheck' || c === 'export') && (FEATURES.v52_precheck || FEATURES.v52_portable_dossier)) {
    // V5.2 PreCheck and portable dossier: internal controls and a download; neither changes the dossier status.
    const current = await findRecord(bid, 'formalizations', b2);
    if (c === 'precheck' && method === 'GET') {
      const runs = await q(db.from('precheck_runs').select('id, rules_version, state, anomalies, trigger, created_at').eq('record_id', current.id).eq('business_id', bid).order('created_at', { ascending: false }).limit(10)) as Row[];
      return runs.map(r => ({ id: r.id, version: r.rules_version, state: r.state, anomalies: r.anomalies, trigger: r.trigger, createdAt: r.created_at }));
    }
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const result = await storePrecheck(business, current, c === 'export' ? 'EXPORT' : 'MANUAL');
    if (c === 'precheck') return result;
    if (!FEATURES.v52_portable_dossier) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    owner(business);
    await burstGuard();
    const { buildPortableDossier } = await import('./v52/portableDossier.server');
    const raw = await q(db.from('businesses').select('*').eq('id', bid).single()) as Row;
    let out;
    try { out = await buildPortableDossier(db, raw, { id: current.id, title: current.title, status: current.status, data: current.data }, result); }
    catch (e) { const err = e as Error & { code?: string }; fail(409, err.code ?? 'EXPORT_FAILED', err.message); }
    await audit(bid, 'DOSSIER_EXPORTED', current.id);
    return out;
  }
  if (a === 'autopilot' && !b2) {
    // F04 « Mes tâches » : only the member's own confirmations (done / later / back in the list) are stored.
    if (method === 'GET') {
      const rows = await q(db.from('autopilot_events').select('task_key, action, created_at').eq('business_id', bid).order('seq', { ascending: false }).limit(500)) as Row[];
      return rows.map(r => ({ key: r.task_key, action: r.action, at: r.created_at }));
    }
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const o = object(body);
    const coach = typeof o.key === 'string' && o.key.startsWith('COACH:');
    const { ackError, AUTOPILOT_VERSION } = await import('./autopilot');
    const { coachAckError, COACH_VERSION } = await import('./coach365');
    // F07 COACH 365 missions share this append-only journal; only missions without a workspace measure are ticked by hand.
    const err = coach ? coachAckError({ key: o.key, action: o.action }) : ackError({ key: o.key, action: o.action });
    if (err) fail(400, 'INVALID_INPUT', err);
    const key = String(o.key);
    await q(db.from('autopilot_events').insert({ business_id: bid, user_id: actor.id, task_key: key, task_kind: key.split(':')[0], action: String(o.action), rules_version: coach ? COACH_VERSION : AUTOPILOT_VERSION }));
    return { ok: true };
  }
  if (a === 'tax-profile' && FEATURES.v52_tax_profile) {
    const row = await q(db.from('tax_profiles').select('*').eq('business_id', bid).maybeSingle()) as Row | null;
    if (method === 'GET') return toTaxProfile(row);
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    owner(business);
    const o = object(body);
    const err = taxProfileError(o);
    if (err) fail(400, 'INVALID_INPUT', err);
    const doc = await q(db.from('documents').select('id, category').eq('id', String(o.evidenceDocumentId)).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!doc || doc.category === 'Formalisation') fail(409, 'INVALID_EVIDENCE', 'Choisis le justificatif reçu de l’administration fiscale, pas un document préparé par Sankofa.');
    if (row?.status === 'IN_PROGRESS') fail(409, 'ALREADY_IN_REVIEW', 'Ton profil fiscal est déjà en cours de vérification.');
    const values = { business_id: bid, country: business.country, taxpayer_id: String(o.taxpayerId).trim(), tax_regime: String(o.regime ?? '').trim() || null, tax_center: String(o.center ?? '').trim() || null, effective_on: String(o.effectiveOn ?? '') || null, evidence_document_id: doc.id, status: 'IN_PROGRESS', review_note: null, review_source: null, submitted_by: actor.id, submitted_at: now(), reviewed_by: null, reviewed_at: null, updated_at: now() };
    const saved = row
      ? await q(db.from('tax_profiles').update({ ...values, revision: Number(row.revision) + 1 }).eq('business_id', bid).eq('revision', row.revision).select('*').maybeSingle())
      : await q(db.from('tax_profiles').insert({ ...values, revision: 1 }).select('*').single());
    if (!saved) fail(409, 'CONCURRENT_UPDATE', 'Ton profil fiscal a changé. Actualise avant de réessayer.');
    await q(db.from('tax_profile_events').insert({ business_id: bid, status: 'IN_PROGRESS', snapshot: values, actor_id: actor.id }));
    await audit(bid, 'TAX_PROFILE_SUBMITTED', bid);
    return toTaxProfile(saved as Row);
  }
  if (a === 'registration-claim' && method === 'POST') {
    // Choice C: the client submits its certificate; the team verifies it before any « immatriculée » status.
    owner(business);
    const o = object(body);
    const reference = text(o.reference, 'Numéro d’immatriculation', 80);
    const documentId = text(o.documentId, 'Certificat', 40);
    const doc = await q(db.from('documents').select('id, category').eq('id', documentId).eq('business_id', bid).maybeSingle()) as Row | null;
    const forms = (await q(db.from('records').select('*').eq('business_id', bid).eq('kind', 'formalizations')) as Row[]).map(toRecord);
    const claims = forms.filter(isRegistrationClaim);
    const err = claimError({ intent: business.initialIntent, reference, hasDocument: Boolean(doc && doc.category !== 'Formalisation'), alreadyFormed: forms.some(f => f.status === 'OFFICIAL_PROOF_RECORDED'), pending: claims.some(c => c.status === 'IN_REVIEW') });
    if (err) fail(409, 'INVALID_CLAIM', err);
    // V5.2: the claimant states their capacity; a mandate holder attaches the written mandate (checked by the team).
    const relation = FEATURES.v52_existing_company ? (o.relation ?? 'DIRIGEANT') : 'DIRIGEANT';
    const mandateDocumentId = relation === 'DIRIGEANT' ? null : (typeof o.mandateDocumentId === 'string' ? o.mandateDocumentId : '');
    const relErr = relationError(relation, mandateDocumentId);
    if (relErr || !isClaimRelation(relation)) fail(400, 'INVALID_CLAIM', relErr ?? 'Qualité invalide.');
    if (mandateDocumentId) {
      const m = await q(db.from('documents').select('id, category').eq('id', mandateDocumentId).eq('business_id', bid).maybeSingle()) as Row | null;
      if (!m || m.category === 'Formalisation' || mandateDocumentId === documentId) fail(409, 'INVALID_CLAIM', 'Choisis le mandat signé, différent du certificat.');
    }
    // Same number already claimed by another company in this country: dispute circuit (frozen until arbitration).
    const key = referenceKey(business.country, reference);
    const others = await q(db.from('records').select('id, business_id, status').eq('kind', 'formalizations').or(`data->>referenceKey.eq.${key},data->>officialReferenceKey.eq.${key}`).neq('business_id', bid).in('status', [...CONFLICTING_STATUSES]).limit(5)) as Row[];
    const conflict = others.length > 0;
    const data = { origin: EXISTING_ORIGIN, claimedReference: reference, claimDocumentId: documentId, claimedAt: now(), referenceKey: key, relation, mandateDocumentId, conflict, ...(conflict ? { conflictDetectedAt: now() } : {}) };
    const draft = claims.find(c => c.status === 'DRAFT');
    const row = draft
      ? await q(db.from('records').update({ status: 'IN_REVIEW', data: { ...draft.data, ...data }, updated_at: now() }).eq('id', draft.id).eq('business_id', bid).eq('status', 'DRAFT').eq('revision', draft.revision).select('*').maybeSingle())
      : await q(db.from('records').insert({ id: crypto.randomUUID(), business_id: bid, kind: 'formalizations', title: 'Vérification de mon immatriculation', status: 'IN_REVIEW', data }).select('*').single());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ta demande a changé. Actualise avant de réessayer.');
    await audit(bid, 'REGISTRATION_CLAIM_SUBMITTED', (row as Row).id);
    { const { sendDossierReceived } = await import('./email/activityEmails.server'); await sendDossierReceived(db, business, { id: (row as Row).id, title: String((row as Row).title), revision: (row as Row).revision ?? 0 }); }
    if (conflict) {
      await audit(bid, 'REGISTRATION_CLAIM_DISPUTED', (row as Row).id);
      const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[];
      try { await notifyUsers(db, admins.map(x => String(x.user_id)), { businessId: bid, title: 'Litige : numéro d’immatriculation revendiqué deux fois', body: `${business.name} · ${reference}. Arbitrage requis avant toute confirmation.`, dedupeKey: `claim-dispute:${(row as Row).id}` }); } catch (e) { console.error('dispute notify', (e as Error).message); }
    }
    return toRecord(row as Row);
  }
  if (a === 'formalizations' && b2 && c === 'certificate' && method === 'POST') {
    // The client adds the certificate received from the authority; it is read and checked automatically right away.
    owner(business);
    const current = await findRecord(bid, 'formalizations', b2);
    if (current.status !== 'DEPOSIT_REPORTED' || current.data['origin']) fail(409, 'NOT_READY', 'Ton dossier doit d’abord être déposé auprès de l’autorité.');
    const documentId = text(object(body).documentId, 'Certificat', 40);
    const doc = await q(db.from('documents').select('id, category').eq('id', documentId).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!doc || doc.category === 'Formalisation') fail(409, 'INVALID_EVIDENCE', 'Choisis le certificat reçu de l’autorité, pas un document préparé par Sankofa.');
    const row = await q(db.from('records').update({ data: { ...current.data, certificateDocumentId: documentId, certificateReceivedAt: now() }, updated_at: now() }).eq('id', current.id).eq('business_id', bid).eq('status', 'DEPOSIT_REPORTED').eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ton dossier a changé. Actualise avant de réessayer.');
    await audit(bid, 'FORMALIZATION_CERTIFICATE_RECEIVED', current.id);
    try { return await scanProof(bid, current.id, documentId, 'CLIENT'); }
    catch (e) { console.error('proof scan', (e as Error).message); return { scan: null, recorded: false, record: toRecord(row as Row) }; }
  }
  if (a === 'entreprenant' && b2 && (c === 'redirect' || c === 'receipt') && method === 'POST') {
    // Mode A: the redirection is recorded as « redirigé », never as « déposé »; a received receipt stays « non vérifié ».
    owner(business);
    const current = await findRecord(bid, 'formalizations', b2);
    if (current.data['origin'] !== ENTREPRENANT_ORIGIN) fail(404, 'NOT_FOUND', 'Dossier d’entreprenant introuvable.');
    if (current.status !== 'APPROVED') fail(409, 'NOT_READY', 'Ton dossier doit d’abord être vérifié par LEGALIS AFRICA.');
    const caps = integrationCapabilities(business.country);
    if (caps.mode !== 'REDIRECT' || !caps.officialUrl) fail(409, 'CHANNEL_UNAVAILABLE', 'Aucun canal officiel vérifié n’est configuré pour ce pays.');
    let patch: Data;
    if (c === 'redirect') {
      if (current.data['redirectedAt']) return { url: caps.officialUrl, record: current };
      patch = { redirectedAt: now(), redirectUrl: caps.officialUrl };
    } else {
      const documentId = text(object(body).documentId, 'Justificatif', 40);
      const doc = await q(db.from('documents').select('id, category').eq('id', documentId).eq('business_id', bid).maybeSingle()) as Row | null;
      if (!doc || doc.category === 'Formalisation') fail(409, 'INVALID_EVIDENCE', 'Choisis le justificatif reçu de l’autorité, pas un document préparé par Sankofa.');
      patch = { receiptDocumentId: documentId, receiptReceivedAt: now() };
    }
    const row = await q(db.from('records').update({ data: { ...current.data, ...patch }, updated_at: now() }).eq('id', current.id).eq('business_id', bid).eq('status', 'APPROVED').eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ton dossier a changé. Actualise avant de réessayer.');
    await audit(bid, c === 'redirect' ? 'ENTREPRENANT_REDIRECTED' : 'ENTREPRENANT_RECEIPT_RECEIVED', current.id);
    if (c === 'receipt') {
      // Read and checked automatically right away; on any doubt the team checks it.
      try { const r = await scanProof(bid, current.id, String(patch['receiptDocumentId']), 'CLIENT'); return { url: caps.officialUrl, record: r.record }; }
      catch (e) { console.error('proof scan', (e as Error).message); await notifyOwners(bid, 'Justificatif reçu', 'Il sera lu et contrôlé automatiquement dans quelques minutes.'); }
    }
    return { url: caps.officialUrl, record: toRecord(row as Row) };
  }
  if (a === 'workspace' && method === 'GET') {
    // V6 : colonnes utiles seulement ; le journal d'activité n'est plus envoyé ici (lecture page par page via /activity).
    const { RECORD_COLUMNS, DOCUMENT_COLUMNS, JOURNAL_COLUMNS } = await import('./workspacePaging');
    const canJournal = await (await import('./engineRecords.server')).journalReadable(ctx, bid);
    // PER-07 : toutes les lignes, lues par pages de 1 000, sinon les totaux et les listes s'arrêtent en silence à 1 000.
    const [records, journal, documents] = await Promise.all([
      allRows((a, b) => q(db.from('records').select(RECORD_COLUMNS).eq('business_id', bid).order('updated_at', { ascending: false }).order('id').range(a, b))),
      !canJournal ? Promise.resolve([]) : allRows((a, b) => q(db.from('journal').select(JOURNAL_COLUMNS).eq('business_id', bid).order('date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b))),
      allRows((a, b) => q(db.from('documents').select(DOCUMENT_COLUMNS).eq('business_id', bid).order('created_at', { ascending: false }).order('id').range(a, b))),
    ]);
    const { withCarnetDue } = await import('./salesChain.server');
    return { business, records: await withCarnetDue(ctx, bid, (records as Row[]).map(toRecord)), journal: (journal as Row[]).map(toLedger), documents: (documents as Row[]).map(toDoc), audit: [], connectors };
  }
  if (a === 'activity' && method === 'GET' && !c) {
    const { ACTIVITY_PAGE_SIZE, AUDIT_COLUMNS, activityPage, parseBeforeSeq } = await import('./workspacePaging');
    const before = parseBeforeSeq(b2);
    if (before === 'invalid') fail(400, 'INVALID_INPUT', 'Page invalide.');
    let query = db.from('audit').select(AUDIT_COLUMNS).eq('business_id', bid).order('seq', { ascending: false }).limit(ACTIVITY_PAGE_SIZE + 1);
    if (typeof before === 'number') query = query.lt('seq', before);
    const rows = await q(query) as Row[];
    return activityPage(rows.map(r => ({ ...toAudit(r), seq: Number(r.seq) })), ACTIVITY_PAGE_SIZE);
  }
  if (a === 'marketplace' && method === 'GET') {
    const services = await q(db.from('partner_services').select('*').eq('country', business.country).eq('active', true).order('created_at', { ascending: false }).limit(200)) as Row[];
    const ids = [...new Set(services.map(x => x.partner_user_id))];
    const apps = ids.length ? await q(db.from('partner_applications').select('user_id, organization, status').in('user_id', ids)) as Row[] : [];
    const ok = new Map(apps.filter(x => x.status === 'APPROVED').map(x => [x.user_id, x.organization]));
    return services.filter(x => ok.has(x.partner_user_id)).map(x => ({ ...toService(x), organization: ok.get(x.partner_user_id) }));
  }
  if (a === 'orders') {
    if (!b2 && method === 'GET') return (await q(db.from('service_orders').select('*').eq('business_id', bid).order('created_at', { ascending: false }).limit(100)) as Row[]).map(toOrder);
    owner(business);
    if (!b2 && method === 'POST') {
      const o = object(body);
      const sid = String(o.serviceId ?? '');
      if (!/^[0-9a-f-]{36}$/i.test(sid)) fail(400, 'INVALID_INPUT', 'Prestation invalide.');
      const svc = await q(db.from('partner_services').select('*').eq('id', sid).eq('active', true).eq('country', business.country).maybeSingle()) as Row | null;
      const app = svc ? await q(db.from('partner_applications').select('status').eq('user_id', svc.partner_user_id).maybeSingle()) as Row | null : null;
      if (!svc || app?.status !== 'APPROVED') fail(404, 'NOT_FOUND', 'Cette prestation n’est plus disponible.');
      if (svc.partner_user_id === actor.id) fail(400, 'INVALID_INPUT', 'Tu ne peux pas commander ta propre prestation.');
      const note = o.note ? text(o.note, 'Précisions', 1000) : null;
      const row = await q(db.from('service_orders').insert({ business_id: bid, service_id: svc.id, partner_user_id: svc.partner_user_id, ordered_by: actor.id, title: svc.title, price_fcfa: svc.price_fcfa, booking_fee_fcfa: bookingFee(svc.price_fcfa), note }).select('*').single()) as Row;
      await audit(bid, 'SERVICE_ORDERED', row.id);
      return toOrder(row);
    }
    if (b2 && c === 'cancel' && method === 'POST') {
      const rows = await q(db.from('service_orders').update({ status: 'CANCELLED', updated_at: now() }).eq('id', b2).eq('business_id', bid).eq('status', 'AWAITING_PAYMENT').select('*')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'Une commande payée ne peut plus être annulée ici ; contacte l’assistance.');
      await audit(bid, 'SERVICE_ORDER_CANCELLED', b2);
      return toOrder(rows[0]);
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (a === 'products') {
    const list = async () => (await q(db.from('business_products').select('*').eq('business_id', bid).order('created_at')) as Row[]).map(toProduct);
    if (!b2 && method === 'GET') return list();
    owner(business);
    if (!b2 && method === 'POST') {
      const existing = await (await import('./whatsappCreation.server')).whatsappExisting(ctx, 'business_products', bid, whatsappCreationId); if (existing) return list();
      const o = object(body);
      const price = o.price === undefined || o.price === '' || o.price === null ? null : Number(o.price);
      const err = productError({ name: String(o.name ?? ''), description: String(o.description ?? ''), price });
      if (err) fail(400, 'INVALID_INPUT', err);
      if ((await list()).length >= MAX_PRODUCTS_PER_BUSINESS) fail(409, 'LIMIT', `Maximum ${MAX_PRODUCTS_PER_BUSINESS} produits.`);
      await q(db.from('business_products').insert({ ...(whatsappCreationId ? { id: whatsappCreationId } : {}), business_id: bid, name: String(o.name).trim(), description: String(o.description ?? '').trim() || null, price_fcfa: price }));
      await audit(bid, 'PRODUCT_PUBLISHED', bid);
      return list();
    }
    if (b2 && method === 'DELETE') {
      await q(db.from('business_products').delete().eq('id', b2).eq('business_id', bid));
      await audit(bid, 'PRODUCT_REMOVED', b2);
      return list();
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (a === 'appointments') {
    if (!b2 && method === 'GET') return (await q(db.from('expert_appointments').select('*').eq('business_id', bid).order('created_at', { ascending: false }).limit(50)) as Row[]).map(toAppt);
    if (!b2 && method === 'POST') {
      owner(business);
      const { data: staffBook, error: staffBookErr } = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' });
      // Unreadable role: stop instead of treating an admin as a client (or the reverse).
      if (staffBookErr) throw new Error(`role check ${staffBookErr.code}`);
      if (!staffBook) { // équipe Legalis Africa : accès sans abonnement
        const { canBookExpert, companyFormed } = await import('./payments');
        const { data: forms, error: formsErr } = await db.from('records').select('kind,status').eq('business_id', bid).eq('kind', 'formalizations');
        if (formsErr) throw new Error(`formalization read ${formsErr.code}`);
        if (!companyFormed((forms ?? []) as { kind: string; status: string }[])) fail(403, 'COMPANY_NOT_FORMED', 'Termine d’abord la création de ton entreprise (immatriculation réalisée) avant de demander un rendez-vous.');
        const { status: sub } = await (await import('./subscription.server')).loadSubscription(db, bid);
        if (sub.state === 'PAUSED') fail(402, 'SUBSCRIPTION_PAUSED', 'Ton abonnement est en pause. Reprends-le dans « Mon abonnement » pour demander un rendez-vous.');
        if (!canBookExpert(sub.plan)) fail(402, 'SUBSCRIPTION_REQUIRED', 'Abonne-toi (TPE 5 000 FCFA ou PME 15 000 FCFA) pour demander un rendez-vous avec un expert.');
      }
      const o = object(body);
      const req = { profession: String(o.profession ?? ''), topic: String(o.topic ?? ''), mode: String(o.mode ?? ''), slots: Array.isArray(o.slots) ? (o.slots as unknown[]).map(String) : [] };
      const err = appointmentError(req, Date.now());
      if (err) fail(400, 'INVALID_INPUT', err);
      const existing = await (await import('./whatsappCreation.server')).whatsappExisting(ctx, 'expert_appointments', bid, whatsappCreationId); if (existing) return toAppt(existing);
      // Cahier UX DEV-03 : la même demande encore en attente n'est pas créée une seconde fois (double appui, renvoi après coupure).
      const twin = await q(db.from('expert_appointments').select('*').eq('business_id', bid).eq('status', 'REQUESTED').eq('profession', req.profession).eq('mode', req.mode).eq('topic', req.topic.trim()).order('created_at', { ascending: false }).limit(10)) as Row[];
      const slots = req.slots.map(s => new Date(s).toISOString());
      // Same request = same slots too: other time slots are a new request and must be kept.
      const same = twin.find(r => JSON.stringify(((r.preferred_slots ?? []) as string[]).map(x => new Date(x).toISOString())) === JSON.stringify(slots));
      if (same) return { ...toAppt(same), duplicate: true };
      const row = await q(db.from('expert_appointments').insert({ ...(whatsappCreationId ? { id: whatsappCreationId } : {}), business_id: bid, requested_by: actor.id, country: business.country, profession: req.profession, topic: req.topic.trim(), mode: req.mode, preferred_slots: slots }).select('*').single()) as Row;
      await audit(bid, 'APPOINTMENT_REQUESTED', row.id);
      return toAppt(row);
    }
    if (b2 && c === 'cancel' && method === 'POST') {
      owner(business);
      const updated = await q(db.from('expert_appointments').update({ status: 'CANCELLED', updated_at: now() }).eq('id', b2).eq('business_id', bid).in('status', ['REQUESTED', 'CONFIRMED']).select('*, partner_user_id')) as Row[];
      if (!updated.length) fail(409, 'INVALID_STATE', 'Ce rendez-vous ne peut plus être annulé.');
      await audit(bid, 'APPOINTMENT_CANCELLED', b2);
      if (updated[0].partner_user_id) await q(db.from('notifications').insert({ user_id: updated[0].partner_user_id, business_id: bid, title: 'Rendez-vous annulé', body: `${business.name} a annulé le rendez-vous.` }));
      return toAppt(updated[0]);
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (a === 'advisors') {
    owner(business);
    const listAdvisors = async () => {
      const members = await q(db.from('memberships').select('user_id').eq('business_id', bid).eq('role', 'ASSISTANT')) as Row[];
      const ids = members.map(m => m.user_id);
      if (!ids.length) return [];
      const [profiles, apps] = await Promise.all([
        q(db.from('profiles').select('id, name, email').in('id', ids)) as Promise<Row[]>,
        q(db.from('partner_applications').select('user_id, profession, organization').in('user_id', ids)) as Promise<Row[]>,
      ]);
      return ids.map(id => { const p = profiles.find(x => x.id === id); const ap = apps.find(x => x.user_id === id); return { userId: id, name: p?.name ?? '', email: p?.email ?? '', profession: ap?.profession ?? null, organization: ap?.organization ?? null }; });
    };
    if (!b2 && method === 'GET') return listAdvisors();
    if (!b2 && method === 'POST') {
      const email = text(object(body).email, 'E-mail du partenaire', 200).trim().toLowerCase();
      const { confirmedProfileByEmail } = await import('./profileLookup.server');
      const profile = await confirmedProfileByEmail(db as never, email) as Row | null;
      const candidate = profile ? await q(db.from('partner_applications').select('status, profession, country').eq('user_id', profile.id).maybeSingle()) as Row | null : null;
      const current = await listAdvisors();
      const member = profile ? await q(db.from('memberships').select('role').eq('business_id', bid).eq('user_id', profile.id).maybeSingle()) : null;
      const err = advisorError(candidate, business.country, current.length, Boolean(member));
      if (err) fail(400, 'INVALID_ADVISOR', err);
      await q(db.from('memberships').insert({ user_id: profile.id, business_id: bid, role: 'ASSISTANT' }));
      await audit(bid, 'ADVISOR_ACCESS_GRANTED', profile.id);
      await q(db.from('notifications').insert({ user_id: profile.id, business_id: bid, title: `Nouveau client : ${business.name}`, body: 'Le dirigeant t’a donné un accès de préparation à son entreprise.' }));
      return listAdvisors();
    }
    if (b2 && method === 'DELETE') {
      if (!/^[0-9a-f-]{36}$/i.test(b2)) fail(400, 'INVALID_INPUT', 'Partenaire invalide.');
      await q(db.from('memberships').delete().eq('business_id', bid).eq('user_id', b2).eq('role', 'ASSISTANT'));
      await audit(bid, 'ADVISOR_ACCESS_REVOKED', b2);
      return listAdvisors();
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (a === 'cashiers') {
    // IAM-01 : le dirigeant nomme ou retire un caissier ; le caissier n'ouvre que le carnet (règles dans cashier.ts).
    owner(business);
    const listCashiers = async () => {
      const ids = (await q(db.from('memberships').select('user_id').eq('business_id', bid).eq('role', 'CASHIER')) as Row[]).map(m => m.user_id as string);
      if (!ids.length) return [];
      const profiles = await q(db.from('profiles').select('id, name, email').in('id', ids)) as Row[];
      return ids.map(id => { const p = profiles.find(x => x.id === id); return { userId: id, name: p?.name ?? '', email: p?.email ?? '' }; });
    };
    if (!b2 && method === 'GET') return listCashiers();
    if (!b2 && method === 'POST') {
      const email = text(object(body).email, 'E-mail du caissier', 200).trim().toLowerCase();
      const { confirmedProfileByEmail } = await import('./profileLookup.server');
      const profile = await confirmedProfileByEmail(db as never, email) as Row | null;
      const member = profile ? await q(db.from('memberships').select('role').eq('business_id', bid).eq('user_id', profile.id).maybeSingle()) : null;
      const err = cashierGrantError(Boolean(profile), Boolean(member), profile?.id === actor.id, (await listCashiers()).length);
      if (err) fail(400, 'INVALID_CASHIER', err);
      await q(db.from('memberships').insert({ user_id: profile.id, business_id: bid, role: 'CASHIER' }));
      await audit(bid, 'CASHIER_ACCESS_GRANTED', profile.id);
      await q(db.from('notifications').insert({ user_id: profile.id, business_id: bid, title: `Accès caissier : ${business.name}`, body: 'Le dirigeant t’a donné l’accès au carnet de son entreprise.' }));
      return listCashiers();
    }
    if (b2 && method === 'DELETE') {
      if (!/^[0-9a-f-]{36}$/i.test(b2)) fail(400, 'INVALID_INPUT', 'Caissier invalide.');
      await q(db.from('memberships').delete().eq('business_id', bid).eq('user_id', b2).eq('role', 'CASHIER'));
      await audit(bid, 'CASHIER_ACCESS_REVOKED', b2);
      return listCashiers();
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (a === 'public' && !b2 && method === 'PATCH') {
    owner(business);
    const o = object(body);
    if (typeof o.publicProfile !== 'boolean') fail(400, 'INVALID_INPUT', 'Choix de publication invalide.');
    const description = o.publicDescription === undefined || o.publicDescription === '' ? '' : text(o.publicDescription, 'Présentation', 600);
    const phone = o.publicPhone === undefined || o.publicPhone === '' ? '' : text(o.publicPhone, 'Téléphone', 30);
    if (phone && !/^[+0-9 ().-]{6,30}$/.test(phone)) fail(400, 'INVALID_INPUT', 'Téléphone invalide.');
    const row = await q(db.from('businesses').update({ public_profile: o.publicProfile, public_description: description, public_phone: phone }).eq('id', bid).select('*').single());
    await audit(bid, o.publicProfile ? 'PUBLIC_PROFILE_PUBLISHED' : 'PUBLIC_PROFILE_HIDDEN', bid);
    return toBusiness(row as Row, business.role);
  }
  if (a === 'export' && method === 'GET') {
    owner(business);
    await burstGuard();
    const exportedAt = now();
    await audit(bid, 'EVIDENCE_MANIFEST_EXPORTED', bid);
    const canJournal = await (await import('./engineRecords.server')).journalReadable(ctx, bid);
    const [records, journal, documents, events] = await Promise.all([
      allRows((a, b) => q(db.from('records').select('*').eq('business_id', bid).order('id').range(a, b))),
      !canJournal ? Promise.resolve([]) : allRows((a, b) => q(db.from('journal').select('*').eq('business_id', bid).order('id').range(a, b))),
      allRows((a, b) => q(db.from('documents').select('*').eq('business_id', bid).order('id').range(a, b))),
      allRows((a, b) => q(db.from('audit').select('*').eq('business_id', bid).order('seq').range(a, b))),
    ]);
    const payload = { business, records: (records as Row[]).map(toRecord), journal: (journal as Row[]).map(toLedger), documents: (documents as Row[]).map(toDoc), audit: (events as Row[]).map(toAudit) };
    return { schemaVersion: 'sankofa-one-export/1', exportedAt, ...payload, integrity: { algorithm: 'SHA-256', payloadChecksum: await sha(JSON.stringify(payload)) }, includesDocumentBytes: false };
  }
  if (a === 'documents' && !b2 && method === 'POST') {
    const o = object(body);
    const name = text(o.name, 'Nom du document', 180);
    if (/[\r\n\x00-\x1f]/.test(name)) fail(400, 'INVALID_INPUT', 'Nom de document invalide.');
    const category = text(o.category, 'Catégorie', 80);
    // « Signés » and « Formalisation » are only written by SANKOFA ONE: an import can never pass for a signed or prepared act.
    if (/^(signés|signes|formalisation)$/i.test(category.trim())) fail(400, 'INVALID_INPUT', 'Catégorie d’import invalide.');
    const mimeType = text(o.mimeType, 'Type de fichier', 80);
    if (!['application/pdf', 'image/png', 'image/jpeg', 'text/plain'].includes(mimeType)) fail(400, 'INVALID_FILE', 'Formats acceptés : PDF, PNG, JPEG et TXT.');
    const b64 = o.contentBase64;
    if (typeof b64 !== 'string' || b64.length > Math.ceil(MAX_FILE_SIZE / 3) * 4 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail(400, 'INVALID_FILE', 'Contenu du fichier invalide ou supérieur à 5 Mo.');
    const content = b64decode(b64 as string);
    if (!content.length || content.length > MAX_FILE_SIZE) fail(400, 'INVALID_FILE', 'Le fichier doit contenir entre 1 octet et 5 Mo, encodé en base64 valide.');
    const pdf = [37, 80, 68, 70, 45], png = [137, 80, 78, 71, 13, 10, 26, 10];
    const starts = (sig: number[]) => sig.every((v, i) => content[i] === v);
    let matches = false;
    if (mimeType === 'application/pdf') matches = starts(pdf);
    else if (mimeType === 'image/png') matches = starts(png);
    else if (mimeType === 'image/jpeg') matches = starts([255, 216, 255]);
    else { try { new TextDecoder('utf-8', { fatal: true }).decode(content); matches = !content.includes(0); } catch { matches = false; } }
    if (!matches) fail(400, 'INVALID_FILE', 'Le contenu ne correspond pas au type de fichier annoncé.');
    const checksum = await sha(content);
    const existing = await q(db.from('documents').select('*').eq('business_id', bid).eq('checksum', checksum).maybeSingle()) as Row | null;
    if (existing) { await audit(bid, 'DOCUMENT_DUPLICATE_REUSED', existing.id); return { ...toDoc(existing), duplicate: true }; }
    const last = await q(db.from('documents').select('version').eq('business_id', bid).eq('name', name).order('version', { ascending: false }).limit(1).maybeSingle()) as Row | null;
    const id = crypto.randomUUID();
    const storagePath = `${bid}/${id}`;
    const up = await db.storage.from('documents').upload(storagePath, content, { contentType: mimeType, upsert: false });
    if (up.error) { console.error('storage', up.error.message); fail(500, 'INTERNAL_ERROR', 'Le document n’a pas pu être enregistré.'); }
    const row = await q(db.from('documents').insert({ id, business_id: bid, name, category, mime_type: mimeType, size: content.length, checksum, version: Number(last?.version ?? 0) + 1, storage_path: storagePath }).select('*').single());
    await audit(bid, 'DOCUMENT_STORED', id);
    return toDoc(row as Row);
  }
  if (a === 'documents' && b2 && c === 'trace' && method === 'GET') {
    // F11 TRUST — « D'où vient ce document ? » for members of the business; share links only for owners.
    const doc = await q(db.from('documents').select('id, name, category, version, created_at, checksum, size, mime_type').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!doc) fail(404, 'NOT_FOUND', 'Document introuvable dans cette entreprise.');
    const [links, jobs, reviews, forms, lineage] = await Promise.all([
      q(db.from('record_documents').select('record_id, role, link_source, field, generation_action, created_at').eq('business_id', bid).eq('document_id', b2).order('created_at').limit(50)),
      q(db.from('document_generation_jobs').select('generator_version, trigger, state, finished_at').eq('business_id', bid).contains('document_ids', [b2]).order('created_at').limit(20)),
      q(db.from('document_reviews').select('decision, document_version, document_checksum, reviewer_id, created_at').eq('business_id', bid).eq('document_id', b2).order('created_at').limit(50)),
      q(db.from('records').select('id, title, status, data').eq('business_id', bid).eq('kind', 'formalizations').limit(100)),
      readPages((a, b) => q(db.from('document_lineage').select('document_id, parent_document_id, relation').eq('business_id', bid).order('id').range(a, b)) as Promise<Row[]>),
    ]) as Row[][];
    // Walk the version chain both ways (bounded), from the recorded lineage only.
    const up: { id: string; relation: string }[] = [], down: { id: string; relation: string; parentId?: string }[] = [];
    for (let cur = String(b2), i = 0; i < 20; i++) { const l = lineage!.find(x => x.document_id === cur); if (!l || up.some(u => u.id === l.parent_document_id)) break; up.push({ id: l.parent_document_id, relation: l.relation }); cur = l.parent_document_id; }
    // Lot C0 : toutes les suites (signatures et corrections), branche par branche.
    const { descendantsOf } = await import('./documentTrace');
    down.push(...descendantsOf(lineage as never, String(b2)));
    const chainIds = [...up, ...down].map(x => x.id);
    const chainDocs = chainIds.length ? await q(db.from('documents').select('id, name, version, created_at, checksum').eq('business_id', bid).in('id', chainIds)) as Row[] : [];
    const ver = (x: { id: string; relation: string; parentId?: string }) => { const d = chainDocs.find(c => c.id === x.id); return d ? { id: d.id, name: d.name, version: d.version, createdAt: d.created_at, checksum: d.checksum, relation: x.relation, ...(x.parentId && x.parentId !== String(b2) ? { parentId: x.parentId } : {}) } : null; };
    // Lot C0 : relecteurs numérotés (jamais leur identifiant) ; deux relectures nécessaires si le producteur est inconnu.
    const reviewerNo = new Map<string, number>();
    for (const r of reviews!) if (!reviewerNo.has(String(r.reviewer_id))) reviewerNo.set(String(r.reviewer_id), reviewerNo.size + 1);
    const { producersOf } = await import('./dossierDocuments.server');
    const reviewsNeeded: 1 | 2 = (await producersOf(db as never, [String(b2)])).has(String(b2)) ? 1 : 2;
    const { documentStatus, officialDocumentIds, depositDocumentIds } = await import('./documentStatus');
    const recs = forms!.map(r => ({ kind: 'formalizations' as const, status: r.status, data: r.data ?? {} }));
    const titles = new Map(forms!.map(r => [r.id, r.title]));
    const extraTitles = links!.filter(l => !titles.has(l.record_id)).map(l => l.record_id);
    if (extraTitles.length) for (const r of await q(db.from('records').select('id, title').eq('business_id', bid).in('id', extraTitles)) as Row[]) titles.set(r.id, r.title);
    const shares = business.role === 'OWNER' ? await q(db.from('document_shares').select('recipient, expires_at, revoked_at, download_count, max_downloads').eq('business_id', bid).eq('document_id', b2).order('created_at', { ascending: false }).limit(20)) as Row[] : null;
    return {
      doc: { id: doc!.id, name: doc!.name, category: doc!.category, version: doc!.version, createdAt: doc!.created_at, checksum: doc!.checksum, size: doc!.size, mimeType: doc!.mime_type },
      status: documentStatus({ id: doc!.id, category: doc!.category, name: doc!.name }, officialDocumentIds(recs), depositDocumentIds(recs)),
      links: links!.map(l => ({ recordId: l.record_id, recordTitle: String(titles.get(l.record_id) ?? 'Dossier'), role: l.role, source: l.link_source, field: l.field ?? '', action: l.generation_action ?? '', createdAt: l.created_at })),
      jobs: jobs!.map(j => ({ generatorVersion: j.generator_version, trigger: j.trigger, state: j.state, finishedAt: j.finished_at })),
      reviews: reviews!.map(r => ({ decision: r.decision, version: r.document_version, checksum: r.document_checksum, createdAt: r.created_at, reviewer: String(reviewerNo.get(String(r.reviewer_id)) ?? 0) })),
      reviewsNeeded: reviewsNeeded,
      ancestors: up.map(ver).filter(Boolean), descendants: down.map(ver).filter(Boolean),
      shares: shares && shares.map(x => ({ recipient: x.recipient, expiresAt: x.expires_at, revokedAt: x.revoked_at, downloads: x.download_count ?? 0, maxDownloads: x.max_downloads ?? null })),
    };
  }
  if (a === 'documents' && b2 && c === 'sign' && method === 'POST') {
    owner(business);
    const o = object(body);
    if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Coche la case de consentement pour signer.');
    const signerName = text(o.signerName, 'Nom du signataire', 120);
    const sig = o.signaturePng;
    if (typeof sig !== 'string' || sig.length > 700_000 || sig.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(sig)) fail(400, 'INVALID_SIGNATURE', 'Signature manuscrite invalide.');
    const png = b64decode(sig as string);
    if (png.length < 200 || ![137, 80, 78, 71].every((v, i) => png[i] === v)) fail(400, 'INVALID_SIGNATURE', 'Trace ta signature avant de valider.');
    const row = await q(db.from('documents').select('*').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable dans cette entreprise.');
    if (row!.mime_type !== 'application/pdf') fail(400, 'INVALID_FILE', 'Seuls les documents PDF peuvent être signés.');
    const dl = await db.storage.from('documents').download(row!.storage_path);
    if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
    const bytes = new Uint8Array(await dl.data!.arrayBuffer());
    if ((await sha(bytes)) !== row!.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
    { const { signatureBlocked } = await import('./signatureGate.server'); const blocked = await signatureBlocked(db, row as never); if (blocked) fail(409, 'REVIEW_REQUIRED', blocked); }
    const { signPdf } = await import('./documents.server');
    const signed = await signPdf(db, business, { original: bytes, originalName: row!.name, originalChecksum: row!.checksum, signaturePng: png, signerName, signerEmail: actor.email ?? '', signerId: actor.id, ip: '' });
    await audit(bid, 'DOCUMENT_SIGNED', signed.id);
    // F11-04: the signed version points to the original it was made from (append-only lineage).
    const lineage = { business_id: bid, document_id: signed.id, parent_document_id: row!.id, relation: 'SIGNED' };
    let lin = await db.from('document_lineage').insert(lineage);
    if (lin.error && lin.error.code !== '23505') lin = await db.from('document_lineage').insert(lineage); // une seconde tentative
    if (lin.error && lin.error.code !== '23505') console.error('SIGNED_LINEAGE_MISSING', signed.id, lin.error.code);
    const out = await q(db.from('documents').select('*').eq('id', signed.id).single());
    return toDoc(out as Row);
  }
  if (a === 'documents' && b2 && c === 'sign-requests' && method === 'POST') {
    owner(business);
    const { signersError } = await import('./signingFlow');
    const list = (object(body).signers ?? []) as { name?: unknown; email?: unknown }[];
    const err = signersError(list); if (err) fail(400, 'INVALID_INPUT', err);
    const row = await q(db.from('documents').select('id, name, mime_type, business_id, version, checksum').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable dans cette entreprise.');
    if (row!.mime_type !== 'application/pdf') fail(400, 'INVALID_FILE', 'Seuls les documents PDF peuvent être signés.');
    { const { signatureBlocked } = await import('./signatureGate.server'); const blocked = await signatureBlocked(db, row as never); if (blocked) fail(409, 'REVIEW_REQUIRED', blocked); }
    const { linkExpiry } = await import('./signingFlow');
    const expiresAt = linkExpiry();
    const reqId = crypto.randomUUID();
    await q(db.from('signature_requests').insert({ id: reqId, business_id: bid, document_id: row!.id, current_document_id: row!.id, title: String(row!.name).slice(0, 200), created_by: actor.id }));
    const links: { position: number; name: string; token: string }[] = [];
    const signerRows = [];
    for (const [i, sgn] of list.entries()) {
      const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
      signerRows.push({ request_id: reqId, position: i + 1, name: String(sgn.name).trim(), email: String(sgn.email).trim().toLowerCase(), token_hash: await sha(token), expires_at: expiresAt });
      links.push({ position: i + 1, name: String(sgn.name).trim(), token });
    }
    await q(db.from('signature_signers').insert(signerRows));
    await audit(bid, 'SIGNATURE_REQUESTED', reqId);
    return { id: reqId, links, expiresAt };
  }
  if (a === 'signature-requests' && !b2 && method === 'GET') {
    const reqs = await q(db.from('signature_requests').select('*').eq('business_id', bid).order('created_at', { ascending: false }).limit(50)) as Row[];
    const ids = reqs.map(r => r.id);
    const signers = ids.length ? await q(db.from('signature_signers').select('id, request_id, position, name, email, status, signed_at, expires_at, revoked_at').in('request_id', ids).order('position')) as Row[] : [];
    return reqs.map(r => ({ id: r.id, title: r.title, status: r.status, createdAt: r.created_at, currentDocumentId: r.current_document_id, signers: signers.filter(x => x.request_id === r.id).map(x => ({ position: x.position, name: x.name, email: x.email, status: x.status, signedAt: x.signed_at, expiresAt: x.expires_at ?? null, revokedAt: x.revoked_at ?? null })) }));
  }
  if (a === 'signature-requests' && b2 && c === 'relink' && method === 'POST') {
    owner(business);
    const position = Number(object(body).position);
    const r = await q(db.from('signature_requests').select('status').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!r || r.status !== 'PENDING') fail(409, 'NOT_PENDING', 'Cette demande n’est plus en cours.');
    const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const { linkExpiry } = await import('./signingFlow');
    // Un nouveau lien remplace l'ancien (qui ne marche plus), repart pour 30 jours et lève un retrait éventuel.
    const upd = await q(db.from('signature_signers').update({ token_hash: await sha(token), expires_at: linkExpiry(), revoked_at: null }).eq('request_id', b2).eq('position', position).eq('status', 'WAITING').select('name')) as Row[];
    if (!upd.length) fail(404, 'NOT_FOUND', 'Signataire introuvable ou déjà signé.');
    await audit(bid, 'SIGNATURE_LINK_RENEWED', b2);
    return { position, name: upd[0]!.name, token };
  }
  if (a === 'signature-requests' && b2 && c === 'revoke' && method === 'POST') {
    // Lot C0 : le dirigeant retire le lien personnel d'un signataire ; il pourra en créer un nouveau plus tard.
    owner(business);
    const position = Number(object(body).position);
    if (!Number.isSafeInteger(position) || position < 1) fail(400, 'INVALID_INPUT', 'Signataire invalide.');
    const r = await q(db.from('signature_requests').select('status').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!r || r.status !== 'PENDING') fail(409, 'NOT_PENDING', 'Cette demande n’est plus en cours.');
    const upd = await q(db.from('signature_signers').update({ revoked_at: now() }).eq('request_id', b2).eq('position', position).eq('status', 'WAITING').is('revoked_at', null).select('id')) as Row[];
    if (!upd.length) fail(404, 'NOT_FOUND', 'Signataire introuvable, déjà signé ou lien déjà retiré.');
    await audit(bid, 'SIGNATURE_LINK_REVOKED', b2);
    return { ok: true };
  }
  if (a === 'signature-requests' && b2 && c === 'cancel' && method === 'POST') {
    owner(business);
    const upd = await q(db.from('signature_requests').update({ status: 'CANCELLED', updated_at: now() }).eq('id', b2).eq('business_id', bid).eq('status', 'PENDING').select('id')) as Row[];
    if (!upd.length) fail(409, 'NOT_PENDING', 'Cette demande n’est plus en cours.');
    await audit(bid, 'SIGNATURE_CANCELLED', b2);
    return { ok: true };
  }
  if (a === 'passports' && !b2 && method === 'POST') {
    // Passeport entreprise : seul le dirigeant le partage, pour une personne, des parties et une durée choisies.
    owner(business);
    const { passportError, passportReason } = await import('./businessPassport');
    const input = object(body);
    const err = passportError(input); if (err) fail(400, 'INVALID_INPUT', err);
    const active = await q(db.from('business_passports').select('id').eq('business_id', bid).is('revoked_at', null).gt('expires_at', now()).limit(21)) as Row[];
    if (active.length >= 20) fail(429, 'TOO_MANY_PASSPORTS', 'Tu as déjà 20 passeports actifs. Arrête-en un avant d’en créer un autre.');
    const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + Number(input.days) * 86400000).toISOString();
    await q(db.from('business_passports').insert({ id, business_id: bid, recipient: String(input.recipient).trim(), sections: (input.sections as string[]).map(String), token_hash: await sha(token), expires_at: expiresAt, created_by: actor.id, purpose: input.purpose === 'FINANCING' ? 'FINANCING' : 'GENERAL', recipient_kind: input.purpose === 'FINANCING' ? String(input.recipientKind) : null, reason: passportReason(input) }));
    await audit(bid, input.purpose === 'FINANCING' ? 'FINANCING_REQUEST_SHARED' : 'PASSPORT_SHARED', id);
    return { id, token, expiresAt };
  }
  if (a === 'passports' && !b2 && method === 'GET') {
    const rows = await q(db.from('business_passports').select('id, recipient, sections, expires_at, revoked_at, view_count, last_view_at, created_at, purpose, recipient_kind, reason').eq('business_id', bid).order('created_at', { ascending: false }).limit(50)) as Row[];
    // Access journal (F03-05): time and kind of each view or download, newest first, never who or from where.
    const ev = rows.length ? await q(db.from('business_passport_events').select('passport_id, event, created_at').in('passport_id', rows.map(r => r.id)).order('seq', { ascending: false }).limit(1000)) as Row[] : [];
    return rows.map(r => {
      const mine = ev.filter(e => e.passport_id === r.id);
      return { id: r.id, recipient: r.recipient, sections: r.sections, expiresAt: r.expires_at, revokedAt: r.revoked_at, viewCount: r.view_count, lastViewAt: r.last_view_at, createdAt: r.created_at, purpose: r.purpose ?? 'GENERAL', recipientKind: r.recipient_kind ?? null, reason: r.reason ?? null,
        downloads: mine.filter(e => e.event === 'DOWNLOAD').length, events: mine.slice(0, 20).map(e => ({ event: e.event, at: e.created_at })) };
    });
  }
  if (a === 'passports' && b2 && c === 'revoke' && method === 'POST') {
    owner(business);
    const upd = await q(db.from('business_passports').update({ revoked_at: now() }).eq('id', b2).eq('business_id', bid).is('revoked_at', null).select('id')) as Row[];
    if (!upd.length) fail(404, 'NOT_FOUND', 'Passeport introuvable ou déjà arrêté.');
    await audit(bid, 'PASSPORT_REVOKED', b2);
    return { ok: true };
  }
  if (a === 'documents' && b2 && c === 'shares' && method === 'POST') {
    owner(business);
    const { shareError } = await import('./vault');
    const input = object(body);
    const err = shareError(input); if (err) fail(400, 'INVALID_INPUT', err);
    const row = await q(db.from('documents').select('id').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable dans cette entreprise.');
    const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + Number(input.days) * 86400000).toISOString();
    await q(db.from('document_shares').insert({ id, business_id: bid, document_id: b2, recipient: String(input.recipient).trim(), token_hash: await sha(token), expires_at: expiresAt, max_downloads: Number(input.maxDownloads), created_by: actor.id }));
    await audit(bid, 'DOCUMENT_SHARED', b2);
    return { id, token, expiresAt };
  }
  if (a === 'document-shares' && !b2 && method === 'GET') {
    const rows = await q(db.from('document_shares').select('id, document_id, recipient, expires_at, max_downloads, download_count, revoked_at, last_access_at, created_at').eq('business_id', bid).order('created_at', { ascending: false }).limit(100)) as Row[];
    return rows.map(r => ({ id: r.id, documentId: r.document_id, recipient: r.recipient, expiresAt: r.expires_at, maxDownloads: r.max_downloads, downloadCount: r.download_count, revokedAt: r.revoked_at, lastAccessAt: r.last_access_at, createdAt: r.created_at }));
  }
  if (a === 'document-shares' && b2 && c === 'revoke' && method === 'POST') {
    owner(business);
    const upd = await q(db.from('document_shares').update({ revoked_at: now() }).eq('id', b2).eq('business_id', bid).is('revoked_at', null).select('document_id')) as Row[];
    if (!upd.length) fail(404, 'NOT_FOUND', 'Partage introuvable ou déjà révoqué.');
    await audit(bid, 'DOCUMENT_SHARE_REVOKED', String(upd[0]!.document_id));
    return { ok: true };
  }
  if (a === 'documents' && b2 && c === 'download' && method === 'GET') {
    const row = await q(db.from('documents').select('*').eq('id', b2).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable dans cette entreprise.');
    await burstGuard();
    const dl = await db.storage.from('documents').download(row!.storage_path);
    if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
    const bytes = new Uint8Array(await dl.data!.arrayBuffer());
    if ((await sha(bytes)) !== row!.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
    await audit(bid, 'DOCUMENT_DOWNLOADED', row!.id);
    return { name: row!.name, mimeType: row!.mime_type, contentBase64: b64encode(bytes) };
  }
  return recordRoutes(ctx, method, parts, body, business);
}
