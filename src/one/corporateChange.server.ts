// Lot C1 (F15) : demandes de modification d'entreprise, côté serveur (dirigeant + équipe du pays).
// Toute écriture passe par ici après vérification du rôle ; la base refuse en plus les retours en arrière,
// les montants modifiés après coup et l'effacement (corporate_change_requests_guard, corporate_events append-only).
import { fail, object, text } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import type { Business } from './types';
import { notifyUsers } from './notify.server';
import { NATIONAL_LAW } from './nationalLaw';
import { globalRuleCountries } from './corporateGlobal';
import { CHANGE_LABEL, COMPLEX_FEE_FLOOR, MODIFICATION_FEE, PAYABLE_STATUSES, isComplexChange, requestFee, STATUS_LABEL, answersFor, appliedNotice, diagnose, dissolutionFacts, lifeStage, stageAllows, type ChangeRow, documentsFor, eventsFor, nextStep, quote, summaryLines, type ChangeAnswers, type ChangeStatus, type ChangeType, type SeatAnswers } from './corporateChange';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: unknown, label: string) => { const s = String(v ?? ''); if (!UUID.test(s)) fail(400, 'INVALID_INPUT', `${label} invalide.`); return s; };

async function paymentStatuses(ctx: EngineContext, rows: Row[]) {
  const tx = rows.map(r => r.payment_transaction).filter(Boolean) as string[];
  if (!tx.length) return new Map<string, string>();
  const pays = await ctx.q(ctx.db.from('payments').select('transaction_id, status').in('transaction_id', tx)) as Row[];
  return new Map(pays.map(p => [String(p.transaction_id), String(p.status)]));
}

function toChange(r: Row, pay: Map<string, string>, full = false, templateValidated?: boolean) {
  const paymentStatus = r.payment_transaction ? pay.get(r.payment_transaction) ?? null : null;
  const paid = paymentStatus === 'PAID';
  const status = r.status as ChangeStatus;
  const type = r.change_type as ChangeType;
  const answers = r.answers as ChangeAnswers;
  return {
    id: r.id as string, businessId: r.business_id as string, type: r.change_type as ChangeType, label: CHANGE_LABEL[r.change_type as ChangeType],
    status, statusLabel: STATUS_LABEL[status], revision: Number(r.revision), summary: summaryLines(type, answers, full), documentsNeeded: documentsFor(type, answers, r.legal_form, r.country), createdAt: r.created_at as string, updatedAt: r.updated_at as string,
    quote: quote({ sankofaFee: r.sankofa_fee, registryFee: r.registry_fee ?? null, country: r.country, estimate: isComplexChange(r.change_type) && r.status === 'SUBMITTED' }), complex: isComplexChange(r.change_type), registryFeeReference: r.registry_fee_reference ?? null,
    paymentStatus, paid, payable: !paid && paymentStatus !== 'PENDING' && PAYABLE_STATUSES.includes(status),
    decisionDocumentId: r.decision_document_id ?? null, filingReference: r.filing_reference ?? null, filedAt: r.filed_at ?? null,
    proofDocumentId: r.proof_document_id ?? null, appliedAt: r.applied_at ?? null, closedReason: r.closed_reason ?? null,
    actsDocumentIds: (r.acts_document_ids ?? []) as string[], actsBasis: r.acts_basis ?? null,
    requesterRole: (r.requester_role ?? 'OWNER') as 'OWNER' | 'MANDATARY', requestedBy: r.created_by as string, mandateDocumentId: r.mandate_document_id ?? null, mandatorName: r.mandator_name ?? null, mandateChecked: Boolean(r.mandate_checked_at),
    ...(templateValidated === undefined ? {} : { templateValidated }),
    next: nextStep({ status, paid, registryFee: r.registry_fee ?? null, decisionDocumentId: r.decision_document_id ?? null, type, actsReady: Boolean(r.acts_document_ids?.length), country: r.country, ...(templateValidated === undefined ? {} : { templateValidated }) }),
  };
}

/** Étape de vie de l'entreprise (active, en fermeture, fermée) et faits de la fermeture inscrite, lus en base. */
async function closingState(ctx: EngineContext, businessId: string) {
  const rows = await ctx.q(ctx.db.from('corporate_change_requests').select('change_type, status, answers, applied_at').eq('business_id', businessId).in('change_type', ['DISSOLUTION', 'CLOTURE']).eq('status', 'APPLIED')) as Row[];
  const list: ChangeRow[] = rows.map(r => ({ type: r.change_type, status: r.status, answers: r.answers, appliedAt: r.applied_at }));
  return { stage: lifeStage(list), dissolution: dissolutionFacts(list) };
}

async function history(ctx: EngineContext, businessId: string) {
  const rows = await ctx.q(ctx.db.from('corporate_events').select('id, change_id, field, before_value, after_value, effective_date, created_at').eq('business_id', businessId).order('created_at', { ascending: false }).limit(50)) as Row[];
  return rows.map(e => ({ id: e.id, changeId: e.change_id, field: e.field, before: e.before_value, after: e.after_value, effectiveDate: e.effective_date, createdAt: e.created_at }));
}

const today = () => new Date().toISOString().slice(0, 10);
const CLAIM_MS = 10 * 60_000;

/** Modèle d'actes (pays × type) : empreinte actuelle et dernière décision d'un juriste local de Legalis Africa. */
export async function templateState(ctx: Pick<EngineContext, 'db' | 'q'>, country: string, type: ChangeType) {
  const { templateFingerprint, templateStatus } = await import('./actTemplates');
  const fingerprint = await templateFingerprint(country, type);
  const rows = await ctx.q(ctx.db.from('act_template_validations').select('country, change_type, fingerprint, decision, reviewer_name, comment, created_at').eq('country', country).eq('change_type', type).eq('fingerprint', fingerprint).order('created_at', { ascending: false }).limit(5)) as Row[];
  const st = templateStatus(rows.map(v => ({ country: v.country, changeType: v.change_type, fingerprint: v.fingerprint, decision: v.decision, reviewerName: v.reviewer_name, comment: v.comment, createdAt: v.created_at })), country, type, fingerprint);
  return { fingerprint, ...st };
}
/**
 * Lecture et validation des modèles d'actes, partagées par l'espace Relecture (juriste désigné : designationId)
 * et le back-office (administrateur dont le périmètre couvre le pays : designationId null). La base vérifie à nouveau
 * le droit de valider (act_template_validations_check) ; une validation ne se modifie jamais.
 */
export async function actTemplateRoutes(ctx: EngineContext, countries: readonly string[], designationId: string | null, method: string, parts: string[], body: unknown) {
  const { db, actor } = ctx;
  const { templatesFor } = await import('./actTemplates');
  const list = templatesFor(countries);
  if (method === 'GET' && !parts[0]) {
    const items = [];
    for (const t of list) { const st = await templateState(ctx, t.country, t.type); items.push({ ...t, fingerprint: st.fingerprint, validated: st.validated, last: st.last }); }
    return { items };
  }
  if (method === 'POST' && !parts[0]) {
    const o = object(body);
    const t = list.find(x => x.country === o.country && x.type === o.type);
    if (!t) fail(403, 'FORBIDDEN', 'Ce modèle n’est pas dans tes pays.');
    const st = await templateState(ctx, t!.country, t!.type);
    if (o.fingerprint !== st.fingerprint) fail(409, 'STALE', 'Le modèle a changé depuis ta lecture : recharge la page et relis-le.');
    const decision = o.decision === 'APPROVED' ? 'APPROVED' : o.decision === 'CHANGES_REQUESTED' ? 'CHANGES_REQUESTED' : fail(400, 'INVALID_INPUT', 'Décision inconnue.');
    if (decision === 'APPROVED') {
      const { openLegalQuestions } = await import('./legalReferentialCI');
      const open = openLegalQuestions(t!.country, t!.type);
      if (open.length) fail(409, 'LEGAL_QUESTIONS_OPEN', `Validation définitive impossible : questions juridiques encore à confirmer (${open.map(q => q.id).join(', ')}).`);
    }
    if (decision === 'APPROVED' && o.confirmed !== true) fail(400, 'CONFIRM_REQUIRED', 'Confirme que tu as relu toutes les variantes au regard de l’OHADA et du droit national.');
    const { COMMENT_MAX, checklistAnswer } = await import('./actChecklist');
    const comment = text(o.comment, 'Commentaire', COMMENT_MAX);
    if (comment.length < 3) fail(400, 'INVALID_INPUT', 'Écris un commentaire (au moins 3 caractères).');
    // Liste de contrôle : tous les points cochés et un avis écrit sur chaque question avant une validation.
    const cl = checklistAnswer(t!.country, t!.type, o.checklist, decision === 'APPROVED');
    if ('error' in cl) fail(400, 'CHECKLIST_INCOMPLETE', cl.error);
    const checklist = 'value' in cl ? cl.value : null;
    const { ACTS_BASIS } = await import('./corporateActs');
    const { GLOBAL_ACTS_BASIS } = await import('./corporateGlobal');
    const ins = await db.from('act_template_validations').insert({ country: t!.country, change_type: t!.type, basis: NATIONAL_LAW[t!.country] ? ACTS_BASIS : GLOBAL_ACTS_BASIS, fingerprint: st.fingerprint, decision, comment, checklist, reviewer_id: actor.id, reviewer_name: actor.name.slice(0, 160), designation_id: designationId });
    if (ins.error) { console.error('template validation', ins.error.message); fail(409, 'REFUSED', 'Validation refusée : ton accès ne couvre pas ce pays.'); }
    try {
      const admins = (await staffIds(ctx)).filter(id => id !== actor.id);
      if (admins.length) await notifyUsers(db, admins, { title: decision === 'APPROVED' ? 'Modèle d’actes validé' : 'Correction demandée sur un modèle d’actes', body: `${t!.label} · ${actor.name}` });
    } catch (e) { console.error('template notify', (e as Error).message); }
    return { ok: true };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
async function templateStates(ctx: EngineContext, rows: Row[]) {
  const keys = [...new Set(rows.map(r => `${r.country}:${r.change_type}`))];
  const out = new Map<string, boolean>();
  for (const k of keys) { const [c, t] = k.split(':') as [string, ChangeType]; try { out.set(k, (await templateState(ctx, c, t)).validated); } catch (e) { console.error('template state', (e as Error).message); out.set(k, false); } }
  return out;
}
const isStaff = async (ctx: EngineContext) => Boolean((await ctx.db.rpc('has_role', { _user_id: ctx.actor.id, _role: 'admin' })).data);
/** Entreprise immatriculée : preuve officielle de création enregistrée (créée avec Sankofa ou certificat déjà contrôlé). */
async function registered(ctx: EngineContext, businessId: string) {
  const rows = await ctx.q(ctx.db.from('records').select('kind, status').eq('business_id', businessId).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED').limit(1)) as Row[];
  return rows.length > 0;
}

/**
 * Actes automatiques : produits une seule fois, seulement quand la demande a son devis et des honoraires PAYÉS
 * (la base refuse sinon). Une réservation courte empêche deux productions en même temps ; en cas d'échec, on peut
 * relancer après 10 minutes. Renvoie la ligne à jour, ou la même ligne si rien n'est à faire.
 */
async function ensureActs(ctx: EngineContext, business: Business, r: Row, explicit = false): Promise<Row> {
  const { db, q } = ctx;
  if ((r.acts_document_ids ?? []).length || r.status !== 'QUOTED') { if (explicit && r.status !== 'QUOTED') fail(409, 'INVALID_STATE', 'Les actes se préparent une fois le devis prêt et avant la décision signée.'); return r; }
  const pay = await paymentStatuses(ctx, [r]);
  if (!r.payment_transaction || pay.get(r.payment_transaction) !== 'PAID') { if (explicit) fail(409, 'NOT_PAID', 'Les actes se préparent dès que les honoraires Sankofa sont payés.'); return r; }
  if (r.acts_claimed_at && Date.now() - Date.parse(r.acts_claimed_at) < CLAIM_MS) return r;
  // Aucun acte pour un vrai client tant qu'un juriste local de Legalis Africa n'a pas validé ce modèle (la base le refuse aussi).
  const tpl = await templateState(ctx, r.country, r.change_type as ChangeType);
  if (!tpl.validated) { if (explicit) fail(409, 'TEMPLATE_NOT_VALIDATED', 'Ce modèle d’actes attend la validation d’un juriste de Legalis Africa pour ce pays.'); return r; }
  const claimed = await q(db.from('corporate_change_requests').update({ acts_claimed_at: new Date().toISOString() }).eq('id', r.id).eq('revision', r.revision).select('*').maybeSingle()) as Row | null;
  if (!claimed) return (await q(db.from('corporate_change_requests').select('*').eq('id', r.id).single())) as Row;
  const { generateCorporateActs } = await import('./documents.server');
  const { ACTS_BASIS } = await import('./corporateActs');
  let ids: string[];
  const validatedNote = `Modèle validé par ${tpl.last?.reviewerName || 'un juriste local de Legalis Africa'} (juriste Legalis Africa) le ${new Date(tpl.last!.createdAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' })}, empreinte ${tpl.fingerprint.slice(0, 12)}.`;
  try { ids = await generateCorporateActs(db, business, r.change_type as ChangeType, r.answers as ChangeAnswers, validatedNote); }
  catch (e) { console.error('corporate acts', (e as Error).message); if (explicit) fail(500, 'INTERNAL_ERROR', 'Les actes n’ont pas pu être préparés. Réessaie dans quelques minutes.'); return claimed; }
  const up = await db.from('corporate_change_requests').update({ acts_document_ids: ids, acts_basis: NATIONAL_LAW[String(r.country)] ? ACTS_BASIS : (await import('./corporateGlobal')).GLOBAL_ACTS_BASIS, acts_generated_at: new Date().toISOString(), template_fingerprint: tpl.fingerprint, status: 'ACTS_DRAFTED' }).eq('id', r.id).eq('revision', claimed.revision).select('*').maybeSingle();
  if (up.error || !up.data) { console.error('corporate acts save', up.error?.message ?? 'stale'); if (explicit) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.'); return claimed; }
  await ctx.audit(business.id, 'CORPORATE_CHANGE_ACTS_DRAFTED', r.id);
  try { await ctx.notifyOwners(business.id, 'Tes actes sont prêts', `${CHANGE_LABEL[r.change_type as ChangeType]} : complète-les, fais-les signer, puis joins la décision signée.`); } catch (e) { console.error('acts notify', (e as Error).message); }
  return up.data as Row;
}

async function staffIds(ctx: EngineContext) {
  return (await ctx.q(ctx.db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[]).map(a => String(a.user_id));
}

/** Espace du dirigeant : /businesses/:id/changes */
export async function ownerChangeRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown) {
  const { db, q, actor } = ctx;
  const { switchOn } = await import('./switches.server');
  const enabled = await switchOn(db, 'corporate_changes');
  if (method === 'GET' && !parts[3]) {
    let rows = await q(db.from('corporate_change_requests').select('*').eq('business_id', business.id).order('created_at', { ascending: false }).limit(20)) as Row[];
    // Honoraires payés et actes pas encore prêts : on les produit maintenant, sans attendre l'équipe.
    // (même interrupteur coupé : une demande déjà payée est suivie jusqu'au bout)
    rows = await Promise.all(rows.map(r => r.status === 'QUOTED' && !(r.acts_document_ids ?? []).length && r.payment_transaction ? ensureActs(ctx, business, r).catch(e => { console.error('acts on read', (e as Error).message); return r; }) : r));
    const pay = await paymentStatuses(ctx, rows);
    const tpl = await templateStates(ctx, rows);
    const docs = await q(db.from('documents').select('id, name, created_at').eq('business_id', business.id).order('created_at', { ascending: false }).limit(100)) as Row[];
    const staff = await isStaff(ctx);
    return { enabled, fee: MODIFICATION_FEE, closing: await closingState(ctx, business.id), role: business.role, registered: staff || await registered(ctx, business.id), items: rows.map(r => toChange(r, pay, false, tpl.get(`${r.country}:${r.change_type}`))), events: await history(ctx, business.id), documents: docs.map(d => ({ id: d.id, name: d.name, createdAt: d.created_at })) };
  }
  if (method === 'POST' && !parts[3]) {
    if (!enabled) fail(409, 'FEATURE_OFF', 'Les modifications d’entreprise en ligne ne sont pas encore ouvertes.');
    // Clients autorisés : entreprise immatriculée, demande faite par le dirigeant ou par un mandataire (procuration ou mandat officiel).
    if (!(await isStaff(ctx)) && !(await registered(ctx, business.id))) fail(409, 'NOT_REGISTERED', 'Ton entreprise doit d’abord être immatriculée dans Sankofa : mets ton extrait RCCM dans « Mes dossiers » pour qu’il soit contrôlé.');
    const m = object(object(body).mandate ?? {});
    const mandatary = business.role !== 'OWNER';
    let mandate: { mandate_document_id: string; mandator_name: string } | null = null;
    if (mandatary) {
      const documentId = uuid(m.documentId, 'Procuration ou mandat');
      if (!(await ctx.hasDocument(business.id, documentId))) fail(400, 'INVALID_PROOF', 'La procuration ou le mandat doit être dans le coffre de cette entreprise.');
      const mandator = String(m.mandatorName ?? '').replace(/\s+/g, ' ').trim();
      if (mandator.length < 3 || mandator.length > 160) fail(400, 'INVALID_INPUT', 'Écris le nom du dirigeant qui t’a donné procuration ou mandat.');
      if (m.confirmed !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme que tu agis sur procuration ou mandat officiel du dirigeant.');
      mandate = { mandate_document_id: documentId, mandator_name: mandator };
    }
    const o = object(body);
    const type = String(o.type ?? '');
    const raw = object(o.answers ?? {});
    // En fermeture, seule la fin de la fermeture est possible ; ses faits (date, liquidateur, suite) viennent de la base.
    const life = await closingState(ctx, business.id);
    const gate = stageAllows(life.stage, type);
    if (!gate.ok) fail(409, 'NOT_SUPPORTED', gate.reason);
    const a = type === 'CLOTURE' ? { ...raw, dissolution: life.dissolution } : raw;
    const d = diagnose(type, business, { sameCountry: a.sameCountry });
    if (!d.ok) fail(409, 'NOT_SUPPORTED', d.reason);
    const parsed = answersFor(type as ChangeType, a, today(), business.legalForm);
    if ('error' in parsed) fail(400, 'INVALID_INPUT', parsed.error);
    if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', mandatary ? 'Coche la case pour confirmer ton mandat et nous confier la préparation.' : 'Coche la case pour confirmer que tu es le gérant et que tu nous confies la préparation.');
    const clientRequestId = uuid(o.clientRequestId, 'Référence de demande');
    const value = (parsed as { value: ChangeAnswers }).value;
    const ins = await db.from('corporate_change_requests').insert({ business_id: business.id, change_type: type, client_request_id: clientRequestId, country: business.country, legal_form: business.legalForm, answers: value, sankofa_fee: requestFee(type), created_by: actor.id, requester_role: mandatary ? 'MANDATARY' : 'OWNER', ...(mandate ?? {}) }).select('*').single();
    if (ins.error) {
      if (ins.error.code !== '23505') { console.error('change insert', ins.error.message); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); }
      // Double envoi : la même référence renvoie la demande déjà reçue ; un autre envoi pendant une demande ouverte est refusé.
      const same = await q(db.from('corporate_change_requests').select('*').eq('business_id', business.id).eq('client_request_id', clientRequestId).maybeSingle()) as Row | null;
      if (same) return { item: toChange(same, await paymentStatuses(ctx, [same])), duplicate: true };
      fail(409, 'ALREADY_OPEN', 'Une demande de ce type est déjà en cours pour cette entreprise.');
    }
    const row = ins.data as Row;
    await ctx.audit(business.id, 'CORPORATE_CHANGE_REQUESTED', row.id);
    try { await notifyUsers(db, await staffIds(ctx), { businessId: business.id, title: 'Modification d’entreprise à chiffrer', body: `${business.name} · ${CHANGE_LABEL[type as ChangeType]}` }); } catch (e) { console.error('change staff notify', (e as Error).message); }
    return { item: toChange(row, new Map()), duplicate: false };
  }
  const id = uuid(parts[3], 'Demande');
  const row = await q(db.from('corporate_change_requests').select('*').eq('id', id).eq('business_id', business.id).maybeSingle()) as Row | null;
  if (!row) fail(404, 'NOT_FOUND', 'Demande introuvable dans cette entreprise.');
  const r = row!;
  // Suite d'une demande : le dirigeant, ou le mandataire qui l'a faite une fois son mandat vérifié par l'équipe.
  if (business.role !== 'OWNER' && !(r.requester_role === 'MANDATARY' && r.created_by === actor.id && r.mandate_checked_at)) fail(403, 'FORBIDDEN', 'Seul le dirigeant, ou le mandataire dont le mandat a été vérifié, peut agir sur cette demande.');
  const rev = Number(object(body).revision ?? r.revision);
  if (rev !== r.revision) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.');
  if (method === 'POST' && parts[4] === 'cancel' && !parts[5]) {
    if (!['SUBMITTED', 'QUOTED', 'ACTS_DRAFTED'].includes(r.status)) fail(409, 'INVALID_STATE', 'Cette demande ne peut plus être annulée en ligne.');
    const pay = await paymentStatuses(ctx, [r]);
    if (r.payment_transaction && pay.get(r.payment_transaction) === 'PAID') fail(409, 'PAID', 'Les honoraires sont payés : écris à l’équipe pour annuler.');
    const up = await db.from('corporate_change_requests').update({ status: 'CANCELLED', closed_reason: 'Annulée par le dirigeant', closed_by: actor.id, closed_at: new Date().toISOString() }).eq('id', r.id).eq('revision', r.revision).select('*').maybeSingle();
    if (up.error || !up.data) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.');
    await ctx.audit(business.id, 'CORPORATE_CHANGE_CANCELLED', r.id);
    return { item: toChange(up.data as Row, pay) };
  }
  if (method === 'POST' && parts[4] === 'acts' && !parts[5]) {
    const fresh = await ensureActs(ctx, business, r, true);
    return { item: toChange(fresh, await paymentStatuses(ctx, [fresh])) };
  }
  if (method === 'POST' && parts[4] === 'decision' && !parts[5]) {
    if (!['QUOTED', 'ACTS_DRAFTED'].includes(r.status)) fail(409, 'INVALID_STATE', 'La décision signée se joint une fois le devis prêt.');
    const documentId = uuid(object(body).documentId, 'Document');
    if ((r.acts_document_ids ?? []).includes(documentId)) fail(400, 'INVALID_PROOF', 'Joins la version signée de la décision, pas le projet préparé par Sankofa.');
    if (!(await ctx.hasDocument(business.id, documentId))) fail(400, 'INVALID_PROOF', 'Le document doit être dans le coffre de cette entreprise.');
    const up = await db.from('corporate_change_requests').update({ status: 'SIGNED', decision_document_id: documentId }).eq('id', r.id).eq('revision', r.revision).select('*').maybeSingle();
    if (up.error || !up.data) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.');
    await ctx.audit(business.id, 'CORPORATE_CHANGE_DECISION_ATTACHED', r.id);
    return { item: toChange(up.data as Row, await paymentStatuses(ctx, [up.data as Row])) };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

type Scope = { global: boolean; countries: string[] };

/** Back-office : /admin/changes (pays de l'administrateur seulement). */
export async function staffChangeRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown) {
  const { db, q, actor } = ctx;
  if (parts[2] === 'templates') {
    // Juriste local = administrateur de Legalis Africa dont le périmètre couvre le pays (Olivier BEGRO : tous les pays).
    return actTemplateRoutes(ctx, scope.global ? [...Object.keys(NATIONAL_LAW), ...globalRuleCountries()] : scope.countries, null, method, parts.slice(3), body);
  }
  if (method === 'GET' && !parts[2]) {
    let query = db.from('corporate_change_requests').select('*, businesses(name, country, city)').order('created_at', { ascending: false }).limit(100);
    if (!scope.global) query = query.in('country', scope.countries.length ? scope.countries : ['--']);
    const rows = await q(query) as Row[];
    const pay = await paymentStatuses(ctx, rows);
    const tpl = await templateStates(ctx, rows);
    const { templatesFor } = await import('./actTemplates');
    const templates = [];
    for (const t of templatesFor(scope.global ? ['CI'] : scope.countries)) { const st = await templateState(ctx, t.country, t.type); templates.push({ ...t, validated: st.validated, last: st.last }); }
    return { templates, items: rows.map(r => ({ ...toChange(r, pay, true, tpl.get(`${r.country}:${r.change_type}`)), businessName: r.businesses?.name ?? '', country: r.country, registryFeeReference: r.registry_fee_reference ?? null })) };
  }
  const id = uuid(parts[2], 'Demande');
  const row = await q(db.from('corporate_change_requests').select('*').eq('id', id).maybeSingle()) as Row | null;
  if (!row || (!scope.global && !scope.countries.includes(row.country))) fail(404, 'NOT_FOUND', 'Demande introuvable dans tes pays.');
  const r = row!;
  if (method === 'GET' && !parts[3]) {
    const docs = await q(db.from('documents').select('id, name, created_at').eq('business_id', r.business_id).order('created_at', { ascending: false }).limit(100)) as Row[];
    return { item: toChange(r, await paymentStatuses(ctx, [r]), true), documents: docs.map(d => ({ id: d.id, name: d.name, createdAt: d.created_at })), events: await history(ctx, r.business_id) };
  }
  const o = object(body);
  if (Number(o.revision) !== r.revision) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.');
  const save = async (patch: Record<string, unknown>, action: string, notice?: [string, string]) => {
    const up = await db.from('corporate_change_requests').update(patch).eq('id', r.id).eq('revision', r.revision).select('*').maybeSingle();
    if (up.error) { console.error('change update', up.error.message); fail(409, 'REFUSED', 'Cette étape n’est pas possible maintenant.'); }
    if (!up.data) fail(409, 'STALE', 'La demande a changé entre-temps. Recharge la page.');
    await ctx.audit(r.business_id, action, r.id);
    if (notice) await ctx.notifyOwners(r.business_id, notice[0], notice[1]);
    return { item: toChange(up.data as Row, await paymentStatuses(ctx, [up.data as Row])) };
  };
  if (method === 'POST' && parts[3] === 'quote' && !parts[4]) {
    // Frais du tribunal : uniquement le montant écrit sur l'ordre de recette officiel, avec sa référence.
    if (r.status !== 'SUBMITTED') fail(409, 'INVALID_STATE', 'Le devis est déjà fait.');
    const fee = Number(o.registryFee);
    if (!Number.isSafeInteger(fee) || fee < 0 || fee > 5_000_000 || String(o.registryFee ?? '').trim() === '') fail(400, 'INVALID_INPUT', 'Frais du tribunal : saisis le montant entier écrit sur l’ordre de recette.');
    const reference = text(o.reference, 'Référence de l’ordre de recette', 80);
    let documentId: string | null = null;
    if (o.documentId) { documentId = uuid(o.documentId, 'Document'); if (!(await ctx.hasDocument(r.business_id, documentId))) fail(400, 'INVALID_PROOF', 'L’ordre de recette doit être dans le coffre de cette entreprise.'); }
    if (o.fromOfficialOrder !== true) fail(400, 'CONFIRM_REQUIRED', 'Confirme que le montant vient de l’ordre de recette du tribunal.');
    // Modification complexe : le devis fixe aussi les honoraires Sankofa (au moins 50 000 FCFA).
    let sankofaFee = Number(r.sankofa_fee);
    if (isComplexChange(r.change_type)) {
      sankofaFee = Number(o.sankofaFee);
      if (!Number.isSafeInteger(sankofaFee) || sankofaFee < COMPLEX_FEE_FLOOR || sankofaFee > 100_000_000) fail(400, 'INVALID_INPUT', `Honoraires Sankofa : au moins ${COMPLEX_FEE_FLOOR.toLocaleString('fr-FR')} FCFA pour cette modification.`);
    }
    const mandateCheck = r.requester_role === 'MANDATARY' ? (o.mandateChecked === true ? { mandate_checked_by: actor.id, mandate_checked_at: new Date().toISOString() } : fail(400, 'CONFIRM_REQUIRED', 'Vérifie d’abord la procuration ou le mandat officiel du demandeur.')) : {};
    return save({ ...mandateCheck, status: 'QUOTED', ...(isComplexChange(r.change_type) ? { sankofa_fee: sankofaFee } : {}), registry_fee: fee, registry_fee_reference: reference, registry_fee_document_id: documentId, registry_fee_recorded_by: actor.id, registry_fee_recorded_at: new Date().toISOString() }, 'CORPORATE_CHANGE_QUOTED',
      ['Ton devis de modification est prêt', `Honoraires Sankofa ${sankofaFee.toLocaleString('fr-FR')} FCFA + frais du tribunal ${fee.toLocaleString('fr-FR')} FCFA (à régler au tribunal).`]);
  }
  if (method === 'POST' && parts[3] === 'file' && !parts[4]) {
    if (r.status !== 'SIGNED') fail(409, 'INVALID_STATE', 'Le dépôt suit la décision signée.');
    const pay = await paymentStatuses(ctx, [r]);
    if (!r.payment_transaction || pay.get(r.payment_transaction) !== 'PAID') fail(409, 'NOT_PAID', 'Les honoraires Sankofa ne sont pas encore payés : aucun dépôt avant la confirmation du paiement.');
    const reference = text(o.filingReference, 'Référence du dépôt', 80);
    return save({ status: 'FILED', filing_reference: reference, filed_by: actor.id, filed_at: new Date().toISOString() }, 'CORPORATE_CHANGE_FILED', ['Ta modification est déposée au tribunal', `Référence du dépôt : ${reference}.`]);
  }
  if (method === 'POST' && parts[3] === 'apply' && !parts[4]) {
    // Preuve officielle (nouvel extrait RCCM) vérifiée par une personne de l'équipe ; jamais générée par Sankofa.
    if (r.status !== 'FILED') fail(409, 'INVALID_STATE', 'La preuve se vérifie après le dépôt.');
    if (o.authenticityChecked !== true) fail(400, 'CONFIRM_REQUIRED', 'Confirme que tu as vérifié l’authenticité de l’extrait officiel.');
    const proof = uuid(o.proofDocumentId, 'Preuve');
    let note = text(o.note, 'Note de vérification', 300);
    const type = r.change_type as ChangeType;
    const answers = r.answers as ChangeAnswers;
    if (r.country === 'CI' && type === 'REDUCTION' && (r.answers as { cause?: string }).cause !== 'LOSSES') {
      const { reductionMayComplete } = await import('./legalRulesCI');
      const published = String(o.publicationDate ?? '');
      const today = new Date().toISOString().slice(0, 10);
      if (!reductionMayComplete('CI', 'SARL', false, published, today, o.oppositionSatisfied === true)) fail(409, 'OPPOSITION_PENDING', 'Réduction non motivée par des pertes : attends 30 jours depuis la publication effective et vérifie que les oppositions sont réglées.');
      const publicationProof = uuid(o.publicationDocumentId, 'Justificatif de publication');
      if (!(await ctx.hasDocument(r.business_id, publicationProof))) fail(400, 'INVALID_PROOF', 'Le justificatif de publication doit être dans le coffre de cette entreprise.');
      note = `${note}\nPublication ${published}, pièce ${publicationProof} ; oppositions vérifiées par ${actor.id}.`.slice(0, 300);
    }
    let beforeSeat: string | null = null;
    if (type === 'SIEGE') {
      const last = await q(db.from('corporate_events').select('after_value').eq('business_id', r.business_id).eq('field', 'seat').order('created_at', { ascending: false }).limit(1).maybeSingle()) as Row | null;
      beforeSeat = last?.after_value ?? null;
    }
    const events = eventsFor(type, answers, beforeSeat);
    // Le siège change la ville de la fiche ; le nouveau nom est écrit sur la fiche par la base au passage à APPLIED
    // (trigger corporate_change_apply_name) ; les autres changements sont inscrits dans l'historique.
    const city = type === 'SIEGE' ? (answers as SeatAnswers).newCity : '';
    const res = await db.rpc('apply_corporate_change', { p_change: r.id, p_actor: actor.id, p_proof: proof, p_note: note, p_events: events, p_city: city });
    if (res.error) {
      const m = res.error.message;
      fail(409, 'REFUSED', /fee not paid/.test(m) ? 'Les honoraires ne sont pas payés.' : /own proof/.test(m) ? 'La personne qui a fait la demande ne peut pas vérifier sa propre preuve.' : /official document/.test(m) ? 'La preuve doit être l’extrait officiel, pas la décision signée.' : /proof not in business/.test(m) ? 'La preuve doit être dans le coffre de cette entreprise.' : 'Cette étape n’est pas possible maintenant.');
    }
    await ctx.audit(r.business_id, 'CORPORATE_CHANGE_APPLIED', r.id);
    await ctx.notifyOwners(r.business_id, 'Ta fiche est à jour', appliedNotice(type, answers));
    const fresh = await q(db.from('corporate_change_requests').select('*').eq('id', r.id).single()) as Row;
    return { item: toChange(fresh, await paymentStatuses(ctx, [fresh]), true) };
  }
  if (method === 'POST' && parts[3] === 'acts' && !parts[4]) {
    const b = await q(db.from('businesses').select('id, name, legal_form, country, activity, city, status').eq('id', r.business_id).single()) as Row;
    const business = { id: b.id, name: b.name, legalForm: b.legal_form, country: b.country, activity: b.activity ?? '', city: b.city ?? '', status: b.status, role: 'OWNER' } as Business;
    const fresh = await ensureActs(ctx, business, r, true);
    return { item: toChange(fresh, await paymentStatuses(ctx, [fresh]), true) };
  }
  if (method === 'POST' && parts[3] === 'reject' && !parts[4]) {
    const reason = text(o.reason, 'Motif', 300);
    return save({ status: 'REJECTED', closed_reason: reason, closed_by: actor.id, closed_at: new Date().toISOString() }, 'CORPORATE_CHANGE_REJECTED', ['Ta demande de modification est refusée', reason]);
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
