import { commissionState, refundedPayments } from './partnerClientele';
import { readPages } from './pagedRead';
import { CLIENT_ONLY_MESSAGE } from './navAccess';
// Engine routes of the partner space (applications, portfolio, batches, marketplace offers, conventions); reached only through createEngine.
import { portfolioCounts } from './partnerAccess';
import { acceptanceSlotError, canAccept } from './appointments';
import { bookingFee } from './payments';
import { serviceError, MAX_SERVICES_PER_PARTNER } from './marketplace';
import { countryName, countryPack } from './countries';
import { batchError, INVITE_DAYS, itemStage, ITEM_STAGE_LABEL, type BatchInput } from './partnerBatch';
import { FEATURES } from './featureFlags';
import { CONVENTION_REQUIRED_MESSAGE } from './partnerCoverage';
import { notifyUsers } from './notify.server';
import { CI_ONLY_MESSAGE, CI_ONLY_PROFESSIONS, NOT_CI_MESSAGE, NOT_CI_PROFESSIONS } from './partnerProfessions';
import { sha256Hex as sha } from './hash';
import { canBringClients, clientStage, CLIENT_STAGE_LABEL, HANDOVER_DAYS, type ClientSource } from './partnerClientele';
import { fail, now, object, text, data, toService, toOrder, toAppt, b64decode, b64encode } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { currentPartnerVerification } from './partnerVerification';

export async function partnerRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q, audit, businessesFor, notifyOwners, newToken } = ctx;
  const PROFESSIONS = ['notaire', 'avocat', 'conseiller_juridique', 'cabinet_juridique_fiscal_comptable', 'commissaire_justice', 'expert_comptable', 'cabinet_gestion', 'marketplace', 'courtier_assurance', 'banque', 'agence_voyage', 'fenacci', 'ucci', 'gude_pme', 'cepici', 'administration', 'agence_pme', 'editeur_logiciel', 'services_numeriques', 'prestataire_confiance', 'fintech', 'carte_jeunes'];
  const shape = (r: Row | null) => r ? { id: r.id, profession: r.profession, organization: r.organization, country: r.country, registrationNumber: r.registration_number, phone: r.phone, message: r.message, status: r.status, reviewNote: r.review_note, reviewedAt: r.reviewed_at, createdAt: r.created_at, verification: currentPartnerVerification(r, r.verification) ? { checkedOn: r.verification.checkedOn, recordedAt: r.verification.recordedAt } : null } : null;
  if (parts[1] === 'me' && method === 'GET') return shape(await q(db.from('partner_applications').select('*').eq('user_id', actor.id).maybeSingle()) as Row | null);
  if (parts[1] === 'services' || parts[1] === 'orders') {
    const me = await q(db.from('partner_applications').select('status, profession, country, organization').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (me?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
    if (parts[1] === 'services') {
      if (!parts[2] && method === 'GET') return (await q(db.from('partner_services').select('*').eq('partner_user_id', actor.id).order('created_at', { ascending: false })) as Row[]).map(toService);
      if (!parts[2] && method === 'POST') {
        const o = object(body);
        const err = serviceError({ title: String(o.title ?? ''), description: String(o.description ?? ''), price: Number(o.price), delayDays: Number(o.delayDays) });
        if (err) fail(400, 'INVALID_INPUT', err);
        const count = (await q(db.from('partner_services').select('id').eq('partner_user_id', actor.id).eq('active', true)) as Row[]).length;
        if (count >= MAX_SERVICES_PER_PARTNER) fail(409, 'LIMIT', `Maximum ${MAX_SERVICES_PER_PARTNER} prestations actives.`);
        return toService(await q(db.from('partner_services').insert({ partner_user_id: actor.id, country: me.country, profession: me.profession, title: String(o.title).trim(), description: String(o.description).trim(), price_fcfa: Number(o.price), delay_days: Number(o.delayDays) }).select('*').single()) as Row);
      }
      if (parts[2] && method === 'PATCH') {
        const active = object(body).active;
        if (typeof active !== 'boolean') fail(400, 'INVALID_INPUT', 'Choix invalide.');
        const rows = await q(db.from('partner_services').update({ active, updated_at: now() }).eq('id', parts[2]).eq('partner_user_id', actor.id).select('*')) as Row[];
        if (!rows.length) fail(404, 'NOT_FOUND', 'Prestation introuvable.');
        return toService(rows[0]);
      }
    }
    if (parts[1] === 'orders') {
      if (!parts[2] && method === 'GET') return (await q(db.from('service_orders').select('*, businesses(name, city)').eq('partner_user_id', actor.id).neq('status', 'AWAITING_PAYMENT').order('created_at', { ascending: false }).limit(100)) as Row[]).map(toOrder);
      if (parts[2] && method === 'POST' && (parts[3] === 'accept' || parts[3] === 'deliver')) {
        const from = parts[3] === 'accept' ? 'PAID' : 'ACCEPTED', to = parts[3] === 'accept' ? 'ACCEPTED' : 'DELIVERED';
        const rows = await q(db.from('service_orders').update({ status: to, updated_at: now() }).eq('id', parts[2]).eq('partner_user_id', actor.id).eq('status', from).select('*')) as Row[];
        if (!rows.length) fail(409, 'INVALID_STATE', 'Cette commande ne peut pas passer à cette étape.');
        await audit(rows[0].business_id, to === 'ACCEPTED' ? 'SERVICE_ORDER_ACCEPTED' : 'SERVICE_ORDER_DELIVERED', rows[0].id);
        await notifyOwners(rows[0].business_id, to === 'ACCEPTED' ? 'Commande acceptée' : 'Prestation livrée', `« ${rows[0].title} » : ${to === 'ACCEPTED' ? 'l’expert a accepté ta commande.' : 'l’expert indique avoir livré la prestation.'}`, { type: 'order_update', params: [rows[0].title, to === 'ACCEPTED' ? 'acceptée' : 'livrée'], key: `${rows[0].id}:${to}` });
        return toOrder(rows[0]);
      }
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'travel') {
    const T = await import('./travel');
    const me = await q(db.from('partner_applications').select('status, profession, country, organization').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (!T.isActiveAgency(me)) fail(403, 'FORBIDDEN', 'Réservé aux agences de voyages partenaires validées.');
    const today = new Date().toISOString().slice(0, 10);
    const view = async (rows: Row[]) => {
      const ids = [...new Set(rows.filter(r => r.agency_user_id === actor.id && ['ACCEPTED', 'TICKETED'].includes(r.status)).map(r => r.requested_by as string))];
      const people = ids.length ? await q(db.from('profiles').select('id, name, email, phone').in('id', ids)) as Row[] : [];
      return rows.map(r => { const mine = r.agency_user_id === actor.id && ['ACCEPTED', 'TICKETED'].includes(r.status); const p = mine ? people.find(x => x.id === r.requested_by) : null;
        return { id: r.id, businessName: r.businesses?.name ?? null, businessCity: r.businesses?.city ?? null, origin: r.origin, destination: r.destination, departDate: r.depart_date, returnDate: r.return_date, travelers: r.travelers, cabin: r.cabin, flexible: r.flexible, purpose: r.purpose, status: r.status, quote: r.quote_amount && r.agency_user_id === actor.id ? { amount: Number(r.quote_amount), currency: r.quote_currency, validUntil: r.quote_valid_until, note: r.quote_note } : null, ticketReference: r.ticket_reference, revision: r.revision, createdAt: r.created_at,
          contact: mine ? { travelerNames: r.traveler_names, name: p?.name ?? r.requested_by_name, email: p?.email ?? null, phone: p?.phone ?? null } : null }; });
    };
    if (!parts[2] && method === 'GET') {
      const [open, mine] = await Promise.all([
        q(db.from('travel_requests').select('*, businesses(name, city)').eq('status', 'REQUESTED').eq('country', me!.country).gte('depart_date', today).order('depart_date').limit(50)) as Promise<Row[]>,
        q(db.from('travel_requests').select('*, businesses(name, city)').eq('agency_user_id', actor.id).order('updated_at', { ascending: false }).limit(50)) as Promise<Row[]>,
      ]);
      return { open: await view(open), mine: await view(mine) };
    }
    if (parts[2] && (parts[3] === 'quote' || parts[3] === 'ticket') && method === 'POST') {
      const cur = await q(db.from('travel_requests').select('*').eq('id', parts[2]).maybeSingle()) as Row | null;
      if (!cur) fail(404, 'NOT_FOUND', 'Demande introuvable.');
      const o = object(body);
      if (Number(o.revision) !== cur!.revision) fail(409, 'STALE', 'La demande a changé entre-temps : recharge la page.');
      let patch: Record<string, unknown>;
      if (parts[3] === 'quote') {
        if (!T.canQuote(me, cur!, actor.id)) fail(409, 'NOT_AVAILABLE', 'Cette demande n’est plus disponible pour ton agence.');
        const amount = Number(o.amount), currency = String(o.currency ?? '').toUpperCase();
        const err = T.travelQuoteError({ amount, currency, validUntil: o.validUntil, note: o.note }, today, cur!.depart_date); if (err) fail(400, 'INVALID_INPUT', err);
        patch = { status: 'QUOTED', agency_user_id: actor.id, agency_name: me!.organization, quote_amount: amount, quote_currency: currency, quote_valid_until: o.validUntil, quote_note: o.note ? text(o.note, 'Message', 1000) : null };
      } else {
        if (!T.canTicket(cur!, actor.id)) fail(409, 'INVALID_STATE', 'Le billet ne peut être indiqué qu’après l’acceptation de ton devis.');
        const err = T.ticketReferenceError(o.reference); if (err) fail(400, 'INVALID_INPUT', err);
        patch = { status: 'TICKETED', ticket_reference: String(o.reference).trim().toUpperCase() };
      }
      const rows = await q(db.from('travel_requests').update({ ...patch, revision: cur!.revision + 1, updated_at: now() }).eq('id', cur!.id).eq('revision', cur!.revision).select('*')) as Row[];
      if (!rows.length) fail(409, 'STALE', 'Une autre agence vient de répondre ou la demande a changé.');
      await audit(cur!.business_id, parts[3] === 'quote' ? 'TRAVEL_QUOTED' : 'TRAVEL_TICKETED', cur!.id);
      await notifyOwners(cur!.business_id, parts[3] === 'quote' ? 'Devis de billet reçu' : 'Billet émis', parts[3] === 'quote' ? `${me!.organization} propose ${Number(rows[0].quote_amount).toLocaleString('fr-FR')} ${rows[0].quote_currency} pour ${cur!.origin} → ${cur!.destination}.` : `${me!.organization} a émis ton billet ${cur!.origin} → ${cur!.destination} (référence ${rows[0].ticket_reference}).`);
      return { ok: true };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'appointments') {
    const me = await q(db.from('partner_applications').select('status, profession, country').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (me?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
    if (!parts[2] && method === 'GET') {
      const [open, mine] = await Promise.all([
        q(db.from('expert_appointments').select('*, businesses(name, city)').eq('status', 'REQUESTED').eq('country', me.country).eq('profession', me.profession).order('created_at').limit(50)) as Promise<Row[]>,
        q(db.from('expert_appointments').select('*, businesses(name, city)').eq('partner_user_id', actor.id).order('scheduled_at', { ascending: false }).limit(50)) as Promise<Row[]>,
      ]);
      return { open: open.map(toAppt), mine: mine.map(toAppt) };
    }
    if (parts[2] && method === 'POST') {
      const appt = await q(db.from('expert_appointments').select('*').eq('id', parts[2]).maybeSingle()) as Row | null;
      if (!appt) fail(404, 'NOT_FOUND', 'Rendez-vous introuvable.');
      const o = object(body);
      if (parts[3] === 'accept') {
        if (!canAccept(me, appt)) fail(409, 'NOT_AVAILABLE', 'Cette demande n’est plus disponible pour toi.');
        const slot = String(o.slot ?? '');
        const slotIssue = acceptanceSlotError(slot, appt.preferred_slots as string[], Date.now());
        if (slotIssue) fail(400, 'INVALID_INPUT', slotIssue);
        const fee = o.fee === undefined || o.fee === '' ? null : Number(o.fee);
        if (fee !== null && (!Number.isInteger(fee) || fee < 0 || fee > 100000000)) fail(400, 'INVALID_INPUT', 'Honoraires invalides.');
        const note = o.note ? text(o.note, 'Message', 1000) : null;
        const updated = await q(db.from('expert_appointments').update({ status: 'CONFIRMED', partner_user_id: actor.id, scheduled_at: slot, fee_fcfa: fee, booking_fee_fcfa: bookingFee(fee), partner_note: note, updated_at: now() }).eq('id', appt.id).eq('status', 'REQUESTED').select('id')) as Row[];
        if (!updated.length) fail(409, 'NOT_AVAILABLE', 'Un autre expert vient d’accepter cette demande.');
        await audit(appt.business_id, 'APPOINTMENT_CONFIRMED', appt.id);
        await notifyOwners(appt.business_id, 'Rendez-vous confirmé', `Ton rendez-vous avec un expert est fixé au ${new Date(slot).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })}.`, { type: 'appointment_confirmed', params: [new Date(slot).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan', dateStyle: 'short', timeStyle: 'short' })], key: `${appt.id}:${slot}` });
        return { ok: true };
      }
      if (parts[3] === 'done') {
        if (appt.partner_user_id !== actor.id || appt.status !== 'CONFIRMED') fail(409, 'INVALID_STATE', 'Rendez-vous non confirmé avec toi.');
        await q(db.from('expert_appointments').update({ status: 'DONE', updated_at: now() }).eq('id', appt.id));
        await audit(appt.business_id, 'APPOINTMENT_DONE', appt.id);
        return { ok: true };
      }
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'portfolio' && method === 'GET') {
    const app = await q(db.from('partner_applications').select('status').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (app?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
    const clients = (await businessesFor()).filter(b => b.role === 'ASSISTANT');
    if (!clients.length) return [];
    const ids = clients.map(c => c.id);
    const records: Row[] = [], journal: Row[] = [];
    // Groups of 100 companies, each read page by page: counters never stop at 1000 rows across the portfolio.
    for (let i = 0; i < ids.length; i += 100) {
      const group = ids.slice(i, i + 100);
      records.push(...await readPages((from, to) => q(db.from('records').select('business_id, kind, status').in('business_id', group).in('kind', ['obligations', 'invoices']).order('id').range(from, to)) as Promise<Row[]>));
      journal.push(...await readPages((from, to) => q(db.from('journal').select('business_id, status').in('business_id', group).order('id').range(from, to)) as Promise<Row[]>));
    }
    return clients.map(c => ({ id: c.id, name: c.name, legalForm: c.legalForm, country: c.country, city: c.city, ...portfolioCounts({ records: records.filter(r => r.business_id === c.id), journal: journal.filter(j => j.business_id === c.id) }) }));
  }
  if (parts[1] === 'clientele' || parts[1] === 'handover') {
    // « Apporter des clients »: the partner's link, the clients it brought (first name and journey stage only),
    // its commissions and the companies it created that it can hand over to their owner.
    const me = await q(db.from('partner_applications').select('status, profession, country, organization').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (me?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
    if (!canBringClients(me.profession)) fail(403, 'FORBIDDEN', 'Ton espace passe par le guichet numérique.');
    if (parts[1] === 'handover' && method === 'POST') {
      const businessId = text(object(body).businessId, 'Entreprise', 40);
      const m = await q(db.from('memberships').select('role').eq('business_id', businessId).eq('user_id', actor.id).maybeSingle()) as Row | null;
      if (m?.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Tu ne peux remettre que les entreprises que tu as créées.');
      const token = newToken();
      const expiresAt = new Date(Date.now() + HANDOVER_DAYS * 864e5).toISOString();
      await q(db.from('partner_handovers').upsert({ business_id: businessId, partner_user_id: actor.id, token_hash: await sha(token), expires_at: expiresAt, claimed_by: null, claimed_at: null, created_at: now() }, { onConflict: 'business_id' }));
      await audit(businessId, 'PARTNER_HANDOVER_LINK_CREATED', businessId);
      return { token, expiresAt };
    }
    if (parts[1] !== 'clientele' || method !== 'GET') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const [profile, refs, settings, commissions, owned] = await Promise.all([
      q(db.from('profiles').select('referral_code').eq('id', actor.id).maybeSingle()) as Promise<Row | null>,
      readPages((from, to) => q(db.from('referrals').select('id, referred_id, source, created_at').eq('referrer_id', actor.id).order('created_at', { ascending: false }).order('id').range(from, to)) as Promise<Row[]>),
      q(db.from('partner_commission_settings').select('rate_bp').eq('id', 1).maybeSingle()) as Promise<Row | null>,
      readPages((from, to) => q(db.from('partner_commissions').select('id, client_id, payment_id, product, base_amount, amount, status, paid_at, created_at').eq('partner_id', actor.id).order('created_at', { ascending: false }).order('id').range(from, to)) as Promise<Row[]>),
      q(db.from('memberships').select('business_id, businesses(id, name, country, created_at)').eq('user_id', actor.id).eq('role', 'OWNER')) as Promise<Row[]>,
    ]);
    const refunded = await refundedPayments(db, q, commissions.map(c => c.payment_id as string));
    for (const c of commissions) c.status = commissionState(c.status, refunded.has(c.payment_id));
    const clientIds = refs.map(r => r.referred_id as string);
    const none = ['00000000-0000-0000-0000-000000000000'];
    const people: Row[] = [], ownerships: Row[] = [], forms: Row[] = [], pays: Row[] = [];
    for (let i = 0; i < clientIds.length; i += 100) {
      const group = clientIds.slice(i, i + 100);
      people.push(...await q(db.from('profiles').select('id, name').in('id', group)) as Row[]);
      ownerships.push(...await readPages((from, to) => q(db.from('memberships').select('user_id, business_id').eq('role', 'OWNER').in('user_id', group).order('user_id').order('business_id').range(from, to)) as Promise<Row[]>));
    }
    const bizIds = [...new Set(ownerships.map(o => o.business_id as string))];
    for (let i = 0; i < bizIds.length; i += 100) {
      const group = bizIds.slice(i, i + 100);
      forms.push(...await readPages((from, to) => q(db.from('records').select('business_id, status, updated_at').eq('kind', 'formalizations').in('business_id', group).order('updated_at', { ascending: false }).order('id').range(from, to)) as Promise<Row[]>));
      pays.push(...await readPages((from, to) => q(db.from('payments').select('business_id, product, status, created_at, paid_at').eq('status', 'PAID').in('product', ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE']).in('business_id', group).order('id').range(from, to)) as Promise<Row[]>));
    }
    const latest = new Map<string, string>(); for (const f of forms) if (!latest.has(f.business_id)) latest.set(f.business_id, f.status);
    const firstName = (id: string) => String(people.find(p => p.id === id)?.name ?? '').trim().split(/\s+/)[0] || 'Client';
    const clients = refs.map(r => {
      const biz = ownerships.filter(o => o.user_id === r.referred_id).map(o => ({ formalizationStatus: latest.get(o.business_id) ?? null, payments: pays.filter(p => p.business_id === o.business_id) }));
      const stage = clientStage(biz);
      const mine = commissions.filter(c => c.client_id === r.referred_id && c.status !== 'CANCELLED');
      return { id: r.id, firstName: firstName(r.referred_id), source: (r.source ?? 'LINK') as ClientSource, since: r.created_at, stage, stageLabel: CLIENT_STAGE_LABEL[stage], businesses: biz.length, commission: mine.reduce((a, c) => a + Number(c.amount), 0) };
    });
    const ownedIds = owned.map(o => o.business_id as string);
    const handovers = ownedIds.length ? await q(db.from('partner_handovers').select('business_id, expires_at, claimed_at').in('business_id', ownedIds)) as Row[] : [];
    const sum = (st: string) => commissions.filter(c => c.status === st).reduce((a, c) => a + Number(c.amount), 0);
    return {
      country: me.country, code: profile?.referral_code ?? '', rateBp: Number(settings?.rate_bp ?? 0), clients,
      commissions: { due: sum('DUE'), paid: sum('PAID'), items: commissions.slice(0, 50).map(c => ({ id: c.id, firstName: firstName(c.client_id), product: c.product, base: c.base_amount, amount: c.amount, status: c.status, createdAt: c.created_at, paidAt: c.paid_at })) },
      owned: owned.filter(o => o.businesses).map(o => { const h = handovers.find(x => x.business_id === o.business_id); return { id: o.business_id, name: o.businesses.name, country: o.businesses.country, linkExpiresAt: h && !h.claimed_at ? h.expires_at : null }; }),
    };
  }
  if (parts[1] === 'batches') {
    if (!FEATURES.partner_batch_v51) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const me = await q(db.from('partner_applications').select('status, country, organization').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (me?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
    const ownBatch = async (id: string) => {
      const r = await q(db.from('partner_batches').select('id').eq('id', text(id, 'Lot', 40)).eq('partner_user_id', actor.id).maybeSingle()) as Row | null;
      if (!r) fail(404, 'NOT_FOUND', 'Lot introuvable.');
    };
    if (!parts[2] && method === 'GET') {
      const batches = await q(db.from('partner_batches').select('*').eq('partner_user_id', actor.id).order('created_at', { ascending: false }).limit(50)) as Row[];
      const items = batches.length ? await q(db.from('partner_batch_items').select('id, batch_id, first_name, activity, city, intent, status, expires_at, business_id, created_at').in('batch_id', batches.map(b => b.id))) as Row[] : [];
      const linked = items.map(i => i.business_id).filter(Boolean) as string[];
      // Progress only: the partner never reads the entrepreneur's records or documents.
      const forms = linked.length ? await q(db.from('records').select('business_id, status, updated_at').eq('kind', 'formalizations').in('business_id', linked).order('updated_at', { ascending: false })) as Row[] : [];
      const latest = new Map<string, string>(); for (const f of forms) if (!latest.has(f.business_id)) latest.set(f.business_id, f.status);
      return batches.map(b => {
        const own = items.filter(i => i.batch_id === b.id).map(i => { const stage = itemStage({ status: i.status, expiresAt: i.expires_at, linked: Boolean(i.business_id) }, i.business_id ? latest.get(i.business_id) ?? null : null); return { id: i.id, firstName: i.first_name, activity: i.activity, city: i.city, intent: i.intent, stage, stageLabel: ITEM_STAGE_LABEL[stage] }; });
        const billable = own.filter(i => ['IN_REVIEW', 'DEPOSITED', 'REGISTERED'].includes(i.stage)).length;
        return { id: b.id, label: b.label, country: b.country, billing: b.billing, conventionReference: b.convention_reference, createdAt: b.created_at, items: own, billable };
      });
    }
    if (!parts[2] && method === 'POST') {
      const o = object(body);
      const input = { label: String(o.label ?? ''), billing: o.billing, conventionReference: o.conventionReference ? String(o.conventionReference) : undefined, items: Array.isArray(o.items) ? o.items : [] } as BatchInput;
      const err = batchError(input);
      if (err) fail(400, 'INVALID_INPUT', err);
      const recent = await q(db.from('partner_batches').select('id').eq('partner_user_id', actor.id).gte('created_at', new Date(Date.now() - 864e5).toISOString())) as Row[];
      if (recent.length >= 10) fail(429, 'RATE_LIMITED', 'Limite de 10 lots par jour atteinte.');
      // V6.3 C-01 : a partner pays its clients' fees only under its countersigned agreement.
      if (input.billing === 'PARTNER') {
        const { countersignedPartners } = await import('./partnerCoverage.server');
        if (!(await countersignedPartners(db as never, [actor.id])).has(actor.id)) fail(409, 'CONVENTION_REQUIRED', CONVENTION_REQUIRED_MESSAGE);
      }
      const batch = await q(db.from('partner_batches').insert({ partner_user_id: actor.id, country: me.country, label: input.label.trim(), billing: input.billing, convention_reference: input.billing === 'PARTNER' ? input.conventionReference!.trim() : null }).select('*').single()) as Row;
      const expires = new Date(Date.now() + INVITE_DAYS * 864e5).toISOString();
      const links: { firstName: string; token: string }[] = [];
      const rows = [];
      for (const it of input.items) { const token = newToken(); links.push({ firstName: it.firstName.trim(), token }); rows.push({ batch_id: batch.id, first_name: it.firstName.trim(), activity: it.activity.trim(), city: it.city.trim(), intent: it.intent, mandate_confirmed: true, token_hash: await sha(token), expires_at: expires }); }
      await q(db.from('partner_batch_items').insert(rows));
      return { id: batch.id, links, expiresAt: expires };
    }
    if (parts[2] && parts[3] === 'items' && parts[4] && (parts[5] === 'renew' || parts[5] === 'cancel') && method === 'POST') {
      await ownBatch(parts[2]);
      const itemId = text(parts[4], 'Entrepreneur', 40);
      if (parts[5] === 'cancel') {
        const rows = await q(db.from('partner_batch_items').update({ status: 'CANCELLED' }).eq('id', itemId).eq('batch_id', parts[2]).eq('status', 'INVITED').select('id')) as Row[];
        if (!rows.length) fail(409, 'INVALID_STATE', 'Seule une invitation non acceptée peut être annulée.');
        return { ok: true };
      }
      const token = newToken();
      const rows = await q(db.from('partner_batch_items').update({ token_hash: await sha(token), expires_at: new Date(Date.now() + INVITE_DAYS * 864e5).toISOString() }).eq('id', itemId).eq('batch_id', parts[2]).eq('status', 'INVITED').select('first_name')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'Seule une invitation non acceptée peut être renouvelée.');
      return { firstName: rows[0].first_name, token };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  if (parts[1] === 'contract') {
    // Standard partnership agreement: produced automatically after the application, signed by the partner here.
    const app = await q(db.from('partner_applications').select('*').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (!app) fail(404, 'NOT_FOUND', 'Envoie d’abord ta candidature partenaire.');
    const PC = await import('./partnerContract.server');
    if (!parts[2] && method === 'GET') { const r = await PC.ensureContract(db, app, actor); return { ...PC.summary(r.state, r.contract), defaultSigner: actor.name }; }
    if (parts[2] === 'file' && parts[3] && method === 'GET') {
      const row = await q(db.from('partner_contracts').select('*').eq('id', text(parts[3], 'Convention', 40)).eq('user_id', actor.id).maybeSingle()) as Row | null;
      if (!row) fail(404, 'NOT_FOUND', 'Convention introuvable.');
      try { return { contentBase64: b64encode(await PC.download(db, row)), mimeType: 'application/pdf', name: `${row.lang === 'en' ? 'SANKOFA ONE Partnership Agreement' : 'Convention de partenariat SANKOFA ONE'} - ${app.organization}${row.kind === 'DRAFT' ? '' : row.kind === 'PARTNER_SIGNED' ? (row.lang === 'en' ? ' - signed' : ' - signée') : (row.lang === 'en' ? ' - signed by both parties' : ' - signée par les deux parties')}.pdf` }; }
      catch (e) { fail(500, (e as Error).message === 'INTEGRITY' ? 'INTEGRITY_ERROR' : 'INTERNAL_ERROR', 'La convention n’est pas disponible.'); }
    }
    if (parts[2] === 'sign' && method === 'POST') {
      const o = object(body);
      if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Coche la case de consentement pour signer.');
      const signerName = text(o.signerName, 'Nom du signataire', 120);
      const sig = o.signaturePng;
      if (typeof sig !== 'string' || sig.length > 700_000 || sig.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(sig)) fail(400, 'INVALID_SIGNATURE', 'Signature manuscrite invalide.');
      const png = b64decode(sig as string);
      if (png.length < 200 || ![137, 80, 78, 71].every((v, i) => png[i] === v)) fail(400, 'INVALID_SIGNATURE', 'Trace ta signature avant de valider.');
      if (app.status === 'REJECTED') fail(409, 'INVALID_STATE', 'Candidature non retenue : modifie-la avant de signer.');
      let state;
      try { state = await PC.signAsPartner(db, app, actor, signerName, png); }
      catch (e) { if ((e as { code?: string }).code === 'INVALID_STATE') fail(409, 'INVALID_STATE', (e as Error).message); throw e; }
      try {
        const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin')) as Row[];
        if (admins.length) await notifyUsers(db, admins.map(a => String(a.user_id)), { title: 'Convention partenaire signée', body: `${app.organization} (${countryName(app.country)}) a signé sa convention : vérifie l’agrément puis active l’accès.` });
      } catch (e) { console.error('partner contract notify', (e as Error).message); }
      const r = await PC.ensureContract(db, app, actor);
      return PC.summary(state, r.contract);
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  // Same checks for a real application and for the test run (the test run never writes anything).
  const applicationFields = (input: unknown) => {
    const b = object(input);
    const profession = String(b.profession ?? '');
    if (!PROFESSIONS.includes(profession)) fail(400, 'INVALID_INPUT', 'Profession non prise en charge.');
    const country = String(b.country ?? '').toUpperCase();
    if (!countryPack(country)) fail(400, 'INVALID_INPUT', 'Pays invalide.');
    if (CI_ONLY_PROFESSIONS.includes(profession) && country !== 'CI') fail(400, 'INVALID_INPUT', CI_ONLY_MESSAGE);
    if (NOT_CI_PROFESSIONS.includes(profession) && country === 'CI') fail(400, 'INVALID_INPUT', NOT_CI_MESSAGE);
    return { profession, country, organization: text(b.organization, 'Cabinet ou entreprise', 160), registration_number: text(b.registrationNumber, 'Numéro d’inscription ou d’agrément', 80), phone: text(b.phone, 'Téléphone', 30), message: b.message ? text(b.message, 'Message', 1000, false) : null };
  };
  if (parts[1] === 'apply' && method === 'POST') {
    const fields = applicationFields(body);
    const existing = await q(db.from('partner_applications').select('status').eq('user_id', actor.id).maybeSingle()) as Row | null;
    if (existing?.status === 'APPROVED') fail(409, 'ALREADY_APPROVED', 'Ton accès partenaire est déjà actif.');
    // Owner rule (23 déc. 2026): a client account (it already has a company) never opens a partner file; the team is exempt.
    if (!existing && !(await ctx.actorIsAdmin())) {
      const mine = await q(db.from('memberships').select('business_id').eq('user_id', actor.id).limit(1)) as Row[];
      if (mine.length) fail(403, 'CLIENT_ACCOUNT', CLIENT_ONLY_MESSAGE);
    }
    const row = { user_id: actor.id, ...fields, status: 'PENDING', review_note: null, reviewed_by: null, reviewed_at: null, verification: null, updated_at: now() };
    const saved = await q(db.from('partner_applications').upsert(row, { onConflict: 'user_id' }).select('*').single()) as Row;
    // The partnership agreement is produced right away; the partner space retries if this step fails.
    try { const { ensureContract } = await import('./partnerContract.server'); await ensureContract(db, saved, actor); }
    catch (e) { console.error('partner contract', (e as Error).message); }
    return shape(saved);
  }
  if (parts[1] === 'apply-test' && method === 'POST') {
    // Test mode (Legalis Africa team only): runs every check of a real application and builds the agreement
    // in memory, marked « MODE TEST », without saving an application, a file, a notification or an audit row.
    const { data: isAdmin, error: isAdminErr } = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' });
    // Unreadable role: stop instead of treating an admin as a client (or the reverse).
    if (isAdminErr) throw new Error(`role check ${isAdminErr.code}`);
    if (!isAdmin) fail(403, 'FORBIDDEN', 'Le mode test est réservé à l’équipe Legalis Africa.');
    const fields = applicationFields(body);
    const PC = await import('./partnerContract.server');
    const contract = PC.contractFor({ id: 'test', user_id: actor.id, status: 'PENDING', ...fields }, actor);
    const pdf = await PC.markAsTest(await PC.renderContractPdf(contract, new Date()));
    return {
      saved: false,
      application: { profession: fields.profession, organization: fields.organization, country: fields.country, registrationNumber: fields.registration_number, phone: fields.phone, message: fields.message, status: 'PENDING' },
      contract: { title: contract.title, lang: contract.lang, basis: contract.basis, refs: contract.refs, version: contract.version },
      file: { contentBase64: b64encode(pdf), mimeType: 'application/pdf', name: `TEST - ${contract.title} - ${fields.organization}.pdf` },
    };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
