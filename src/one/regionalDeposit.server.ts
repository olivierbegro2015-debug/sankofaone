// Lot 5 : dépôt physique en région (Côte d'Ivoire). Toujours appelé à travers le moteur (rôle, pays et dirigeant vérifiés).
// Vente ouverte par défaut (Olivier, 30 déc. ; interrupteur regional_deposit_sales pour la couper). Un devis ne part
// que si une voie de dépôt visée et un correspondant validé existent dans la ville.
import { fail, object, now } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import type { Business } from './types';
import { foldCity } from './authorityRouting';
import { seatCity } from './seatPlan';
import { REGIONAL_PACKS, type RegionalPack } from './payments';
import { ENTREPRENANT_ORIGIN } from './entrepreneurStatus';
import {
  amendmentTotal, custodyNext, isRegional, missionDoneError, missionError, missionsAllowed, quoteError, quoteTotals, sendEligibility,
  type CustodyAction, type Line, type MissionKind, type QuoteInput, type QuoteStatus,
} from './regionalDeposit';

type Scope = { global: boolean; countries: string[] };
const UUID = /^[0-9a-f-]{36}$/i;
const id = (v: unknown, label: string) => { if (typeof v !== 'string' || !UUID.test(v)) fail(400, 'INVALID_INPUT', `${label} inconnu.`); return v as string; };
const str = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const lines = (v: unknown): Line[] => Array.isArray(v) ? v.slice(0, 11).map(l => ({ label: str(l?.label, 121), amount: l?.amount === null || l?.amount === '' || l?.amount === undefined ? null : Number(l.amount) })) : [];
const today = () => new Date().toISOString().slice(0, 10);

async function salesOpen(ctx: EngineContext) { const { switchOn } = await import('./switches.server'); return switchOn(ctx.db, 'regional_deposit_sales'); }

/** Ville du siège, voie visée et correspondants validés pour un dossier. */
async function dossierContext(ctx: EngineContext, recordId: string) {
  const { db, q } = ctx;
  const rec = await q(db.from('records').select('id, business_id, kind, data, businesses(country, city)').eq('id', recordId).eq('kind', 'formalizations').maybeSingle()) as Row | null;
  if (!rec) fail(404, 'NOT_FOUND', 'Dossier introuvable.');
  const data = (rec!.data ?? {}) as Record<string, unknown>;
  const country = String(rec!.businesses?.country ?? '');
  const cityLabel = seatCity(typeof data['seatCommune'] === 'string' ? data['seatCommune'] : undefined, rec!.businesses?.city ?? undefined) ?? '';
  const city = foldCity(cityLabel);
  const entreprenant = data['origin'] === ENTREPRENANT_ORIGIN;
  const [circuits, correspondents] = await Promise.all([
    city ? q(db.from('authority_circuits').select('id, review_before, procedures').eq('country', 'CI').eq('city', city).eq('status', 'AVAILABLE_VALIDATED').not('validated_at', 'is', null)) as Promise<Row[]> : Promise.resolve([] as Row[]),
    city ? q(db.from('regional_correspondents').select('*').eq('city', city).eq('status', 'VALIDATED')) as Promise<Row[]> : Promise.resolve([] as Row[]),
  ]);
  const circuitValidated = circuits.some(c => (!c.review_before || String(c.review_before) >= today()) && (c.procedures ?? []).includes('CREATION'));
  return { rec: rec!, businessId: String(rec!.business_id), country, cityLabel, city, entreprenant, regional: isRegional(country, cityLabel, entreprenant), circuitValidated, correspondents };
}

const toQuote = (r: Row) => ({
  id: r.id, kind: r.kind, parentId: r.parent_id, pack: r.pack as RegionalPack | null, extraTrips: Number(r.extra_trips), base: Number(r.base_fcfa), supplement: Number(r.supplement_fcfa), extra: Number(r.extra_fcfa),
  sankofaTotal: Number(r.sankofa_total_fcfa), disbursements: r.disbursements ?? [], officialFees: r.official_fees ?? [], city: r.city, status: r.status as QuoteStatus,
  sentAt: r.sent_at, decidedAt: r.decided_at, revision: Number(r.revision), createdAt: r.created_at,
});
const toMission = (r: Row) => ({ id: r.id, quoteId: r.quote_id, kind: r.kind as MissionKind, correspondentId: r.correspondent_id, capFcfa: Number(r.cap_fcfa), spentFcfa: r.spent_fcfa === null ? null : Number(r.spent_fcfa), status: r.status, proofReference: r.proof_reference, doneAt: r.done_at, revision: Number(r.revision) });
const toCorrespondent = (r: Row) => ({ id: r.id, city: r.city, cityLabel: r.city_label, name: r.name, phone: r.phone, note: r.note, status: r.status, validatedAt: r.validated_at, revision: Number(r.revision) });

export async function adminRegionalRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  if (!scope.global && !scope.countries.includes('CI')) fail(403, 'FORBIDDEN', 'Le dépôt en région concerne la Côte d’Ivoire.');
  const log = (o: { recordId?: string | null; businessId?: string | null; entity: 'QUOTE' | 'MISSION' | 'CUSTODY' | 'CORRESPONDENT'; entityId?: string | null; action: string; payload?: unknown }) =>
    q(db.from('regional_deposit_events').insert({ record_id: o.recordId ?? null, business_id: o.businessId ?? null, entity: o.entity, entity_id: o.entityId ?? null, action: o.action, actor_id: actor.id, payload: o.payload ?? {} }));
  const rev = (b: unknown) => { const r = Number(object(b).revision); if (!Number.isInteger(r) || r < 1) fail(400, 'INVALID_INPUT', 'Version manquante.'); return r; };
  const update = async (table: string, rowId: string, revision: number, patch: Record<string, unknown>) => {
    const rows = await q(db.from(table).update({ ...patch, revision: revision + 1, updated_at: now() }).eq('id', rowId).eq('revision', revision).select('*')) as Row[];
    if (!rows.length) fail(409, 'STALE', 'Cet élément a changé entre-temps. Recharge.');
    return rows[0]!;
  };
  const [, area, a, b] = parts; // admin / regional-deposit / …

  // Correspondants par ville : un admin CI propose ; seule l'administration globale valide ou suspend.
  if (area === 'regional-deposit' && a === 'correspondents') {
    if (method === 'GET' && !b) return { global: scope.global, items: (await q(db.from('regional_correspondents').select('*').order('city').limit(500)) as Row[]).map(toCorrespondent) };
    if (method === 'POST' && !b) {
      const o = object(body);
      const cityLabel = str(o.cityLabel, 80), name = str(o.name, 160), phone = str(o.phone, 40), note = str(o.note, 500);
      if (foldCity(cityLabel).length < 2 || name.length < 2) fail(400, 'INVALID_INPUT', 'Indique la ville et le nom du correspondant.');
      const row = await q(db.from('regional_correspondents').insert({ city: foldCity(cityLabel), city_label: cityLabel, name, phone, note, created_by: actor.id }).select('*').single()) as Row;
      await log({ entity: 'CORRESPONDENT', entityId: row.id, action: 'PROPOSED', payload: { city: row.city, name } });
      return toCorrespondent(row);
    }
    if (method === 'POST' && b && (parts[4] === 'validate' || parts[4] === 'suspend')) {
      if (!scope.global) fail(403, 'FORBIDDEN', 'Seule l’administration globale valide un correspondant.');
      const row = await update('regional_correspondents', id(b, 'Correspondant'), rev(body), parts[4] === 'validate' ? { status: 'VALIDATED', validated_by: actor.id, validated_at: now() } : { status: 'SUSPENDED' });
      await log({ entity: 'CORRESPONDENT', entityId: row.id, action: parts[4] === 'validate' ? 'VALIDATED' : 'SUSPENDED' });
      return toCorrespondent(row);
    }
  }

  // Un dossier : état, devis, missions et garde des originaux.
  if (area === 'regional-deposit' && a === 'records' && b) {
    const recordId = id(b, 'Dossier');
    const c = await dossierContext(ctx, recordId);
    if (c.country !== 'CI') fail(400, 'INVALID_INPUT', 'Le dépôt en région concerne la Côte d’Ivoire.');
    const sub = parts[4];
    const quotes = async () => (await q(db.from('regional_deposit_quotes').select('*').eq('record_id', recordId).order('created_at')) as Row[]);
    if (method === 'GET' && !sub) {
      const [qs, ms, events, open] = await Promise.all([
        quotes(), q(db.from('regional_missions').select('*').eq('record_id', recordId).order('created_at')) as Promise<Row[]>,
        q(db.from('regional_deposit_events').select('entity, action, payload, created_at, actor_id').eq('record_id', recordId).order('created_at', { ascending: false }).limit(100)) as Promise<Row[]>,
        salesOpen(ctx),
      ]);
      const custody = events.filter(e => e.entity === 'CUSTODY');
      const last = (custody[0]?.action ?? null) as CustodyAction | null;
      return {
        city: c.cityLabel, regional: c.regional, entreprenant: c.entreprenant, salesOpen: open, circuitValidated: c.circuitValidated,
        correspondents: c.correspondents.map(toCorrespondent),
        eligibility: sendEligibility({ salesOpen: open, regional: c.regional, circuitValidated: c.circuitValidated, correspondentValidated: c.correspondents.length > 0 }),
        quotes: qs.map(toQuote), missions: ms.map(toMission), custodyNext: custodyNext(last),
        journal: events.map(e => ({ entity: e.entity, action: e.action, payload: e.payload ?? {}, at: e.created_at, mine: e.actor_id === actor.id })),
      };
    }
    if (method === 'POST' && sub === 'quotes') {
      if (!c.regional) fail(400, 'NOT_REGIONAL', 'Ce dossier n’est pas un dépôt en région (siège à Abidjan ou entreprenant).');
      const o = object(body);
      const input: QuoteInput = { pack: str(o.pack, 2) as RegionalPack, disbursements: lines(o.disbursements), officialFees: lines(o.officialFees) };
      const err = quoteError(input); if (err) fail(400, 'INVALID_INPUT', err);
      const t = quoteTotals(input);
      const correspondentId = typeof o.correspondentId === 'string' && c.correspondents.some(x => x.id === o.correspondentId) ? o.correspondentId : null;
      const { data: row, error } = await db.from('regional_deposit_quotes').insert({
        business_id: c.businessId, record_id: recordId, kind: 'QUOTE', pack: input.pack, base_fcfa: t.base, supplement_fcfa: t.supplement, extra_fcfa: 0, sankofa_total_fcfa: t.sankofaTotal,
        disbursements: input.disbursements, official_fees: input.officialFees, city: c.city, correspondent_id: correspondentId, created_by: actor.id,
      }).select('*').single();
      if (error) { if (error.code === '23505') fail(409, 'ONE_SUPPLEMENT', 'Un seul supplément par dossier : annule d’abord le devis en cours.'); console.error('regional quote', error.message); fail(500, 'INTERNAL_ERROR', 'Réessaie plus tard.'); }
      await log({ recordId, businessId: c.businessId, entity: 'QUOTE', entityId: row.id, action: 'QUOTE_DRAFTED', payload: { pack: input.pack, sankofaTotal: t.sankofaTotal } });
      return toQuote(row);
    }
    if (method === 'POST' && sub === 'missions') {
      const o = object(body);
      const qs = await quotes();
      const quote = qs.find(x => x.kind === 'QUOTE' && x.status === 'ACCEPTED');
      const extra = qs.filter(x => x.kind === 'AMENDMENT' && x.status === 'ACCEPTED' && x.parent_id === quote?.id).reduce((s, x) => s + Number(x.extra_trips), 0);
      const planned = (await q(db.from('regional_missions').select('id').eq('record_id', recordId).neq('status', 'CANCELLED')) as Row[]).length;
      const kind = (['DEPOT', 'RETRAIT', 'COMPLEMENT'].includes(String(o.kind)) ? o.kind : '') as MissionKind;
      if (!kind) fail(400, 'INVALID_INPUT', 'Choisis dépôt, retrait ou complément.');
      const correspondentId = typeof o.correspondentId === 'string' ? o.correspondentId : '';
      const capFcfa = Number(o.capFcfa);
      const err = missionError({ quoteStatus: (quote?.status ?? 'DRAFT') as QuoteStatus, planned, allowed: quote ? missionsAllowed(quote.pack as RegionalPack, extra) : 0, capFcfa, correspondentValidated: c.correspondents.some(x => x.id === correspondentId) });
      if (err) fail(400, 'INVALID_INPUT', err);
      const row = await q(db.from('regional_missions').insert({ quote_id: quote!.id, record_id: recordId, business_id: c.businessId, kind, correspondent_id: correspondentId, cap_fcfa: capFcfa, created_by: actor.id }).select('*').single()) as Row;
      await log({ recordId, businessId: c.businessId, entity: 'MISSION', entityId: row.id, action: 'MISSION_ORDERED', payload: { kind, capFcfa } });
      return toMission(row);
    }
    if (method === 'POST' && sub === 'custody') {
      const o = object(body);
      const action = String(o.action) as CustodyAction;
      const holder = str(o.holder, 160), items = str(o.items, 500);
      const last = ((await q(db.from('regional_deposit_events').select('action').eq('record_id', recordId).eq('entity', 'CUSTODY').order('created_at', { ascending: false }).limit(1)) as Row[])[0]?.action ?? null) as CustodyAction | null;
      if (!custodyNext(last).includes(action)) fail(409, 'INVALID_STATE', 'Cette étape ne suit pas la précédente dans la garde des originaux.');
      if (holder.length < 2 || items.length < 2) fail(400, 'INVALID_INPUT', 'Indique qui détient les originaux et la liste des pièces.');
      await log({ recordId, businessId: c.businessId, entity: 'CUSTODY', action, payload: { holder, items } });
      return { ok: true };
    }
  }

  // Devis : envoi (vente ouverte seulement), annulation, avenant de déplacements en plus.
  if (area === 'regional-deposit' && a === 'quotes' && b && method === 'POST') {
    const row = await q(db.from('regional_deposit_quotes').select('*').eq('id', id(b, 'Devis')).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Devis introuvable.');
    const c = await dossierContext(ctx, String(row!.record_id));
    const action = parts[4];
    if (action === 'send') {
      if (row!.status !== 'DRAFT') fail(409, 'INVALID_STATE', 'Seul un brouillon peut être envoyé.');
      const e = sendEligibility({ salesOpen: await salesOpen(ctx), regional: c.regional, circuitValidated: c.circuitValidated, correspondentValidated: c.correspondents.length > 0 });
      if (!e.ok) fail(409, 'NOT_ELIGIBLE', e.reasons.join(' '));
      const up = await update('regional_deposit_quotes', row!.id, rev(body), { status: 'SENT', sent_at: now() });
      await log({ recordId: up.record_id, businessId: up.business_id, entity: 'QUOTE', entityId: up.id, action: 'QUOTE_SENT' });
      try { await ctx.notifyOwners(up.business_id, 'Devis de dépôt en région', 'Un devis de dépôt en région t’attend dans le suivi de ton dossier. Rien n’est payé tant que tu ne l’as pas accepté.'); } catch (err) { console.error('regional notify', err); }
      return toQuote(up);
    }
    if (action === 'cancel') {
      if (!['DRAFT', 'SENT'].includes(row!.status)) fail(409, 'INVALID_STATE', 'Un devis accepté ou refusé ne s’annule pas ici.');
      const up = await update('regional_deposit_quotes', row!.id, rev(body), { status: 'CANCELLED' });
      await log({ recordId: up.record_id, businessId: up.business_id, entity: 'QUOTE', entityId: up.id, action: 'QUOTE_CANCELLED' });
      return toQuote(up);
    }
    if (action === 'amendments') {
      if (row!.kind !== 'QUOTE' || row!.status !== 'ACCEPTED') fail(409, 'INVALID_STATE', 'Un avenant suit un devis accepté.');
      const trips = Number(object(body).extraTrips);
      if (!Number.isInteger(trips) || trips < 1 || trips > 10) fail(400, 'INVALID_INPUT', 'Entre 1 et 10 déplacements en plus.');
      const amount = amendmentTotal(trips);
      const ins = await q(db.from('regional_deposit_quotes').insert({ business_id: row!.business_id, record_id: row!.record_id, kind: 'AMENDMENT', parent_id: row!.id, extra_trips: trips, extra_fcfa: amount, sankofa_total_fcfa: amount, city: row!.city, created_by: actor.id }).select('*').single()) as Row;
      await log({ recordId: ins.record_id, businessId: ins.business_id, entity: 'QUOTE', entityId: ins.id, action: 'AMENDMENT_DRAFTED', payload: { extraTrips: trips, amount } });
      return toQuote(ins);
    }
  }

  // Missions : terminée avec la référence du reçu et la dépense réelle (plafonnée), ou annulée.
  if (area === 'regional-deposit' && a === 'missions' && b && method === 'POST') {
    const row = await q(db.from('regional_missions').select('*').eq('id', id(b, 'Mission')).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Mission introuvable.');
    if (row!.status !== 'PLANNED') fail(409, 'INVALID_STATE', 'Cette mission est déjà close.');
    const o = object(body);
    if (parts[4] === 'done') {
      const proof = str(o.proofReference, 160), spent = Number(o.spentFcfa);
      const err = missionDoneError(row!.kind, proof, spent, Number(row!.cap_fcfa)); if (err) fail(400, 'INVALID_INPUT', err);
      const up = await update('regional_missions', row!.id, rev(body), { status: 'DONE', proof_reference: proof, spent_fcfa: spent, done_at: now() });
      await log({ recordId: up.record_id, businessId: up.business_id, entity: 'MISSION', entityId: up.id, action: 'MISSION_DONE', payload: { proofReference: proof, spentFcfa: spent } });
      return toMission(up);
    }
    if (parts[4] === 'cancel') {
      const up = await update('regional_missions', row!.id, rev(body), { status: 'CANCELLED' });
      await log({ recordId: up.record_id, businessId: up.business_id, entity: 'MISSION', entityId: up.id, action: 'MISSION_CANCELLED' });
      return toMission(up);
    }
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Dirigeant : voit ses devis envoyés et les accepte ou refuse, seulement quand la vente est ouverte. */
export async function ownerRegionalRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  const open = await salesOpen(ctx);
  const recordId = id(parts[3], 'Dossier');
  if (method === 'GET' && !parts[4]) {
    if (!open || business.country !== 'CI') return { open: false, quotes: [] };
    const rows = await q(db.from('regional_deposit_quotes').select('*').eq('business_id', business.id).eq('record_id', recordId).in('status', ['SENT', 'ACCEPTED', 'DECLINED']).order('created_at')) as Row[];
    return { open: true, packs: REGIONAL_PACKS, quotes: rows.map(toQuote) };
  }
  if (method === 'POST' && parts[4] === 'quotes' && parts[5] && (parts[6] === 'accept' || parts[6] === 'decline')) {
    if (business.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Seul le dirigeant accepte un devis.');
    if (!open) fail(403, 'FEATURE_OFF', 'Le dépôt en région n’est pas encore ouvert.');
    const o = object(body);
    if (parts[6] === 'accept' && o.consent !== true) fail(400, 'INVALID_INPUT', 'Confirme que tu acceptes ce devis.');
    const r = Number(o.revision);
    const rows = await q(db.from('regional_deposit_quotes').update({ status: parts[6] === 'accept' ? 'ACCEPTED' : 'DECLINED', decided_at: now(), decided_by: actor.id, revision: r + 1, updated_at: now() })
      .eq('id', id(parts[5], 'Devis')).eq('business_id', business.id).eq('record_id', recordId).eq('status', 'SENT').eq('revision', r).select('*')) as Row[];
    if (!rows.length) fail(409, 'STALE', 'Ce devis a changé. Recharge la page.');
    await q(db.from('regional_deposit_events').insert({ record_id: recordId, business_id: business.id, entity: 'QUOTE', entity_id: rows[0]!.id, action: parts[6] === 'accept' ? 'QUOTE_ACCEPTED' : 'QUOTE_DECLINED', actor_id: actor.id, payload: { sankofaTotal: rows[0]!.sankofa_total_fcfa } }));
    return toQuote(rows[0]!);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
