import { commissionState, refundedPayments } from './partnerClientele';
// Engine routes of the Legalis Africa back-office (review queue, proofs, partners, country scope, steering); reached only through createEngine.
import { isSpotCheckPending } from './spotCheck';
import { steeringStats } from './adminStats';
import { financingByCountry, financingRequestStats } from './financingRequests';
import { countryName } from './countries';
import { adminScope } from './adminScope';
import { funnelReport } from './funnel';
import { capabilityMatrix, SERVICES, SERVICE_STATE_LABEL, CHANNELS, CHANNEL_STATE_LABEL, MATRIX_VERSION } from './capabilityMatrix';
import { isRegistrationClaim } from './existingRegistration';
import { FEATURES } from './featureFlags';
import { CONFLICTING_STATUSES, claimProofError, referenceKey } from './v52/existingCompany';
import { readPages } from './pagedRead';
import { taxReviewError } from './v52/taxProfile';
import { toCsv } from './csv';
import { cepiciConfigured, cepiciStatus, cepiciSubmit } from './cepici.server';
import { notifyUsers } from './notify.server';
import { BIRTH_EXTRACT_FIELD, EVIDENCE_FIELDS, evidenceError } from './compliance';
import { atStateDesk, STATE_DESK_LOCK } from './stateDesk';
import { SEAT_DOC_FIELDS } from './seatPlan';
import type { ResourceKind } from './types';
import { sha256Hex as sha } from './hash';
import { kinds, fail, correctionCall, now, object, text, data, validDate, canTransition, toBusiness, toRecord, toDoc, b64encode } from './engineBase.server';
import type { Data, Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { verificationInput, verificationDateValid, partnerIdentityKey, partnerActivationError, currentPartnerVerification } from './partnerVerification';

export async function adminRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q, auditMany, audit, findRecord, checkDossier, toTaxProfile, deskSignatureGate, notifyOwners, funnelEvent, dossierInputHash, runTrackedGeneration, scanProof } = ctx;
  const { data: isAdmin, error: isAdminErr } = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' });
  // Unreadable role: stop instead of treating an admin as a client (or the reverse).
  if (isAdminErr) throw new Error(`role check ${isAdminErr.code}`);
  if (!isAdmin) fail(403, 'FORBIDDEN', 'Accès réservé à l’équipe Legalis Africa.');
  // Rôle vérifié avant toute lecture de table (aucune donnée lue pour un non-administrateur).
  const scopeRows = await q(db.from('admin_scopes').select('scope').eq('user_id', actor.id)) as Row[];
  const scope = adminScope(scopeRows.map(r => String(r.scope)));
  if (!scope.global && !scope.countries.length) fail(403, 'FORBIDDEN', 'Aucun pays n’est attribué à ce compte administrateur.');
  // Paged: a country with more than 1000 companies must not be cut to an arbitrary 1000.
  const scopedIds = scope.global ? null : (await readPages((a, b) => q(db.from('businesses').select('id').in('country', scope.countries).order('id').range(a, b)) as Promise<Row[]>)).map(b => b.id as string);
  const assertScope = async (businessId: string) => {
    if (scope.global) return;
    const b = await q(db.from('businesses').select('country').eq('id', businessId).maybeSingle()) as Row | null;
    if (!b || !scope.countries.includes(b.country)) fail(403, 'FORBIDDEN', 'Ce dossier relève d’un autre pays.');
  };
  // Four eyes: an administrator never validates, records a deposit or a proof, or re-checks a dossier of a company they belong to.
  const assertNotOwnBusiness = async (businessId: string) => {
    const { data, error } = await db.from('memberships').select('user_id').eq('business_id', businessId).eq('user_id', actor.id).maybeSingle();
    if (error) fail(500, 'CHECK_FAILED', 'Vérification impossible. Réessaie.');
    if (data) fail(403, 'SELF_REVIEW', 'Tu es membre de cette entreprise : tu ne peux pas valider son dossier. Un autre administrateur doit le faire.');
  };
  const scopedUsers = scopedIds ? await (async () => {
    const users = new Set<string>();
    // By groups of 100 companies, each group paged: no over-long request, no cut at 1000 memberships.
    for (let i = 0; i < scopedIds.length; i += 100) for (const m of await readPages((a, b) => q(db.from('memberships').select('user_id').in('business_id', scopedIds.slice(i, i + 100)).order('user_id').order('business_id').range(a, b)) as Promise<Row[]>)) users.add(m.user_id as string);
    return [...users];
  })() : null;
  // The data API returns at most 1000 rows per request: big admin reads are paged so statistics are never silently cut at 1000.
  const readAll = async (build: () => any, order: string[] = ['id'], cap = 50000): Promise<any[]> => {
    const out: any[] = [];
    for (let from = 0; from < cap; from += 1000) {
      let b = build();
      for (const o of order) b = b.order(o);
      const page = await q(b.range(from, Math.min(from + 999, cap - 1))) as Row[];
      out.push(...page);
      if (page.length < 1000) break;
    }
    return out;
  };
  const inIds = (query: any, col: string, ids: string[] | null) => ids ? query.in(col, ids.length ? ids : ['00000000-0000-0000-0000-000000000000']) : query;
  const count = async (table: string, filter?: (query: any) => any) => {
    let query = db.from(table).select('id', { count: 'exact', head: true });
    query = table === 'businesses' ? inIds(query, 'id', scopedIds) : table === 'profiles' ? inIds(query, 'id', scopedUsers) : inIds(query, 'business_id', scopedIds);
    if (filter) query = filter(query);
    const { count: total } = await query;
    return total ?? 0;
  };
  if (parts[1] === 'regional-deposit') return (await import('./regionalDeposit.server')).adminRegionalRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'authority-circuits') return (await import('./authorityRegistry.server')).adminCircuitRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'procedures' && parts[2]) {
    const recordId = text(parts[2], 'Dossier', 40);
    const row = await q(db.from('records').select('business_id').eq('id', recordId).eq('kind', 'formalizations').maybeSingle()) as { business_id: string } | null;
    if (!row) fail(404, 'NOT_FOUND', 'Dossier introuvable.');
    await assertScope(row.business_id);
    const steps = await import('./procedureSteps.server');
    if (method === 'GET') return steps.readProcedureBundle(ctx, row.business_id, recordId, true);
    if (method === 'POST') return steps.appendProcedureEvent(ctx, row.business_id, recordId, body);
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'institution-ops') return (await import('./institutionOps.server')).institutionOpsRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'campaigns') return (await import('./campaigns.server')).adminCampaignRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'partner-commissions') {
    // Partner commissions: the rate and the payouts are decided by global administrators only.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { MAX_COMMISSION_BP } = await import('./partnerClientele');
    if (!parts[2] && method === 'GET') {
      const [settings, rows] = await Promise.all([
        q(db.from('partner_commission_settings').select('rate_bp, updated_at').eq('id', 1).maybeSingle()) as Promise<Row | null>,
        readPages((from, to) => q(db.from('partner_commissions').select('*').order('created_at', { ascending: false }).order('id').range(from, to)) as Promise<Row[]>),
      ]);
      const partnerIds = [...new Set(rows.map(r => r.partner_id as string))];
      const refunded = await refundedPayments(db, q, rows.map(r => r.payment_id as string));
      const apps = partnerIds.length ? await q(db.from('partner_applications').select('user_id, organization, country, phone').in('user_id', partnerIds)) as Row[] : [];
      return { rateBp: Number(settings?.rate_bp ?? 0), updatedAt: settings?.updated_at ?? null, items: rows.map(r => { const a = apps.find(x => x.user_id === r.partner_id); return { id: r.id, organization: a?.organization ?? '', country: a?.country ?? '', phone: a?.phone ?? '', product: r.product, base: r.base_amount, rateBp: r.rate_bp, amount: r.amount, status: commissionState(r.status, refunded.has(r.payment_id)), createdAt: r.created_at, paidAt: r.paid_at, paidReference: r.paid_reference }; }) };
    }
    if (parts[2] === 'rate' && method === 'POST') {
      const bp = Number(object(body).rateBp);
      if (!Number.isInteger(bp) || bp < 0 || bp > MAX_COMMISSION_BP) fail(400, 'INVALID_INPUT', 'Taux invalide (entre 0 et 50 %).');
      await q(db.from('partner_commission_settings').upsert({ id: 1, rate_bp: bp, updated_by: actor.id, updated_at: now() }, { onConflict: 'id' }));
      return { rateBp: bp };
    }
    if (parts[2] && parts[3] === 'paid' && method === 'POST') {
      const reference = text(object(body).reference, 'Référence du versement', 120);
      const target = await q(db.from('partner_commissions').select('payment_id').eq('id', text(parts[2], 'Commission', 40)).maybeSingle()) as Row | null;
      if (target && (await refundedPayments(db, q, [String(target.payment_id)])).size) fail(409, 'INVALID_STATE', 'Le client a été remboursé : cette commission n’est plus à verser.');
      const rows = await q(db.from('partner_commissions').update({ status: 'PAID', paid_reference: reference, paid_at: now(), paid_by: actor.id }).eq('id', text(parts[2], 'Commission', 40)).eq('status', 'DUE').select('partner_id, amount')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'Cette commission est déjà marquée payée.');
      try { await notifyUsers(db, [String(rows[0].partner_id)], { title: 'Commission versée', body: `Ta commission de ${Number(rows[0].amount).toLocaleString('fr-FR')} FCFA a été versée (réf. ${reference}).` }); } catch (e) { console.error('commission notify', (e as Error).message); }
      return { ok: true };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'partners' && parts[2] === 'contract-file' && parts[3] && method === 'GET') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const row = await q(db.from('partner_contracts').select('*').eq('id', text(parts[3], 'Convention', 40)).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Convention introuvable.');
    const { download } = await import('./partnerContract.server');
    try { return { contentBase64: b64encode(await download(db, row)), mimeType: 'application/pdf', name: `Convention partenaire ${row.country} - ${row.kind === 'DRAFT' ? 'à signer' : row.kind === 'PARTNER_SIGNED' ? 'signée' : 'signée par les deux parties'}.pdf` }; }
    catch (e) { fail(500, (e as Error).message === 'INTEGRITY' ? 'INTEGRITY_ERROR' : 'INTERNAL_ERROR', 'La convention n’est pas disponible.'); }
  }
  if (parts[1] === 'partners' && method === 'GET') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    // Pending applications are always all listed (bounded), then the latest reviewed ones: a waiting application is never hidden by the cap.
    const [pending, reviewed] = await Promise.all([
      readPages((from, to) => q(db.from('partner_applications').select('*').eq('status', 'PENDING').order('created_at', { ascending: false }).order('id').range(from, to)) as Promise<Row[]>),
      q(db.from('partner_applications').select('*').neq('status', 'PENDING').order('created_at', { ascending: false }).limit(200)) as Promise<Row[]>,
    ]);
    const rows = [...pending, ...reviewed];
    const ids = rows.map(r => r.user_id as string);
    const profiles: Row[] = [], contracts: Row[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const group = ids.slice(i, i + 100);
      profiles.push(...await q(db.from('profiles').select('id, name, email').in('id', group)) as Row[]);
      contracts.push(...await readPages((from, to) => q(db.from('partner_contracts').select('id, user_id, kind, parent_id, fingerprint, created_at, signed_at, signer_name').in('user_id', group).order('created_at', { ascending: true }).order('id').range(from, to)) as Promise<Row[]>));
    }
    const PC = await import('./partnerContract.server');
    return Promise.all(rows.map(async r => {
      const p = profiles.find(x => x.id === r.user_id);
      const person = { id: r.user_id, name: p?.name ?? '', email: p?.email ?? '' };
      const st = await PC.stateOf(contracts.filter(c => c.user_id === r.user_id), r, person);
      return { id: r.id, name: p?.name ?? '', email: p?.email ?? '', profession: r.profession, organization: r.organization, country: r.country, registrationNumber: r.registration_number, phone: r.phone, message: r.message, status: r.status, reviewNote: r.review_note, createdAt: r.created_at, verification: currentPartnerVerification(r, r.verification),
        contract: { status: st.status, fileId: (st.countersigned ?? st.signed ?? st.draft)?.id ?? null, signedAt: st.signed?.signed_at ?? null, signerName: st.signed?.signer_name ?? null, countersignedAt: st.countersigned?.signed_at ?? null } };
    }));
  }
  if (parts[1] === 'partners' && parts[2] && method === 'POST') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const app = await q(db.from('partner_applications').select('*').eq('id', text(parts[2], 'Candidature', 40)).maybeSingle()) as Row | null;
    if (!app) fail(404, 'NOT_FOUND', 'Candidature introuvable.');
    if (parts[3] === 'verify') {
      if (app.country !== 'CI' || app.status === 'APPROVED') fail(409, 'INVALID_STATE', 'Ce contrôle concerne une candidature ivoirienne à vérifier.');
      const parsed = verificationInput.safeParse(body);
      if (!parsed.success) fail(400, 'INVALID_INPUT', 'Indique l’organisme, la source, la date et le résultat, puis confirme le contrôle.');
      const at = now();
      if (!verificationDateValid(parsed.data.checkedOn, at.slice(0, 10))) fail(400, 'INVALID_INPUT', 'La date du contrôle doit être valide et ne peut pas être dans le futur.');
      const verification = { ...parsed.data, identity: partnerIdentityKey(app), checkedBy: actor.id, recordedAt: at };
      const saved = await q(db.from('partner_applications').update({ verification, updated_at: at }).eq('id', app.id).eq('updated_at', app.updated_at).eq('status', app.status).select('id').maybeSingle());
      if (!saved) fail(409, 'CONCURRENT_UPDATE', 'La candidature a changé. Actualise avant de recommencer le contrôle.');
      return { ok: true, verification };
    }
    const profile = await q(db.from('profiles').select('id, name, email').eq('id', app.user_id).maybeSingle()) as Row | null;
    const person = { id: app.user_id, name: profile?.name ?? '', email: profile?.email ?? '' };
    const PC = await import('./partnerContract.server');
    const countersign = async () => {
      try { await PC.countersign(db, app, person, actor); }
      catch (e) { if ((e as { code?: string }).code === 'CONTRACT_NOT_SIGNED') fail(409, 'CONTRACT_NOT_SIGNED', (e as Error).message); throw e; }
    };
    if (parts[3] === 'countersign') { const blocked = partnerActivationError(app, app.verification); if (blocked) fail(409, 'VERIFICATION_REQUIRED', blocked); await countersign(); return { ok: true }; }
    const b = object(body);
    const decision = String(b['decision'] ?? '');
    if (!['APPROVED', 'REJECTED'].includes(decision)) fail(400, 'INVALID_INPUT', 'Décision invalide.');
    if (b['verified'] !== true && decision === 'APPROVED') fail(400, 'INVALID_INPUT', 'Confirme avoir vérifié l’inscription à l’ordre ou l’agrément.');
    if (decision === 'APPROVED') { const blocked = partnerActivationError(app, app.verification); if (blocked) fail(409, 'VERIFICATION_REQUIRED', blocked); }
    const note = b['note'] ? text(b['note'], 'Note', 500, false) : null;
    // Activation = Legalis Africa's countersignature of the agreement the partner has signed.
    if (decision === 'APPROVED') await countersign();
    const saved = await q(db.from('partner_applications').update({ status: decision, review_note: note, reviewed_by: actor.id, reviewed_at: now(), updated_at: now() }).eq('id', app.id).eq('updated_at', app.updated_at).eq('status', app.status).select('id').maybeSingle());
    if (!saved) fail(409, 'CONCURRENT_UPDATE', 'La candidature a changé. Actualise avant de décider.');
    if (decision === 'APPROVED') { try { await notifyUsers(db, [String(app.user_id)], { title: 'Accès partenaire activé', body: 'Ta convention de partenariat est signée par les deux parties : retrouve-la dans ton espace partenaire.' }); } catch (e) { console.error('partner approved notify', (e as Error).message); } }
    return { ok: true };
  }
  if (parts[1] === 'tax-profiles' && FEATURES.v52_tax_profile) {
    if (method === 'GET' && !parts[2]) {
      // Country filtered in the database: a country administrator sees their oldest 200, not what is left of everyone's oldest 200.
      const base = db.from('tax_profiles').select(scope.global ? '*, businesses(name, country)' : '*, businesses!inner(name, country)').eq('status', 'IN_PROGRESS');
      const rows = await q((scope.global ? base : base.in('businesses.country', scope.countries)).order('submitted_at', { ascending: true }).limit(200)) as Row[];
      return rows.filter(r => scope.global || scope.countries.includes(r.businesses?.country)).map(r => ({ businessId: r.business_id, businessName: r.businesses?.name ?? '', country: r.country, ...toTaxProfile(r) }));
    }
    if (method !== 'POST' || !parts[2]) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const businessId = text(parts[2], 'Entreprise', 40);
    await assertScope(businessId);
    const o = object(body);
    const row = await q(db.from('tax_profiles').select('*').eq('business_id', businessId).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Profil fiscal introuvable.');
    // Quatre yeux : ni le déposant ni un membre de l'entreprise ne peut décider de son propre profil fiscal.
    const { data: selfMember, error: memErr } = await db.from('memberships').select('user_id').eq('business_id', businessId).eq('user_id', actor.id).maybeSingle();
    if (memErr) fail(500, 'CHECK_FAILED', 'Vérification impossible. Réessaie.');
    if (selfMember || row.submitted_by === actor.id) fail(403, 'SELF_REVIEW', 'Tu ne peux pas vérifier le profil fiscal d’une entreprise dont tu es membre. Un autre administrateur doit le faire.');
    const err = taxReviewError(row.status, o);
    if (err) fail(409, 'INVALID_REVIEW', err);
    const decision = o.decision as 'VALIDATED' | 'TO_REVIEW';
    const patch = { status: decision, review_note: String(o.note ?? '').slice(0, 2000) || null, review_source: decision === 'VALIDATED' ? String(o.source).slice(0, 1000) : null, reviewed_by: actor.id, reviewed_at: now(), updated_at: now(), revision: Number(row.revision) + 1 };
    const saved = await q(db.from('tax_profiles').update(patch).eq('business_id', businessId).eq('revision', row.revision).eq('status', 'IN_PROGRESS').select('*').maybeSingle());
    if (!saved) fail(409, 'CONCURRENT_UPDATE', 'Ce profil a changé. Actualise avant de réessayer.');
    await q(db.from('tax_profile_events').insert({ business_id: businessId, status: decision, snapshot: { ...patch, reviewed_by: actor.name }, actor_id: actor.id }));
    await audit(businessId, `TAX_PROFILE_${decision}`, businessId);
    await notifyOwners(businessId, decision === 'VALIDATED' ? 'Profil fiscal vérifié' : 'Profil fiscal à revoir', decision === 'VALIDATED' ? 'Ton identifiant fiscal a été vérifié. Tes échéances ne sont plus seulement indicatives.' : `À corriger : ${patch.review_note ?? ''}`);
    return toTaxProfile(saved as Row);
  }
  if (parts[1] === 'api-requests') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { adminApiRequests } = await import('./apiClients.server');
    const out = await adminApiRequests(db, actor.id, method, parts[2], body as Record<string, unknown>) as Row;
    if (out?.partnerUserId) { try { await notifyUsers(db, [out.partnerUserId], { title: 'Accès API partenaire approuvé', body: `Ton application ${out.client.name} est active. Génère ta clé dans ton espace partenaire › API.` }); } catch (e) { console.error('api request notify', (e as Error).message); } }
    return out;
  }
  if (parts[1] === 'etribcom') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { staffTransmissions } = await import('./etribcom.server');
    const out = await staffTransmissions(db, actor.id, method, parts[2], method === 'GET' ? {} : object(body));
    if (out.audit) await audit(out.audit.businessId, out.audit.action, out.audit.target);
    if (out.notify) await notifyOwners(out.notify.businessId, out.notify.title, out.notify.body);
    return out.result;
  }
  if (parts[1] === 'changes') return (await import('./corporateChange.server')).staffChangeRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'admins') {
    // Admins pays (Olivier, 18 nov. 2026) : nommés et retirés par un super admin seulement ; journal append-only.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux super admins.');
    const m = await import('./adminGrants.server');
    try {
      if (method === 'GET' && !parts[2]) return await m.listAdmins(db);
      if (method === 'POST' && !parts[2]) return await m.grantCountryAdmin(db, actor.id, body);
      if (method === 'POST' && parts[2] === 'revoke' && !parts[3]) return await m.revokeCountryAdmin(db, actor.id, body);
      fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    } catch (e) { if (e instanceof m.GrantError) fail(e.status, 'INVALID', e.message); throw e; }
  }
  if (parts[1] === 'rules' || parts[1] === 'reviewers') {
    // Lot B (F21) : règles versionnées (périmètre pays de l'administrateur) ; désignation du second relecteur réservée aux administrateurs globaux.
    const m = await import('./regulatoryRules.server');
    try {
      if (parts[1] === 'rules') return await m.rulesRoutes(db, { id: actor.id, name: actor.name, countries: scope.global ? 'ALL' : scope.countries, rights: ['rules', 'publish', 'documents'] }, method, parts.slice(2), object(body));
      if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
      if (method === 'GET' && !parts[2]) return { reviewers: await m.listReviewers(db) };
      if (method === 'POST' && !parts[2]) {
        const r = await m.designateReviewer(db, actor, object(body));
        try { await notifyUsers(db, [r.userId], { title: 'Tu es second relecteur SANKOFA ONE', body: 'Ton espace « Relecture » est ouvert dans Profil : règles et documents à relire de tes pays.' }); } catch (e) { console.error('reviewer notify', (e as Error).message); }
        return r;
      }
      if (method === 'POST' && parts[2] && parts[3] === 'revoke' && !parts[4]) return await m.revokeReviewer(db, actor, text(parts[2], 'Désignation', 40));
      fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    } catch (e) { if (e instanceof m.RuleError) fail(e.status, e.code, e.message); throw e; }
  }
  if (parts[1] === 'ai-costs') {
    // Coût IA du mois par utilisateur et par fonctionnalité : administrateurs globaux ; plafonds = alerte seulement (choix d'Olivier).
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const C = await import('./aiCost');
    const settingsRow = await q(db.from('ai_cost_settings').select('input_usd_per_mtok, output_usd_per_mtok, user_cap_usd, feature_caps, updated_at').eq('id', 'main').maybeSingle()) as Row | null;
    if (method === 'GET' && !parts[2]) {
      const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
      const rows = await readPages((from, to) => q(db.from('ai_interactions').select('user_id, feature, input_tokens, output_tokens').gte('created_at', monthStart.toISOString()).order('id').range(from, to)) as Promise<Row[]>, 100000);
      const ri = settingsRow?.input_usd_per_mtok, ro = settingsRow?.output_usd_per_mtok;
      const envI = Number(process.env['DJELI_USD_PER_MTOK_INPUT']), envO = Number(process.env['DJELI_USD_PER_MTOK_OUTPUT']);
      const rates = ri !== null && ri !== undefined && ro !== null && ro !== undefined ? { inputPerMillion: Number(ri), outputPerMillion: Number(ro) }
        : process.env['DJELI_USD_PER_MTOK_INPUT'] && process.env['DJELI_USD_PER_MTOK_OUTPUT'] && Number.isFinite(envI) && Number.isFinite(envO) ? { inputPerMillion: envI, outputPerMillion: envO } : null;
      const featureCaps = (settingsRow?.feature_caps && typeof settingsRow.feature_caps === 'object' ? settingsRow.feature_caps : {}) as Record<string, number>;
      const report = C.aiCostReport(rows as never, { rates, userCapUsd: settingsRow?.user_cap_usd === null || settingsRow?.user_cap_usd === undefined ? null : Number(settingsRow.user_cap_usd), featureCaps });
      const top = report.byUser.slice(0, 50);
      const ids = top.map(l => l.key);
      const people = ids.length ? await q(db.from('profiles').select('id, name, email').in('id', ids)) as Row[] : [];
      const who = new Map(people.map(p => [p.id, p.name || p.email || '—']));
      return { month: monthStart.toISOString().slice(0, 7), truncated: rows.length >= 100000, rates, userCapUsd: settingsRow?.user_cap_usd ?? null, featureCaps, updatedAt: settingsRow?.updated_at ?? null, ...report, byUser: top.map(l => ({ ...l, name: who.get(l.key) ?? '—' })), users: report.byUser.length };
    }
    if (method === 'POST' && parts[2] === 'settings' && !parts[3]) {
      const o = object(body);
      const input = C.parseUsd(o.inputPerMillion, 1000), output = C.parseUsd(o.outputPerMillion, 1000), userCap = C.parseUsd(o.userCapUsd);
      if (input === undefined || output === undefined || userCap === undefined) fail(400, 'INVALID_INPUT', 'Montant invalide.');
      const caps: Record<string, number> = {};
      if (o.featureCaps !== undefined) {
        if (!o.featureCaps || typeof o.featureCaps !== 'object' || Array.isArray(o.featureCaps)) fail(400, 'INVALID_INPUT', 'Plafonds invalides.');
        for (const [k, v] of Object.entries(o.featureCaps as Record<string, unknown>)) {
          if (!/^[a-z0-9_]{1,40}$/.test(k)) fail(400, 'INVALID_INPUT', 'Fonctionnalité invalide.');
          const n = C.parseUsd(v); if (n === undefined) fail(400, 'INVALID_INPUT', 'Plafond invalide.');
          if (n !== null && n > 0) caps[k] = n;
        }
      }
      await q(db.from('ai_cost_settings').upsert({ id: 'main', input_usd_per_mtok: input, output_usd_per_mtok: output, user_cap_usd: userCap, feature_caps: o.featureCaps !== undefined ? caps : (settingsRow?.feature_caps ?? {}), updated_by: actor.id, updated_at: now() }, { onConflict: 'id' }));
      return { ok: true };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'vat-rates') {
    // TVA des honoraires par pays : lue et réglée seulement par un administrateur global ; appliquée par la base au paiement.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    if (method === 'GET' && !parts[2]) {
      const rows = await q(db.from('vat_rates').select('country, rate_bp, updated_at')) as Row[];
      return { rates: rows.map(r => ({ country: r.country, rateBp: r.rate_bp, updatedAt: r.updated_at })) };
    }
    if (method === 'POST' && parts[2] && !parts[3]) {
      const country = parts[2].toUpperCase();
      const { COUNTRIES } = await import('./countries');
      if (!COUNTRIES.some(c => c.code === country)) fail(404, 'NOT_FOUND', 'Pays inconnu.');
      const o = object(body);
      const { MAX_VAT_BP } = await import('./vat');
      if (typeof o.rateBp !== 'number' || !Number.isInteger(o.rateBp) || o.rateBp < 0 || o.rateBp > MAX_VAT_BP) fail(400, 'INVALID_INPUT', 'Taux de TVA invalide (0 à 50 %).');
      await q(db.from('vat_rates').upsert({ country, rate_bp: o.rateBp, updated_by: actor.id, updated_at: now() }, { onConflict: 'country' }));
      return { country, rateBp: o.rateBp };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'switches') {
    // Lot A : interrupteurs serveur des nouveautés, réservés aux administrateurs globaux ; chaque changement est journalisé.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { SWITCHES, isSwitchKey, switchState } = await import('./switches');
    if (method === 'GET' && !parts[2]) {
      const rows = await q(db.from('feature_switches').select('key, enabled, note, updated_at')) as Row[];
      const events = await q(db.from('feature_switch_events').select('key, enabled, note, created_at').order('created_at', { ascending: false }).limit(20)) as Row[];
      return { switches: Object.entries(SWITCHES).map(([key, d]) => { const row = rows.find(r => r.key === key); return { key, label: d.label, off: d.off, default: d.default, enabled: switchState(rows as never, key as never), note: row?.note ?? '', updatedAt: row?.updated_at ?? null }; }),
        events: events.map(e => ({ key: e.key, enabled: e.enabled, note: e.note, createdAt: e.created_at })) };
    }
    if (method === 'POST' && parts[2] && !parts[3]) {
      if (!isSwitchKey(parts[2])) fail(404, 'NOT_FOUND', 'Interrupteur inconnu.');
      const o = object(body);
      if (typeof o.enabled !== 'boolean') fail(400, 'INVALID_INPUT', 'Indique si la fonction est ouverte ou coupée.');
      const note = text(o.note, 'Raison', 300);
      if (parts[2] === 'staff_second_code_required' && o.enabled) {
        // Celui qui rend le second code obligatoire doit en avoir un : sinon il fermerait le back-office à tout le monde, lui compris.
        const mine = await q(db.from('auth_factors').select('id').eq('user_id', actor.id).eq('status', 'active').limit(1)) as Row[];
        if (!mine.length) fail(409, 'SECOND_CODE_REQUIRED', 'Active d’abord ton propre second code dans « Aide / paramètres » : sans lui, tu ne pourrais plus rouvrir le back-office.');
      }
      const stamp = now();
      await q(db.from('feature_switch_events').insert({ key: parts[2], enabled: o.enabled, note, actor_id: actor.id, created_at: stamp }));
      await q(db.from('feature_switches').upsert({ key: parts[2], enabled: o.enabled, note, updated_by: actor.id, updated_at: stamp }, { onConflict: 'key' }));
      const { forgetSwitches } = await import('./switches.server');
      forgetSwitches();
      return { key: parts[2], enabled: o.enabled };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'api-clients') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { adminApiClients } = await import('./apiClients.server');
    return adminApiClients(db, actor.id, method, parts[2], body as Record<string, unknown>);
  }
  if (parts[1] === 'integrations' && parts[2] && method === 'POST') {
    const { OUTBOUND } = await import('./outbound');
    const { INTEGRATIONS } = await import('./integrations');
    const adapter = OUTBOUND[parts[2]];
    const meta = INTEGRATIONS.find(i => i.id === parts[2]);
    if (!adapter || !meta) fail(404, 'NOT_FOUND', 'Service sans adaptateur préparé.');
    const { outboundCall, outboundConfigured, outboundPing } = await import('./outbound.server');
    if (!outboundConfigured(adapter!.id)) fail(503, 'INTEGRATION_INACTIVE', 'Service non activé : adresse et clé d’accès à renseigner.');
    if (parts[3] === 'test') {
      if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
      try { return await outboundPing(adapter!.id); } catch (e) { fail(502, 'INTEGRATION_ERROR', (e as Error).message); }
    }
    if (parts[3] !== 'call') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    const operation = adapter!.ops.find(x => x.id === o.op);
    if (!operation) fail(400, 'INVALID_OPERATION', 'Opération inconnue pour ce service.');
    const biz = await q(db.from('businesses').select('*').eq('id', businessId).single()) as Row;
    if (meta!.countries !== 'ALL' && !meta!.countries.includes(biz.country)) fail(409, 'COUNTRY_UNSUPPORTED', 'Ce service ne couvre pas le pays de cette entreprise.');
    if (operation!.consent && o.consentConfirmed !== true) fail(409, 'CONSENT_REQUIRED', 'Confirme l’accord écrit du client avant toute transmission.');
    const reference = typeof o.reference === 'string' ? o.reference.trim().slice(0, 160) : undefined;
    const payload = operation!.method === 'POST' ? { businessId, name: biz.name, legalForm: biz.legal_form, city: biz.city, activity: biz.activity ?? '', country: biz.country, reference: reference ?? null } : undefined;
    try {
      const r = await outboundCall(adapter!.id, operation!.id, { reference, payload, idempotencyKey: `${businessId}:${adapter!.id}:${operation!.id}:${reference ?? ''}` });
      await audit(businessId, `INTEGRATION_${operation!.method === 'POST' ? 'SENT' : 'CHECKED'}`, `${adapter!.id}:${operation!.id}`);
      return r;
    } catch (e) { await audit(businessId, 'INTEGRATION_FAILED', `${adapter!.id}:${operation!.id}`); fail(502, 'INTEGRATION_ERROR', (e as Error).message); }
  }
  if (parts[1] === 'integrations' && method === 'GET') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { INTEGRATIONS, integrationState } = await import('./integrations');
    const present = (name: string) => typeof process !== 'undefined' && Boolean(process.env[name]);
    return INTEGRATIONS.map(i => ({ id: i.id, state: integrationState(i, present) }));
  }
  if (parts[1] === 'overview' && method === 'GET') {
    const [businesses, users, inReview, generated] = await Promise.all([
      count('businesses'), count('profiles'),
      count('records', x => x.eq('status', 'IN_REVIEW')),
      count('documents', x => x.eq('category', 'Formalisation')),
    ]);
    return { businesses, users, inReview, generated };
  }
  const loadFunnel = async () => {
    const ev = () => { const b = db.from('funnel_events').select('correlation_id, event, channel, country, intent, is_test'); return scope.global ? b : b.in('country', scope.countries); };
    const [events, businesses, formalizations, memberships, followups] = await Promise.all([
      readAll(ev),
      readAll(() => inIds(db.from('businesses').select('id, country, initial_intent, onboarding_channel, is_test, created_at'), 'id', scopedIds)),
      readAll(() => inIds(db.from('records').select('business_id, status').eq('kind', 'formalizations'), 'business_id', scopedIds)),
      readAll(() => inIds(db.from('memberships').select('user_id, business_id').eq('role', 'OWNER'), 'business_id', scopedIds), ['user_id', 'business_id']),
      readAll(() => inIds(db.from('client_followups').select('business_id, milestone, active'), 'business_id', scopedIds)),
    ]) as [any[], any[], any[], any[], any[]];
    const owners = [...new Set(memberships.map(m => m.user_id as string))];
    const payQuery = () => db.from('payments').select('business_id, user_id, product, status');
    const payments = scopedIds === null ? await readAll(payQuery) : owners.length ? await readAll(() => payQuery().in('user_id', owners)) : [];
    const report = funnelReport({ events, businesses, formalizations, payments, memberships, followups });
    const prechecks = await readAll(() => inIds(db.from('precheck_runs').select('record_id, state, created_at'), 'business_id', scopedIds));
    const { v53Kpis, activationKpis, realActions } = await import('./v53/kpis');
    // Real actions only (cahier du 17 décembre, KPI-02/03): carnet, activity book and finished operations of the journal.
    const [carnet, book, journalled] = await Promise.all([
      readAll(() => inIds(db.from('carnet_ops').select('id, business_id, kind, recorded_at, cancels_id'), 'business_id', scopedIds)),
      readAll(() => inIds(db.from('activity_book_entries').select('business_id, recorded_at, corrects_id'), 'business_id', scopedIds)),
      readAll(() => inIds(db.from('audit').select('business_id, action, created_at').or('action.like.*_APPROVED,action.in.(FORMALIZATION_IN_REVIEW,DOCUMENT_SIGNED,FNE_INVOICE_SIGNED)'), 'business_id', scopedIds), ['seq']),
    ]) as [any[], any[], any[]];
    const activation = activationKpis(businesses, realActions({ carnet, book, audit: journalled }));
    // Capped reads: the report says when figures are incomplete instead of silently undercounting.
    const truncated = [events, payments, prechecks, carnet, book, journalled].some(rows => rows.length >= 50000);
    const { recoveryReport } = await import('./recovery');
    return { ...report, v53: [...v53Kpis({ events, prechecks, followups }), ...activation], recovery: recoveryReport(events), truncated };
  };
  const loadMatrix = async () => {
    const { whatsappConfigured } = await import('./whatsapp.server');
    const replied = whatsappConfigured() ? await q(db.from('whatsapp_events').select('id').eq('kind', 'message').eq('outcome', 'replied').gte('received_at', new Date(Date.now() - 30 * 864e5).toISOString()).limit(1)) as Row[] : [];
    const partners = await q(db.from('partner_applications').select('country').eq('status', 'APPROVED')) as Row[];
    const partnersByCountry = partners.reduce<Record<string, number>>((a, p) => { a[p.country] = (a[p.country] ?? 0) + 1; return a; }, {});
    const rows = capabilityMatrix({ whatsappVerified: replied.length > 0, partnersByCountry });
    return { version: MATRIX_VERSION, rows: scope.global ? rows : rows.filter(r => scope.countries.includes(r.code)) };
  };
  const loadOps = async () => {
    // F09 OPERATIONS : « À faire » de l'équipe, dans le périmètre pays de l'administrateur ; lecture seule des données maîtresses.
    const { opsSources, opsAssignments, opsTeam } = await import('./opsQueue.server');
    const { opsItems, coversItem } = await import('./opsQueue');
    const nowMs = Date.now();
    const [{ sources, truncated }, team] = await Promise.all([opsSources(db, scope, nowMs), opsTeam(db)]);
    const canHold = (u: string, c: string | null) => team.some(t => t.userId === u && coversItem(t.scope, c));
    return { items: opsItems(sources, await opsAssignments(db, sources.map(x => x.key)), nowMs, canHold), truncated, team };
  };
  if (parts[1] === 'funnel' && method === 'GET') {
    if (!FEATURES.informal_kpis_v51) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    return loadFunnel();
  }
  if (parts[1] === 'matrix' && method === 'GET') return loadMatrix();
  if (parts[1] === 'export' && (parts[2] === 'funnel' || parts[2] === 'matrix' || parts[2] === 'ops') && method === 'POST') {
    // Controlled export: admins only, own country scope, every export journaled (append-only).
    let csv: string, rowCount: number;
    if (parts[2] === 'funnel') {
      const r = await loadFunnel();
      const rows: unknown[][] = [
        ...r.stages.map(x => ['étape', x.label, x.count, '', '', '', '']),
        ...r.rates.map(x => ['taux', x.label, x.value === null ? '' : `${x.value} %`, '', '', '', '']),
        ...r.byCountry.map(x => ['pays', countryName(x.key), x.diagnostics, x.businesses, x.dossiers, x.paid, x.registered]),
        ...r.byChannel.map(x => ['canal', x.key, x.diagnostics, x.businesses, '', '', '']),
        ...r.byIntent.map(x => ['intention', x.key, x.selected, x.businesses, '', '', '']),
      ];
      csv = toCsv(['type', 'libellé', 'valeur / diagnostics', 'activités', 'dossiers', 'payés', 'immatriculés'], rows);
      rowCount = rows.length;
    } else if (parts[2] === 'ops') {
      const { items, team } = await loadOps();
      const { OPS_KIND_LABEL } = await import('./opsQueue');
      const name = (id: string | null) => id ? team.find(t => t.userId === id)?.name ?? 'Administrateur' : '';
      csv = toCsv(['type', 'pays', 'élément', 'raison', 'depuis', 'échéance', 'en retard', 'responsable', 'suppléant'], items.map(i => [OPS_KIND_LABEL[i.kind], i.country ? countryName(i.country) : '', i.title, i.reason, i.since, i.dueAt, i.late ? 'oui' : 'non', name(i.assignee), name(i.backup)]));
      rowCount = items.length;
    } else {
      const m = await loadMatrix();
      csv = toCsv(['pays', 'code', 'base légale', 'niveau', ...SERVICES.map(s => s[1]), ...CHANNELS.map(c => c[1])], m.rows.map(r => [r.name, r.code, r.legalBase, r.tier, ...SERVICES.map(([k]) => SERVICE_STATE_LABEL[r.services[k]]), ...CHANNELS.map(([k]) => CHANNEL_STATE_LABEL[r.channels[k]])]));
      rowCount = m.rows.length;
    }
    await q(db.from('admin_export_log').insert({ user_id: actor.id, kind: parts[2], scope: scope.global ? 'ALL' : scope.countries.join(','), row_count: rowCount }));
    return { filename: `sankofa-${parts[2]}-${now().slice(0, 10)}.csv`, csv };
  }
  if (parts[1] === 'dashboard' && method === 'GET') {
    const [profiles, businesses, records, payments, financingShares] = await Promise.all([
      // Paged reads: totals must not stop at the 1000 rows of one request, nor disagree with the exact counters shown beside them.
      readAll(() => inIds(db.from('profiles').select('created_at'), 'id', scopedUsers)),
      readAll(() => inIds(db.from('businesses').select('country, created_at'), 'id', scopedIds)),
      readAll(() => inIds(db.from('records').select('id, title, kind, status, business_id, created_at, updated_at').eq('kind', 'formalizations'), 'business_id', scopedIds)),
      readAll(() => inIds(db.from('payments').select('amount, currency, product, status, created_at, paid_at, business_id'), 'business_id', scopedIds)),
      q(inIds(db.from('business_passports').select('business_id, recipient_kind, expires_at, revoked_at, view_count').eq('purpose', 'FINANCING'), 'business_id', scopedIds)),
    ]) as [Row[], Row[], Row[], Row[], Row[]];
    const since = (days: number) => Date.now() - days * 864e5;
    const paid = payments.filter(p => p.status === 'PAID');
    // FCFA totals never add amounts paid in another currency.
    const isFcfa = (p: Row) => String(p.currency || 'XOF').toUpperCase() === 'XOF';
    const paidFcfa = paid.filter(isFcfa);
    const tally = (rows: Row[], key: (r: Row) => string) => Object.entries(rows.reduce<Record<string, number>>((a, r) => { const k = key(r); a[k] = (a[k] ?? 0) + 1; return a; }, {})).map(([k, n]) => ({ key: k, count: n })).sort((a, b) => b.count - a.count);
    const months: { month: string; clients: number; revenue: number }[] = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); const m = d.toISOString().slice(0, 7); months.push({ month: m, clients: profiles.filter(p => String(p.created_at).startsWith(m)).length, revenue: paidFcfa.filter(p => String(p.paid_at ?? p.created_at).startsWith(m)).reduce((t, p) => t + Number(p.amount), 0) }); }
    const bizCountry = new Map((await readAll(() => db.from('businesses').select('id, country')) as Row[]).map(b => [b.id, b.country]));
    return {
      clients: { total: profiles.length, last30: profiles.filter(p => Date.parse(p.created_at) >= since(30)).length },
      businesses: businesses.length,
      revenue: { total: paidFcfa.reduce((t, p) => t + Number(p.amount), 0), last30: paidFcfa.filter(p => Date.parse(p.paid_at ?? p.created_at) >= since(30)).reduce((t, p) => t + Number(p.amount), 0), pending: payments.filter(p => p.status === 'PENDING').length },
      months,
      businessesByCountry: tally(businesses, b => b.country),
      dossiersByCountry: tally(records, r => bizCountry.get(r.business_id) ?? '??'),
      dossiersByStatus: tally(records, r => r.status),
      steering: steeringStats(records, payments.filter(isFcfa), bizCountry as Map<string, string>),
      // F10-06 : seulement des partages et des ouvertures ; aucune décision de crédit n'est connue ni déduite.
      financing: (() => { const rows = financingShares.map(r => ({ recipientKind: r.recipient_kind, expiresAt: r.expires_at, revokedAt: r.revoked_at, viewCount: Number(r.view_count) || 0, country: bizCountry.get(r.business_id) ?? '??' })); return { ...financingRequestStats(rows), byCountry: financingByCountry(rows) }; })(),
      offers: Object.entries(paid.reduce<Record<string, { count: number; amount: number }>>((a, p) => { const x = a[p.product] ??= { count: 0, amount: 0 }; x.count++; if (isFcfa(p)) x.amount += Number(p.amount); return a; }, {})).map(([product, v]) => ({ product, ...v })).sort((a, b) => b.count - a.count),
    };
  }
  if (parts[1] === 'subscriptions' && !parts[2] && method === 'GET') {
    // Lot E : « Abonnements et fidélisation » — périmètre pays de l'administrateur, entreprises de test exclues, chiffres globaux.
    const { SUBSCRIPTION_PRODUCTS } = await import('./payments');
    const { subscriptionStats } = await import('./subscriptionStats');
    const { subscriptionOptions } = await import('./subscription.server');
    const [pays, events, tests] = await Promise.all([
      readAll(() => inIds(db.from('payments').select('business_id, product, status, amount, vat_amount, currency, created_at, paid_at').in('product', [...SUBSCRIPTION_PRODUCTS]).eq('status', 'PAID').not('business_id', 'is', null), 'business_id', scopedIds), ['id'], 20000),
      readAll(() => inIds(db.from('subscription_events').select('business_id, kind, days, created_at'), 'business_id', scopedIds), ['id'], 20000),
      readAll(() => inIds(db.from('businesses').select('id').eq('is_test', true), 'id', scopedIds)),
    ]) as [Row[], Row[], Row[]];
    const test = new Set(tests.map(t => String(t.id)));
    const by = new Map<string, { id: string; rows: Row[]; events: Row[] }>();
    for (const p of pays) { const id = String(p.business_id); if (test.has(id)) continue; const b = by.get(id) ?? { id, rows: [], events: [] }; b.rows.push(p); by.set(id, b); }
    for (const e of events) by.get(String(e.business_id))?.events.push(e);
    return { ...subscriptionStats([...by.values()] as never, Date.now(), await subscriptionOptions(db as never)), scope: scope.global ? 'ALL' : scope.countries.join(','), computedAt: now() };
  }
  if (parts[1] === 'documents' && method === 'GET') {
    // Documents 360 : tous les fichiers du périmètre, paginés, avec leurs dossiers liés.
    const m = await import('./dossierDocuments.server');
    const { parseDocs360Query } = await import('./dossierDocuments');
    try { return await m.listAllDocuments(db, scope, parseDocs360Query(body)); }
    catch (e) { if (e instanceof m.ScopeError) fail(403, 'FORBIDDEN', e.message); throw e; }
  }
  if (parts[1] === 'formalization-documents') return (await import('./engineAdminDocs.server')).formalizationDocumentRoutes(ctx, scope, method, parts, body);
  if (parts[1] === 'native-voices') {
    // Djeli IA → Voix natives : corpus consenti, validation par une autre personne, moteurs sous droits vérifiés.
    const m = await import('./nativeVoice.server');
    try { return await m.nativeVoiceAdmin(db, scope, actor, method, parts.slice(2), body); }
    catch (e) { if (e instanceof m.NativeVoiceError) fail(e.status, e.code, e.message); throw e; }
  }
  if (parts[1] === 'ai-monitor' && method === 'GET') {
    // CDC 02 · IA-1 : indicateurs de l'assistant sur 30 jours (trace minimisée, aucun texte de conversation). Plateforme entière.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { aiStats } = await import('./aiMonitor');
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const rows = await q(db.from('ai_interactions').select('created_at, intent, outcome, refusal, source_ids, uncertainty, redactions, duration_ms, input_tokens, output_tokens, prompt_version, model').gte('created_at', since).order('created_at', { ascending: false }).order('id').limit(1000)) as Row[];
    const { budgetLevel, estimateSpendUsd, DJELI_MONTHLY_CAP_USD } = await import('./djeliBudget');
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const month = await q(db.from('ai_interactions').select('input_tokens, output_tokens').gte('created_at', monthStart.toISOString()).limit(50000)) as Row[];
    const mt = month.reduce((a, r) => ({ input: a.input + (Number(r.input_tokens) || 0), output: a.output + (Number(r.output_tokens) || 0) }), { input: 0, output: 0 });
    const ri = Number(process.env['DJELI_USD_PER_MTOK_INPUT']), ro = Number(process.env['DJELI_USD_PER_MTOK_OUTPUT']);
    const rates = process.env['DJELI_USD_PER_MTOK_INPUT'] && process.env['DJELI_USD_PER_MTOK_OUTPUT'] && Number.isFinite(ri) && Number.isFinite(ro) ? { inputPerMillion: ri, outputPerMillion: ro } : null;
    const spentUsd = estimateSpendUsd(mt, rates);
    return { days: 30, truncated: rows.length >= 1000, ...aiStats(rows), budget: { capUsd: DJELI_MONTHLY_CAP_USD, spentUsd, level: budgetLevel(spentUsd) } };
  }
  if (parts[1] === 'legal-watch') {
    // Watch supervision: country admins see their countries (and OHADA), only global admins run or resume it.
    if (method === 'GET' && !parts[2]) {
      let query = db.from('legal_watch_items').select('id, country, url, host, found_title, status, title, summary, category, legal_forms, published_on, confidence, decision_reason, error_code, recipients, sent_at, created_at').order('created_at', { ascending: false }).limit(150);
      if (!scope.global) query = query.in('country', [...scope.countries, 'OHADA']);
      const [items, state, countries] = await Promise.all([q(query), q(db.from('legal_watch_state').select('paused_reason, paused_at, last_run_at, last_result').eq('id', 'main').maybeSingle()), q(db.from('legal_watch_countries').select('country, last_collected_at, last_found, last_error'))]);
      return { items, state, countries: (countries as Row[]).filter(c => scope.global || scope.countries.includes(c.country) || c.country === 'OHADA'), global: scope.global };
    }
    if (method === 'POST' && parts[2] === 'run') {
      if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
      const { runLegalWatch } = await import('./legalWatch.server');
      return runLegalWatch(db, { resume: object(body).resume === true });
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'automation') {
    // Automatic jobs, security reports, proof re-checks and doubtful proofs: platform-wide, global admins only.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    if (method === 'GET' && !parts[2]) {
      const P = await import('./proofScan');
      const [states, reports, spot, auto, doubtful] = await Promise.all([
        q(db.from('automation_state').select('id, paused_reason, paused_at, last_run_at, last_result')),
        q(db.from('security_reports').select('id, level, findings, rules_version, created_at').order('created_at', { ascending: false }).limit(10)),
        q(db.from('records').select('id, business_id, title, data, updated_at, businesses(name, country)').eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').eq('data->>proofSpotCheck', 'PENDING').order('updated_at', { ascending: false }).limit(50)),
        db.from('records').select('id', { count: 'exact', head: true }).eq('kind', 'formalizations').eq('data->>officialAuto', 'true'),
        q(db.from('records').select('id, business_id, title, status, proofScan:data->proofScan, updated_at, businesses(name, country, is_test)').eq('kind', 'formalizations').neq('status', 'OFFICIAL_PROOF_RECORDED').eq('data->proofScan->>ok', 'false').order('updated_at', { ascending: false }).limit(50)),
      ]);
      return {
        states, reports,
        spotChecks: (spot as Row[]).map(r => ({ id: r.id, businessId: r.business_id, businessName: r.businesses?.name ?? '', country: r.businesses?.country ?? '', title: r.title, reference: r.data?.officialReference ?? '', date: r.data?.officialDate ?? '', documentId: r.data?.officialDocumentId ?? '', note: r.data?.officialVerificationNote ?? '', recordedAt: r.data?.officialRecordedAt ?? r.updated_at })),
        autoRecorded: auto.count ?? 0,
        // Doubtful proofs: read automatically but at least one check failed, so they stay with the team.
        doubtful: (doubtful as Row[]).map(r => ({ id: r.id, businessId: r.business_id, businessName: r.businesses?.name ?? '', country: r.businesses?.country ?? '', isTest: r.businesses?.is_test === true, title: r.title, status: r.status, reference: r.proofScan?.ocr?.reference ?? '', scannedAt: r.proofScan?.scannedAt ?? r.updated_at, reasons: P.doubtReasons(Array.isArray(r.proofScan?.checks) ? r.proofScan.checks : []) })),
      };
    }
    if (method === 'POST' && parts[2] === 'run') {
      const job = text(object(body).job, 'Tâche', 30);
      const resume = object(body).resume === true;
      if (job === 'proof_scan') { const { runProofScans } = await import('./proofScan.server'); return runProofScans(db, { resume }); }
      if (job === 'reminders') { const { runReminders } = await import('./reminders.server'); return runReminders(db); }
      if (job === 'security_check') { const { runSecurityCheck } = await import('./securityCheck.server'); return runSecurityCheck(db); }
      fail(400, 'INVALID_INPUT', 'Tâche inconnue.');
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'payments' && parts[2] === 'refund' && method === 'POST') {
    // Remboursement fait hors plateforme, enregistré par un administrateur global. Si c'est le premier paiement d'un filleul,
    // le mois offert au parrain est retiré s'il n'a pas commencé (Olivier, 27 nov. 2026) ; la trace reste.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const o = object(body);
    const reference = text(o.paymentId ?? o.transactionId, 'Référence du paiement', 80).trim();
    const note = text(o.note, 'Raison', 300);
    const byId = /^[0-9a-f-]{36}$/i.test(reference);
    const pay = ((await q(db.from('payments').select('id, user_id, business_id, status, provider, paid_at, created_at').eq(byId ? 'id' : 'transaction_id', reference).limit(1))) as Row[])[0];
    const paymentId = pay ? String(pay.id) : '';
    if (!pay) fail(404, 'NOT_FOUND', 'Paiement introuvable.');
    // REFUND_DUE (money received after a cancellation) is also recorded here once it is given back.
    if (!['PAID', 'REFUND_DUE'].includes(String(pay.status)) || pay.provider === 'REFERRAL') fail(409, 'CONFLICT', 'Seul un paiement payé ou à rembourser (hors mois offert) peut être marqué remboursé.');
    // Two refunds of the same payment at once: only the one that changed the row goes on (audit, referral reward).
    const changed = await q(db.from('payments').update({ status: 'REFUNDED', updated_at: new Date().toISOString() }).eq('id', paymentId).eq('status', pay.status).select('id')) as Row[];
    if (!changed.length) fail(409, 'CONFLICT', 'Ce paiement vient déjà d’être marqué remboursé.');
    await audit(pay.business_id, 'PAYMENT_REFUNDED', paymentId);
    let reward: 'NONE' | 'REVOKED' | 'KEPT_STARTED' = 'NONE';
    // A REFUND_DUE payment never granted a referral reward: nothing to take back.
    const ref = pay.status === 'PAID' ? ((await q(db.from('referrals').select('id, referrer_id, status, reward_kind').eq('referred_id', pay.user_id).limit(1))) as Row[])[0] : undefined;
    const earlier = ref ? ((await q(db.from('payments').select('id').eq('user_id', pay.user_id).in('status', ['PAID', 'REFUNDED']).neq('provider', 'REFERRAL').lt('paid_at', pay.paid_at ?? pay.created_at).limit(1))) as Row[]) : [];
    if (ref && ref.status === 'REWARDED' && ref.reward_kind === 'FREE_MONTH' && earlier.length === 0) {
      const rp = ((await q(db.from('payments').select('id, business_id').eq('provider', 'REFERRAL').eq('transaction_id', 'REF' + String(ref.id).replace(/-/g, '')).limit(1))) as Row[])[0];
      if (rp) {
        const rows = (await q(db.from('payments').select('id, product, status, created_at, paid_at, amount').eq('business_id', rp.business_id).eq('status', 'PAID'))) as Row[];
        const { referralRewardStarted } = await import('./payments');
        if (referralRewardStarted(rows, rp.id)) reward = 'KEPT_STARTED';
        else {
          await q(db.from('payments').update({ status: 'CANCELLED', updated_at: new Date().toISOString() }).eq('id', rp.id).eq('status', 'PAID'));
          await q(db.from('referrals').update({ status: 'REVOKED', revoked_at: new Date().toISOString() }).eq('id', ref.id).eq('status', 'REWARDED'));
          await audit(rp.business_id, 'REFERRAL_REWARD_REVOKED', rp.id);
          try { await notifyUsers(db, [ref.referrer_id], { title: 'Mois offert retiré', body: 'Le paiement de la personne parrainée a été remboursé : le mois offert, pas encore commencé, est retiré.' }); } catch (e) { console.error('referral notify', (e as Error).message); }
          reward = 'REVOKED';
        }
      }
    }
    return { ok: true, reward, note };
  }
  if (parts[1] === 'payments' && parts[2] === 'reconcile' && method === 'POST') {
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { reconcilePendingPayments } = await import('./joonapay.server');
    const { reconcileCinetpayPending } = await import('./cinetpay.server');
    const r = await reconcilePendingPayments(db);
    const c = await reconcileCinetpayPending(db as never);
    const { reconcileWavePending } = await import('./wave.server');
    const w = await reconcileWavePending(db as never);
    if (r === null && c === null && w === null) fail(503, 'INTEGRATION_INACTIVE', 'Clés JoonaPay, CinetPay et Wave non configurées : aucun rapprochement possible.');
    // Totals add every provider so the back-office line counts Wave and CinetPay payments too.
    const parts = [r, c, w].filter(Boolean) as { checked: number; paid: number; failed: number; stillPending: number; withoutReference?: number; errors: number }[];
    const sum = (k: 'checked' | 'paid' | 'failed' | 'stillPending' | 'errors') => parts.reduce((n, x) => n + x[k], 0);
    return { checked: sum('checked'), paid: sum('paid'), failed: sum('failed'), stillPending: sum('stillPending'), withoutReference: parts.reduce((n, x) => n + (x.withoutReference ?? 0), 0), errors: sum('errors'), ...(c ? { cinetpay: c } : {}), ...(w ? { wave: w } : {}) };
  }
  if (parts[1] === 'ops' && !parts[2] && method === 'GET') {
    const { opsView, parseOpsFilter, coversItem } = await import('./opsQueue');
    const f = parseOpsFilter(body);
    if (f.country && !scope.global && !scope.countries.includes(f.country)) fail(403, 'FORBIDDEN', 'Ce pays ne fait pas partie de ton périmètre.');
    const { items, truncated, team } = await loadOps();
    const v = opsView(items, actor.id, f);
    const name = (id: string | null) => id ? team.find(t => t.userId === id)?.name ?? 'Administrateur' : null;
    // Seules les personnes qui couvrent au moins un pays du périmètre sont proposées ou affichées.
    const visible = team.filter(t => t.scope.global || t.scope.countries.some(c => scope.global || scope.countries.includes(c)));
    return { ...v, truncated, me: actor.id, items: v.items.map(i => ({ ...i, assigneeName: name(i.assignee), backupName: name(i.backup), eligible: visible.filter(t => coversItem(t.scope, i.country)).map(t => t.userId) })), people: v.people.map(p => ({ ...p, name: name(p.userId) })), team: visible.map(t => ({ userId: t.userId, name: t.name })) };
  }
  if (parts[1] === 'ops' && parts[2] === 'history' && method === 'GET') {
    const key = text(object(body).key, 'Élément', 120);
    const { items, team } = await loadOps();
    if (!items.some(i => i.key === key)) fail(404, 'NOT_FOUND', 'Élément introuvable dans ton périmètre.');
    const { opsAssignments } = await import('./opsQueue.server');
    const name = (id: string | null) => id ? team.find(t => t.userId === id)?.name ?? 'Administrateur' : null;
    return (await opsAssignments(db, [key])).reverse().map(a => ({ ...a, assigneeName: name(a.assignee), backupName: name(a.backup), byName: name(a.createdBy) }));
  }
  if (parts[1] === 'ops' && parts[2] === 'assign' && method === 'POST') {
    const o = object(body);
    const key = text(o.key, 'Élément', 120);
    const input = { assignee: text(o.assignee, 'Responsable', 40), backup: o.backup ? text(o.backup, 'Suppléant', 40) : null, dueAt: text(o.dueAt, 'Échéance', 40), note: text(o.note, 'Raison', 300) };
    const { items, team } = await loadOps();
    const item = items.find(i => i.key === key);
    if (!item) fail(404, 'NOT_FOUND', 'Élément introuvable dans ton périmètre.');
    const { assignmentError, coversItem } = await import('./opsQueue');
    const err = assignmentError(input, new Set(team.filter(t => coversItem(t.scope, item!.country)).map(t => t.userId)));
    if (err) fail(400, 'INVALID_INPUT', err);
    await q(db.from('ops_assignments').insert({ item_key: key, item_kind: item!.kind, country: item!.country, assignee: input.assignee, backup: input.backup, due_at: new Date(input.dueAt).toISOString(), note: input.note.trim(), created_by: actor.id }));
    const due = new Date(input.dueAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' });
    try {
      const notify = [input.assignee, input.backup].filter((u): u is string => !!u && u !== actor.id);
      if (notify.length) await notifyUsers(db, notify, { title: 'Une tâche t’est confiée', body: `${item!.title} — ${item!.reason}. À traiter avant le ${due} (UTC).` });
    } catch (e) { console.error('ops notify', (e as Error).message); }
    return { ok: true };
  }
  if (parts[1] === 'ops' && parts[2] === 'ack' && method === 'POST') {
    // C11.03 : « J'ai vu » — le responsable accuse réception ; la ligne s'ajoute à l'historique, rien n'est modifié.
    const key = text(object(body).key, 'Élément', 120);
    const { items } = await loadOps();
    const item = items.find(i => i.key === key);
    if (!item) fail(404, 'NOT_FOUND', 'Élément introuvable dans ton périmètre.');
    if (item!.assignee !== actor.id) fail(403, 'FORBIDDEN', 'Seul le responsable de la tâche peut répondre « J’ai vu ».');
    if (item!.acked) return { ok: true };
    const { OPS_ACK_NOTE } = await import('./opsQueue');
    await q(db.from('ops_assignments').insert({ item_key: key, item_kind: item!.kind, country: item!.country, assignee: actor.id, backup: item!.backup, due_at: item!.dueAt, note: OPS_ACK_NOTE, created_by: actor.id }));
    return { ok: true };
  }
  if (parts[1] === 'review' && parts[2] === 'queue' && method === 'GET') {
    // V6.0 P2 : file paginée côté serveur ; compteurs calculés sur tout le périmètre pays, une seule page chargée.
    const { reviewQueue, QueueScopeError } = await import('./reviewQueue.server');
    const { parseQueueQuery } = await import('./operatorQueue');
    try {
      const r = await reviewQueue(db, scope, parseQueueQuery(body));
      return { page: r.page, pageSize: r.pageSize, total: r.total, active: r.active, drafts: r.drafts, buckets: r.buckets, counters: r.counters, scanned: r.scanned, truncated: r.truncated, items: r.rows.map(x => ({ ...toRecord(x), businessName: x.businesses?.name ?? '', business: toBusiness(x.businesses, 'OWNER') })) };
    } catch (e) { if (e instanceof QueueScopeError) fail(403, 'FORBIDDEN', e.message); throw e; }
  }
  if (parts[1] === 'review' && method === 'GET') {
    const rows = await q(db.from('records').select('*, businesses(*)').in('status', ['IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED']).order('updated_at', { ascending: false }).limit(100)) as Row[];
    return rows.filter(r => scope.global || scope.countries.includes(r.businesses?.country)).filter(r => r.status === 'IN_REVIEW' || r.kind === 'formalizations' || r.data?.spotCheck === true).map(r => ({ ...toRecord(r), businessName: r.businesses?.name ?? '', business: toBusiness(r.businesses, 'OWNER') }));
  }
  if (parts[1] === 'desk-tariffs' || parts[1] === 'desk-settlements' || parts[1] === 'desk-sharing') {
    // Guichets des agences : seuls les administrateurs globaux valident les grilles de frais et les règlements.
    if (!scope.global) fail(403, 'FORBIDDEN', 'Réservé aux administrateurs globaux.');
    const { adminDeskApi } = await import('./desk/adminDesk.server');
    return adminDeskApi({ db, actor, q, fail, audit, notifyOwners, funnelEvent, sha }, method, parts, object(body));
  }
  if (parts[1] === 'state-desk') {
    // Guichet numérique : l'équipe transmet et renvoie les compléments ; elle ne valide ni ne délivre jamais.
    const { staffStateDesk } = await import('./stateDesk.server');
    return staffStateDesk({ db, actor, q, fail, audit, notifyOwners, funnelEvent, sha }, method, parts, method === 'GET' ? {} : object(body), assertScope, scope);
  }
  if (parts[1] === 'cepici-status' && method === 'POST') {
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    if (!cepiciConfigured()) fail(503, 'CEPICI_INACTIVE', 'API CEPICI non activée : adresse et clé d’accès à renseigner.');
    const current = await findRecord(businessId, 'formalizations', text(o.id, 'Dossier', 40));
    const ref = current.data['depositReference'];
    if (current.data['depositAuthority'] !== 'CEPICI (API)' || typeof ref !== 'string') fail(409, 'NO_API_DEPOSIT', 'Ce dossier n’a pas été déposé par l’API CEPICI.');
    try { return await cepiciStatus(ref as string); }
    catch (e) { fail(502, 'CEPICI_ERROR', (e as Error).message); }
  }
  if (parts[1] === 'cepici-deposit' && method === 'POST') {
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    if (!cepiciConfigured()) fail(503, 'CEPICI_INACTIVE', 'API CEPICI non activée : adresse et clé d’accès à renseigner. Dépôt manuel à documenter.');
    const current = await findRecord(businessId, 'formalizations', text(o.id, 'Dossier', 40));
    if (current.status !== 'APPROVED') fail(409, 'INVALID_STATUS', 'Seul un dossier validé en interne peut être déposé.');
    await deskSignatureGate(businessId);
    const biz = await q(db.from('businesses').select('*').eq('id', businessId).single()) as Row;
    // CEPICI is the Ivorian one-stop shop: never send another country's dossier there.
    if (biz.country !== 'CI') fail(409, 'COUNTRY_UNSUPPORTED', 'Le dépôt CEPICI est réservé aux dossiers de Côte d’Ivoire.');
    // Only the pieces linked to this dossier are transmitted, never the rest of the company's vault.
    const linked = [...new Set(['proofDocumentId', ...EVIDENCE_FIELDS, BIRTH_EXTRACT_FIELD, ...SEAT_DOC_FIELDS, 'marriageDocumentId', 'authorizationDocumentId', 'idDocumentId'].map(k => current.data[k]).filter((v): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)))];
    if (!linked.length) fail(409, 'INCOMPLETE_RECORD', 'Aucune pièce rattachée à ce dossier.');
    const docs = await q(db.from('documents').select('*').eq('business_id', businessId).in('id', linked)) as Row[];
    if (docs.length !== linked.length) fail(409, 'INCOMPLETE_RECORD', 'Une pièce rattachée au dossier est introuvable.');
    const files = [] as { name: string; checksum: string; base64: string }[];
    for (const d of docs) {
      const dl = await db.storage.from('documents').download(d.storage_path);
      if (dl.error || !dl.data) fail(409, 'INVALID_EVIDENCE', `Pièce illisible : ${d.name}`);
      const bytes = new Uint8Array(await dl.data.arrayBuffer());
      if (await sha(bytes) !== d.checksum) fail(409, 'INVALID_EVIDENCE', `Intégrité non confirmée : ${d.name}`);
      let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
      files.push({ name: d.name, checksum: d.checksum, base64: btoa(bin) });
    }
    let receipt;
    try { receipt = await cepiciSubmit({ dossierId: current.id, businessName: biz.name, legalForm: biz.legal_form, city: biz.city, activity: biz.activity ?? '', documents: files }); }
    catch (e) { await audit(businessId, 'FORMALIZATION_CEPICI_API_FAILED', current.id); fail(502, 'CEPICI_ERROR', (e as Error).message); }
    const patch = { depositReference: receipt.reference, depositDate: receipt.receivedAt.slice(0, 10), depositAuthority: 'CEPICI (API)', depositReceiptUrl: receipt.receiptUrl ?? null, depositRecordedBy: actor.name, depositRecordedAt: now(), depositNote: 'Dépôt transmis par l’API CEPICI ; récépissé électronique reçu.' };
    const row = await q(db.from('records').update({ status: 'DEPOSIT_REPORTED', data: { ...current.data, ...patch }, updated_at: now() }).eq('id', current.id).eq('business_id', businessId).eq('status', current.status).eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(businessId, 'FORMALIZATION_DEPOSIT_REPORTED', current.id);
    await notifyOwners(businessId, 'Dossier déposé au CEPICI', `Référence de dépôt : ${receipt.reference}.`, { type: 'dossier_deposited', params: [receipt.reference], key: `${businessId}:${receipt.reference}` });
    return toRecord(row as Row);
  }
  if (parts[1] === 'proof-scan' && method === 'POST') {
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    await assertNotOwnBusiness(businessId);
    return await scanProof(businessId, text(o.id, 'Dossier', 40), text(o.documentId, 'Pièce source', 40), 'STAFF');
  }
  if (parts[1] === 'proof-spot-check' && method === 'POST') {
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    await assertNotOwnBusiness(businessId);
    const current = await findRecord(businessId, 'formalizations', text(o.id, 'Dossier', 40));
    if (current.data['proofSpotCheck'] !== 'PENDING') fail(409, 'NOT_READY', 'Aucune revérification en attente pour ce dossier.');
    const note = text(o.note, 'Compte rendu du contrôle', 2000);
    const row = await q(db.from('records').update({ data: { ...current.data, proofSpotCheck: 'DONE', proofSpotCheckNote: note, proofSpotCheckBy: actor.name, proofSpotCheckAt: now() }, updated_at: now() }).eq('id', current.id).eq('business_id', businessId).eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(businessId, 'FORMALIZATION_PROOF_SPOT_CHECKED', current.id);
    return toRecord(row as Row);
  }
  if (parts[1] === 'dossier' && method === 'POST') {
    const o = object(body);
    const businessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(businessId);
    await assertNotOwnBusiness(businessId);
    const current = await findRecord(businessId, 'formalizations', text(o.id, 'Dossier', 40));
    const action = text(o.action, 'Étape', 40);
    if (atStateDesk(current.status, current.data)) fail(409, 'STATE_DESK', STATE_DESK_LOCK);
    const documentId = text(o.documentId, 'Pièce source', 40);
    const doc = await q(db.from('documents').select('*').eq('id', documentId).eq('business_id', businessId).maybeSingle()) as Row | null;
    const error = evidenceError(current.status, action, o, Boolean(doc && doc.category !== 'Formalisation'), current.data['origin']);
    if (error) fail(409, 'INVALID_EVIDENCE', error);
    if (isRegistrationClaim(current) && action === 'OFFICIAL_PROOF_RECORDED') {
      // A dispute discovered after submission also counts (another company may have claimed the number since).
      const key = current.data['referenceKey'];
      const live = typeof key === 'string' && /^[A-Z0-9:|_-]+$/i.test(key) && (await q(db.from('records').select('id').eq('kind', 'formalizations').or(`data->>referenceKey.eq.${key},data->>officialReferenceKey.eq.${key}`).neq('business_id', businessId).in('status', [...CONFLICTING_STATUSES]).limit(1)) as Row[]).length > 0;
      const claimErr = claimProofError({ ...current.data, conflict: current.data['conflict'] === true || live }, o);
      if (claimErr) fail(409, 'CLAIM_DISPUTE', claimErr);
    }
    const reference = text(o.reference, 'Référence émise', 160);
    const date = text(o.date, 'Date de la pièce', 10);
    if (!validDate(date) || date > now().slice(0, 10)) fail(400, 'INVALID_DATE', 'Date de preuve invalide ou future.');
    const authority = text(o.authority, 'Autorité émettrice', 200);
    const note = text(o.note, 'Compte rendu du contrôle', 2000);
    let patch: Data;
    if (action === 'DEPOSIT_REPORTED') await deskSignatureGate(businessId);
    if (action === 'DEPOSIT_REPORTED') patch = { depositReference: reference, depositDate: date, depositAuthority: authority, depositDocumentId: documentId, depositRecordedBy: actor.name, depositRecordedAt: now(), depositNote: note };
    else {
      const source = text(o.source, 'Source du contrôle', 1000);
      let url;
      try { url = new URL(source); } catch { fail(400, 'INVALID_SOURCE', 'Une source HTTPS est requise.'); }
      if (url.protocol !== 'https:') fail(400, 'INVALID_SOURCE', 'Une source HTTPS est requise.');
      const download = await db.storage.from('documents').download(doc.storage_path);
      if (download.error || !download.data || await sha(new Uint8Array(await download.data.arrayBuffer())) !== doc.checksum) fail(409, 'INVALID_EVIDENCE', 'L’intégrité de la pièce source ne peut pas être confirmée.');
      patch = { officialReference: reference, officialReferenceKey: referenceKey(String((await q(db.from('businesses').select('country').eq('id', businessId).maybeSingle()) as Row | null)?.country ?? ''), reference), officialDate: date, officialDocumentId: documentId, officialSource: source, officialRecordedBy: actor.name, officialRecordedAt: now(), officialChecksum: doc.checksum, officialVerificationNote: note };
    }
    const row = await q(db.from('records').update({ status: action, data: { ...current.data, ...patch }, updated_at: now() }).eq('id', current.id).eq('business_id', businessId).eq('status', current.status).eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(businessId, `FORMALIZATION_${action}`, current.id);
    if (action === 'OFFICIAL_PROOF_RECORDED') await funnelEvent(businessId, 'official_proof_verified');
    await notifyOwners(businessId, action === 'DEPOSIT_REPORTED' ? 'Dépôt documenté par Legalis Africa' : isRegistrationClaim(current) ? 'Immatriculation confirmée par Legalis Africa' : 'Preuve externe contrôlée par Legalis Africa', isRegistrationClaim(current) ? 'Ton certificat a été vérifié auprès de l’autorité. Tu peux maintenant choisir ton abonnement.' : 'Le suivi et la pièce source vérifiée sont disponibles dans ton dossier.', action === 'DEPOSIT_REPORTED' ? { type: 'dossier_deposited', params: [String(current.data['depositReference'] ?? current.title)], key: `${current.id}:deposit` } : { type: 'official_proof', params: [current.title], key: `${current.id}:proof` });
    return toRecord(row as Row);
  }
  if (parts[1] === 'dossier-documents' && parts[3] && parts[4] === 'download' && method === 'GET') {
    // Contrôle par l'équipe : téléchargement des pièces et des documents produits automatiquement, journalisé.
    const businessId = text(parts[2], 'Entreprise', 40);
    await assertScope(businessId);
    const row = await q(db.from('documents').select('*').eq('id', text(parts[3], 'Document', 40)).eq('business_id', businessId).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable dans ce dossier.');
    const dl = await db.storage.from('documents').download(row.storage_path);
    if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    if ((await sha(bytes)) !== row.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
    await audit(businessId, 'DOCUMENT_REVIEWED_BY_STAFF', row.id);
    return { name: row.name, mimeType: row.mime_type, contentBase64: b64encode(bytes) };
  }
  if (parts[1] === 'dossier-documents' && method === 'GET') {
    const businessId = text(parts[2], 'Entreprise', 40);
    await assertScope(businessId);
    const rows = await q(db.from('documents').select('*').eq('business_id', businessId)) as Row[];
    return rows.map(toDoc);
  }
  if (parts[1] === 'review' && method === 'POST') {
    const o = object(body);
    const adminBusinessId = text(o.businessId, 'Entreprise', 40);
    await assertScope(adminBusinessId);
    await assertNotOwnBusiness(adminBusinessId);
    const adminKind = text(o.kind, 'Type', 40) as ResourceKind;
    if (!kinds.has(adminKind)) fail(400, 'INVALID_INPUT', 'Type de dossier inconnu.');
    const adminRecordId = text(o.id, 'Dossier', 40);
    const action = text(o.action, 'Action', 20);
    if (!['APPROVED', 'DRAFT'].includes(action)) fail(400, 'INVALID_INPUT', 'Action inconnue.');
    const current = await findRecord(adminBusinessId, adminKind, adminRecordId);
    // Contrôle par sondage d'un contrat ou d'une facture validé automatiquement : l'équipe confirme ou renvoie pour correction.
    if (isSpotCheckPending(adminKind, current.status, current.data)) {
      const note = text(o.note, 'Motif de la décision', 2000);
      const returned = action === 'DRAFT';
      const docId = current.data['contractDocumentId'];
      if (returned && typeof docId === 'string') {
        const { count, error } = await db.from('signature_requests').select('id', { count: 'exact', head: true }).eq('business_id', adminBusinessId).eq('document_id', docId);
        if (error) fail(500, 'INTERNAL_ERROR', 'Vérification des signatures impossible.');
        if (count) fail(409, 'ALREADY_SIGNING', 'Ce contrat est déjà en signature : contacte le client au lieu de le renvoyer en brouillon.');
      }
      if (returned && adminKind === 'invoices') {
        // An invoice already certified by the tax administration must stay as certified: it cannot go back to an editable draft.
        const { count, error } = await db.from('fne_submissions').select('id', { count: 'exact', head: true }).eq('record_id', adminRecordId).eq('status', 'SIGNED');
        if (error) fail(500, 'INTERNAL_ERROR', 'Vérification de la certification impossible.');
        if (count) fail(409, 'ALREADY_CERTIFIED', 'Cette facture est déjà certifiée par l’administration fiscale : elle ne peut plus revenir en brouillon.');
      }
      const spotFields: Data = { ...current.data, spotCheck: false, spotCheckResult: returned ? 'RETURNED' : 'CONFIRMED', spotCheckNote: note, spotCheckBy: actor.name, spotCheckAt: now(), ...(returned ? { autoValidated: false, reviewNote: note } : {}) };
      const spotRow = await q(db.from('records').update({ status: returned ? 'DRAFT' : 'APPROVED', data: spotFields, updated_at: now() }).eq('id', adminRecordId).eq('business_id', adminBusinessId).eq('status', 'APPROVED').eq('revision', current.revision).select('*').maybeSingle());
      if (!spotRow) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
      await audit(adminBusinessId, returned ? 'SPOT_CHECK_RETURNED' : 'SPOT_CHECK_CONFIRMED', adminRecordId);
      await notifyOwners(adminBusinessId,
        returned ? `« ${current.title} » renvoyé pour correction` : `« ${current.title} » contrôlé par Legalis Africa`,
        returned ? `Corrections demandées : ${note}` : 'Le contrôle par sondage de ton équipe Legalis Africa est terminé, rien à changer.');
      return toRecord(spotRow as Row);
    }
    if (current.status !== 'IN_REVIEW') fail(409, 'INVALID_TRANSITION', 'Ce dossier n’est plus en revue.');
    if (action === 'APPROVED' && isRegistrationClaim(current)) fail(409, 'INVALID_TRANSITION', 'Une immatriculation existante se confirme par le contrôle de preuve, pas par une validation interne.');
    if (!canTransition(adminKind, 'IN_REVIEW', action)) fail(409, 'INVALID_TRANSITION', 'Transition non autorisée pour ce type de dossier.');
    const reviewNote = text(o.note, 'Motif de la décision', 2000);
    // V5.4 (REC-025) : revue humaine tracée (personne, date, version relue), distincte du contrôle automatique.
    const fields: Data = { ...current.data, reviewNote, reviewedBy: actor.name, reviewedAt: now(), reviewType: 'HUMAN', reviewedRevision: current.revision ?? 0, autoValidated: false };
    // Cahier du 17 décembre, DOS-02 : au renvoi, un motif par papier à refaire ; à la validation, plus aucun papier demandé.
    if (adminKind === 'formalizations') {
      const { pieceReturnsFrom, mergePieceReturns } = await import('./staffReview');
      const asked = pieceReturnsFrom(action === 'DRAFT' ? o.pieces : undefined, current.data);
      if ('error' in asked) fail(400, 'INVALID_INPUT', asked.error);
      // Second renvoi : les motifs des papiers pas encore remplacés restent (jamais à la validation).
      const pieces = action === 'DRAFT' ? mergePieceReturns(asked.pieces, current.data) : asked.pieces;
      fields['reviewPieces'] = pieces.length ? JSON.stringify(pieces) : ''; // record data holds text values only
    }
    if (adminKind === 'formalizations' && action === 'APPROVED') {
      const businessRow = await q(db.from('businesses').select('*').eq('id', adminBusinessId).single());
      await checkDossier(toBusiness(businessRow, 'OWNER'), current);
      if (o.nationalValidation !== true) fail(409, 'HUMAN_VALIDATION_REQUIRED', 'Confirme la revue des exigences nationales et de la situation du déclarant.');
      const source = text(o.source, 'Source nationale examinée', 1000);
      let url;
      try { url = new URL(source); } catch { fail(400, 'INVALID_SOURCE', 'Indique une source nationale HTTPS.'); }
      if (url.protocol !== 'https:') fail(400, 'INVALID_SOURCE', 'Indique une source nationale HTTPS.');
      fields['nationalSource'] = source; fields['nationalValidation'] = true;
    }
    const row = await q(db.from('records').update({ status: action, data: fields, updated_at: now() }).eq('id', adminRecordId).eq('business_id', adminBusinessId).eq('status', 'IN_REVIEW').eq('revision', current.revision).select('*').maybeSingle());
    if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(adminBusinessId, action === 'APPROVED' ? 'ADMIN_REVIEW_APPROVED' : 'ADMIN_REVIEW_RETURNED', adminRecordId);
    await notifyOwners(adminBusinessId,
      action === 'APPROVED' ? `« ${current.title} » validé par Legalis Africa` : `« ${current.title} » renvoyé pour compléments`,
      action === 'APPROVED' ? 'Ton dossier a passé la revue interne de ton équipe Legalis Africa.' : `Compléments demandés : ${reviewNote}`);
    return toRecord(row as Row);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
