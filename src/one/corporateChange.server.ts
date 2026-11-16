// Lot C1 (F15) : demandes de modification d'entreprise, côté serveur (dirigeant + équipe du pays).
// Toute écriture passe par ici après vérification du rôle ; la base refuse en plus les retours en arrière,
// les montants modifiés après coup et l'effacement (corporate_change_requests_guard, corporate_events append-only).
import { fail, object, text } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import type { Business } from './types';
import { notifyUsers } from './notify.server';
import { CHANGE_LABEL, MODIFICATION_FEE, PAYABLE_STATUSES, STATUS_LABEL, answersFor, appliedNotice, diagnose, documentsFor, eventsFor, nextStep, quote, summaryLines, type ChangeAnswers, type ChangeStatus, type ChangeType, type SeatAnswers } from './corporateChange';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: unknown, label: string) => { const s = String(v ?? ''); if (!UUID.test(s)) fail(400, 'INVALID_INPUT', `${label} invalide.`); return s; };

async function paymentStatuses(ctx: EngineContext, rows: Row[]) {
  const tx = rows.map(r => r.payment_transaction).filter(Boolean) as string[];
  if (!tx.length) return new Map<string, string>();
  const pays = await ctx.q(ctx.db.from('payments').select('transaction_id, status').in('transaction_id', tx)) as Row[];
  return new Map(pays.map(p => [String(p.transaction_id), String(p.status)]));
}

function toChange(r: Row, pay: Map<string, string>, full = false) {
  const paymentStatus = r.payment_transaction ? pay.get(r.payment_transaction) ?? null : null;
  const paid = paymentStatus === 'PAID';
  const status = r.status as ChangeStatus;
  const type = r.change_type as ChangeType;
  const answers = r.answers as ChangeAnswers;
  return {
    id: r.id as string, businessId: r.business_id as string, type: r.change_type as ChangeType, label: CHANGE_LABEL[r.change_type as ChangeType],
    status, statusLabel: STATUS_LABEL[status], revision: Number(r.revision), summary: summaryLines(type, answers, full), documentsNeeded: documentsFor(type, answers), createdAt: r.created_at as string, updatedAt: r.updated_at as string,
    quote: quote({ sankofaFee: r.sankofa_fee, registryFee: r.registry_fee ?? null }), registryFeeReference: r.registry_fee_reference ?? null,
    paymentStatus, paid, payable: !paid && paymentStatus !== 'PENDING' && PAYABLE_STATUSES.includes(status),
    decisionDocumentId: r.decision_document_id ?? null, filingReference: r.filing_reference ?? null, filedAt: r.filed_at ?? null,
    proofDocumentId: r.proof_document_id ?? null, appliedAt: r.applied_at ?? null, closedReason: r.closed_reason ?? null,
    actsDocumentIds: (r.acts_document_ids ?? []) as string[], actsBasis: r.acts_basis ?? null,
    next: nextStep({ status, paid, registryFee: r.registry_fee ?? null, decisionDocumentId: r.decision_document_id ?? null, type, actsReady: Boolean(r.acts_document_ids?.length) }),
  };
}

async function history(ctx: EngineContext, businessId: string) {
  const rows = await ctx.q(ctx.db.from('corporate_events').select('id, change_id, field, before_value, after_value, effective_date, created_at').eq('business_id', businessId).order('created_at', { ascending: false }).limit(50)) as Row[];
  return rows.map(e => ({ id: e.id, changeId: e.change_id, field: e.field, before: e.before_value, after: e.after_value, effectiveDate: e.effective_date, createdAt: e.created_at }));
}

const today = () => new Date().toISOString().slice(0, 10);
const CLAIM_MS = 10 * 60_000;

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
  const claimed = await q(db.from('corporate_change_requests').update({ acts_claimed_at: new Date().toISOString() }).eq('id', r.id).eq('revision', r.revision).select('*').maybeSingle()) as Row | null;
  if (!claimed) return (await q(db.from('corporate_change_requests').select('*').eq('id', r.id).single())) as Row;
  const { generateCorporateActs } = await import('./documents.server');
  const { ACTS_BASIS } = await import('./corporateActs');
  let ids: string[];
  try { ids = await generateCorporateActs(db, business, r.change_type as ChangeType, r.answers as ChangeAnswers); }
  catch (e) { console.error('corporate acts', (e as Error).message); if (explicit) fail(500, 'INTERNAL_ERROR', 'Les actes n’ont pas pu être préparés. Réessaie dans quelques minutes.'); return claimed; }
  const up = await db.from('corporate_change_requests').update({ acts_document_ids: ids, acts_basis: ACTS_BASIS, acts_generated_at: new Date().toISOString(), status: 'ACTS_DRAFTED' }).eq('id', r.id).eq('revision', claimed.revision).select('*').maybeSingle();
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
    const docs = await q(db.from('documents').select('id, name, created_at').eq('business_id', business.id).order('created_at', { ascending: false }).limit(100)) as Row[];
    return { enabled, fee: MODIFICATION_FEE, items: rows.map(r => toChange(r, pay)), events: await history(ctx, business.id), documents: docs.map(d => ({ id: d.id, name: d.name, createdAt: d.created_at })) };
  }
  ctx.owner(business);
  if (method === 'POST' && !parts[3]) {
    if (!enabled) fail(409, 'FEATURE_OFF', 'Les modifications d’entreprise en ligne ne sont pas encore ouvertes.');
    const o = object(body);
    const type = String(o.type ?? '');
    const a = object(o.answers ?? {});
    const d = diagnose(type, business, { sameCountry: a.sameCountry });
    if (!d.ok) fail(409, 'NOT_SUPPORTED', d.reason);
    const parsed = answersFor(type as ChangeType, a, today());
    if ('error' in parsed) fail(400, 'INVALID_INPUT', parsed.error);
    if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Coche la case pour confirmer que tu es le gérant et que tu nous confies la préparation.');
    const clientRequestId = uuid(o.clientRequestId, 'Référence de demande');
    const value = (parsed as { value: ChangeAnswers }).value;
    const ins = await db.from('corporate_change_requests').insert({ business_id: business.id, change_type: type, client_request_id: clientRequestId, country: business.country, legal_form: business.legalForm, answers: value, sankofa_fee: MODIFICATION_FEE, created_by: actor.id }).select('*').single();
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
  if (method === 'GET' && !parts[2]) {
    let query = db.from('corporate_change_requests').select('*, businesses(name, country, city)').order('created_at', { ascending: false }).limit(100);
    if (!scope.global) query = query.in('country', scope.countries.length ? scope.countries : ['--']);
    const rows = await q(query) as Row[];
    const pay = await paymentStatuses(ctx, rows);
    return { items: rows.map(r => ({ ...toChange(r, pay, true), businessName: r.businesses?.name ?? '', country: r.country, registryFeeReference: r.registry_fee_reference ?? null })) };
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
    return save({ status: 'QUOTED', registry_fee: fee, registry_fee_reference: reference, registry_fee_document_id: documentId, registry_fee_recorded_by: actor.id, registry_fee_recorded_at: new Date().toISOString() }, 'CORPORATE_CHANGE_QUOTED',
      ['Ton devis de modification est prêt', `Honoraires Sankofa ${MODIFICATION_FEE.toLocaleString('fr-FR')} FCFA + frais du tribunal ${fee.toLocaleString('fr-FR')} FCFA (à régler au tribunal).`]);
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
    const note = text(o.note, 'Note de vérification', 300);
    const type = r.change_type as ChangeType;
    const answers = r.answers as ChangeAnswers;
    let beforeSeat: string | null = null;
    if (type === 'SIEGE') {
      const last = await q(db.from('corporate_events').select('after_value').eq('business_id', r.business_id).eq('field', 'seat').order('created_at', { ascending: false }).limit(1).maybeSingle()) as Row | null;
      beforeSeat = last?.after_value ?? null;
    }
    const events = eventsFor(type, answers, beforeSeat);
    // Seul le siège change une colonne de la fiche (ville) ; le gérant est inscrit dans l'historique.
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
