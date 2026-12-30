// Server-only: quote rows are written here after the caller was checked (the table has no client access).
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { OSC_CATEGORIES, type OscCategory } from './osc';
import { QUOTE_VALID_DAYS, isOscForm, oscCategoriesFor, quoteAmountError, quoteExpired, quoteFloor, quoteReference, quoteRequiredForm } from './quotes';

const db = () => supabaseAdmin as unknown as { from: (t: string) => any; rpc: (f: string, a: Record<string, unknown>) => any };
type Row = Record<string, any>;
const RETRY = 'Vérification impossible pour le moment. Rien n’a été payé. Réessaie.';

const toClient = (q: Row, paid: string | null) => ({
  id: String(q['id']), reference: String(q['reference']), kind: String(q['kind']), status: String(q['status']),
  category: q['category'] ? String(q['category']) : null, floor: Number(q['floor_amount']), amount: q['amount'] === null || q['amount'] === undefined ? null : Number(q['amount']),
  scope: q['scope'] ? String(q['scope']) : null, version: Number(q['version']), validUntil: q['valid_until'] ? String(q['valid_until']) : null,
  expired: q['status'] === 'QUOTED' && quoteExpired(q['valid_until'] as string | null), payment: paid, createdAt: String(q['created_at']),
});
export type ClientQuote = ReturnType<typeof toClient>;

async function paymentStatus(rows: Row[]) {
  const tx = rows.map(r => r['payment_transaction']).filter(Boolean) as string[];
  if (!tx.length) return new Map<string, string>();
  const { data, error } = await db().from('payments').select('transaction_id, status').in('transaction_id', tx);
  if (error) throw new Error('quote payments read failed');
  return new Map(((data ?? []) as Row[]).map(p => [String(p['transaction_id']), String(p['status'])]));
}

async function event(quoteId: string, actorId: string | null, action: string, version: number, amount: number | null) {
  const { error } = await db().from('service_quote_events').insert({ quote_id: quoteId, actor_id: actorId, action, version, amount });
  if (error) console.error('quote event', error.message);
}

async function alertTeam(q: Row, label: string) {
  const { alertStaffNow } = await import('./staffAlerts.server');
  await alertStaffNow(supabaseAdmin as never, { key: `quote:${q['id']}`, title: 'Devis demandé', body: `${q['reference']} · ${label}`, country: String(q['country'] ?? 'CI') });
}

export async function createOrgQuote(data: { kind: 'GROUP' | 'INSTITUTION'; requestId: string; contactName: string; contact: string; companies?: string | undefined; users?: string | undefined; sites?: string | undefined; beneficiaries?: string | undefined; perimeter?: string | undefined; payer?: string | undefined; country: string; hp?: string | undefined; elapsedMs: number }) {
  const reference = quoteReference(data.requestId);
  const { looksAutomated } = await import('./antiSpam');
  // A robot gets the same answer as a person; nothing is stored.
  if (looksAutomated({ honeypot: data.hp, elapsedMs: data.elapsedMs })) return { ok: true as const, reference };
  const details = data.kind === 'GROUP' ? { companies: data.companies ?? '', users: data.users ?? '', sites: data.sites ?? '' } : { beneficiaries: data.beneficiaries ?? '', perimeter: data.perimeter ?? '', payer: data.payer ?? '' };
  const ins = await db().from('service_quotes').insert({ reference, kind: data.kind, client_request_id: data.requestId, country: data.country, contact_name: data.contactName, contact: data.contact, details }).select('id, reference, country').single();
  if (ins.error) {
    if (ins.error.code === '23505') return { ok: true as const, reference };
    console.error('org quote', ins.error.message);
    return { ok: false as const, message: 'La demande n’a pas pu être enregistrée. Réessaie.' };
  }
  await event(String(ins.data.id), null, 'REQUESTED', 0, null);
  await alertTeam(ins.data as Row, `${data.kind === 'GROUP' ? 'Groupe' : 'Institution'} · ${data.contactName}`);
  return { ok: true as const, reference };
}

async function ownedBusiness(userId: string, businessId: string) {
  const own = await db().from('memberships').select('business_id').eq('user_id', userId).eq('business_id', businessId).eq('role', 'OWNER').maybeSingle();
  if (own.error) throw new Error(RETRY);
  if (!own.data) throw new Error('Seul le dirigeant de cette entreprise peut demander ou payer un devis.');
  const biz = await db().from('businesses').select('id, name, country, legal_form').eq('id', businessId).maybeSingle();
  if (biz.error || !biz.data) throw new Error(RETRY);
  return biz.data as Row;
}

async function businessRows(businessId: string) {
  const { data, error } = await db().from('service_quotes').select('*').eq('business_id', businessId).order('created_at', { ascending: false }).limit(10);
  if (error) throw new Error('quotes read failed');
  return (data ?? []) as Row[];
}

export async function ownerQuotes(userId: string, businessId: string) {
  const biz = await ownedBusiness(userId, businessId);
  const legalForm = String(biz['legal_form'] ?? '');
  const rows = await businessRows(businessId);
  const pay = await paymentStatus(rows);
  return {
    required: quoteRequiredForm(legalForm), legalForm, country: String(biz['country']), floor: quoteFloor(legalForm),
    categories: oscCategoriesFor(legalForm).map(c => ({ value: c, label: OSC_CATEGORIES[c], floor: quoteFloor(legalForm, c) })),
    quotes: rows.map(r => toClient(r, r['payment_transaction'] ? pay.get(String(r['payment_transaction'])) ?? null : null)),
  };
}

export async function createBusinessQuote(userId: string, data: { businessId: string; requestId: string; category?: string | undefined; note?: string | undefined }) {
  const biz = await ownedBusiness(userId, data.businessId);
  const legalForm = String(biz['legal_form'] ?? '');
  if (!quoteRequiredForm(legalForm)) return { ok: false as const, message: 'Ce type d’entreprise a un prix fixe : aucun devis n’est nécessaire.' };
  // One price per dossier: an open request or quote is shown again instead of a second one.
  const open = (await businessRows(data.businessId)).find(q => q['status'] === 'REQUESTED' || q['status'] === 'QUOTED' && !quoteExpired(q['valid_until'] as string | null));
  if (open) return { ok: true as const, reference: String(open['reference']) };
  const allowed = oscCategoriesFor(legalForm);
  const category = allowed.length ? (data.category && (allowed as string[]).includes(data.category) ? data.category as OscCategory : allowed[0]!) : null;
  const reference = quoteReference(data.requestId);
  const ins = await db().from('service_quotes').insert({ reference, kind: isOscForm(legalForm) ? 'OSC' : 'FORM', user_id: userId, business_id: data.businessId, category, country: String(biz['country']), client_request_id: data.requestId, floor_amount: quoteFloor(legalForm, category), details: data.note ? { note: data.note } : {} }).select('*').single();
  if (ins.error) {
    // Same request sent again, or another tab asked at the same moment: show the request that was stored.
    if (ins.error.code === '23505') {
      const stored = (await businessRows(data.businessId)).find(q => q['status'] === 'REQUESTED' || q['status'] === 'QUOTED');
      return { ok: true as const, reference: stored ? String(stored['reference']) : reference };
    }
    console.error('business quote', ins.error.message);
    return { ok: false as const, message: 'La demande n’a pas pu être enregistrée. Réessaie.' };
  }
  await event(String(ins.data.id), userId, 'REQUESTED', 0, null);
  await alertTeam(ins.data as Row, `${biz['name']} · ${category ? OSC_CATEGORIES[category] : legalForm}`);
  return { ok: true as const, reference };
}

export async function acceptAndPay(userClient: never, userId: string, data: { quoteId: string; version: number }) {
  const found = await db().from('service_quotes').select('*').eq('id', data.quoteId).maybeSingle();
  if (found.error) return { ok: false as const, message: RETRY };
  const q = found.data as Row | null;
  if (!q || !q['business_id']) return { ok: false as const, message: 'Devis introuvable.' };
  await ownedBusiness(userId, String(q['business_id']));
  const { checkoutReadiness, anyProvider, openCheckout, reopenCheckout, NO_PROVIDER_MESSAGE } = await import('./checkout.server');
  const checkout = async () => {
    const ready = await checkoutReadiness(supabaseAdmin as never, userClient, userId);
    const base = (await import('./publicUrl')).paymentBaseUrl();
    if (!anyProvider(ready)) return { error: NO_PROVIDER_MESSAGE };
    if (!base) return { error: 'Le paiement Mobile Money sera activé dès la configuration de l’adresse publique du site.' };
    return { ready, base };
  };
  const label = `Honoraires SANKOFA ONE — devis ${q['reference']}`;
  // A payment already reserved for this quote is resumed first, even if the quote has expired since.
  if (q['payment_transaction']) {
    const status = (await paymentStatus([q])).get(String(q['payment_transaction']));
    if (status === 'PAID') return { ok: false as const, message: 'Les honoraires de ce dossier sont déjà payés.' };
    if (status === 'PENDING') {
      const c = await checkout();
      if ('error' in c) return { ok: false as const, message: c.error! };
      return reopenCheckout(supabaseAdmin as never, c.ready, { transactionId: String(q['payment_transaction']), label, base: c.base, hash: '#settings' });
    }
  }
  if (q['status'] !== 'QUOTED' || Number(q['version']) !== data.version) return { ok: false as const, message: 'Le devis a changé : relis-le avant de payer.' };
  if (quoteExpired(q['valid_until'] as string | null)) return { ok: false as const, message: 'Ce devis a expiré : demande-en un nouveau.' };
  const { partnerCoversFormalization } = await import('./partnerCoverage.server');
  if (await partnerCoversFormalization(supabaseAdmin as never, userId, String(q['business_id']))) return { ok: false as const, message: 'Tes honoraires de formalisation sont pris en charge par ton partenaire : tu n’as rien à payer.' };
  const c = await checkout();
  if ('error' in c) return { ok: false as const, message: c.error! };
  const { ready, base } = c;
  const amount = Number(q['amount']);
  if (q['accepted_version'] !== data.version) {
    const acc = await db().from('service_quotes').update({ accepted_version: data.version, accepted_at: new Date().toISOString() }).eq('id', q['id']).eq('version', data.version).eq('status', 'QUOTED').select('id').maybeSingle();
    if (acc.error || !acc.data) return { ok: false as const, message: 'Le devis a changé : relis-le avant de payer.' };
    await event(String(q['id']), userId, 'ACCEPTED', data.version, amount);
  }
  const transactionId = `SNK${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const { data: reserved, error } = await db().rpc('prepare_quote_payment', { p_user: userId, p_quote: q['id'], p_transaction: transactionId });
  if (error) {
    console.error('quote payment', error.message);
    return { ok: false as const, message: /already paid/.test(error.message) ? 'Les honoraires de ce dossier sont déjà payés.' : /expired/.test(error.message) ? 'Ce devis a expiré : demande-en un nouveau.' : /in progress/.test(error.message) ? 'Un paiement de ce dossier est déjà en cours : ouvre-le depuis le devis concerné.' : 'Paiement impossible pour le moment. Rien n’a été payé. Réessaie.' };
  }
  const r = (reserved ?? {}) as { existing?: boolean; transaction?: string; amount?: number; vatRateBp?: number };
  if (r.existing) return reopenCheckout(supabaseAdmin as never, ready, { transactionId: String(r.transaction), label, base, hash: '#settings' });
  const { MAX_VAT_BP, withVat } = await import('./vat');
  const vatBp = Number(r.vatRateBp ?? 0), due = Number(r.amount);
  if (!Number.isInteger(vatBp) || vatBp < 0 || vatBp > MAX_VAT_BP || due !== withVat(amount, vatBp)) return { ok: false as const, message: 'Paiement impossible pour le moment.' };
  return openCheckout(supabaseAdmin as never, ready, { transactionId, amount: due, label, base, hash: '#settings' });
}

export async function adminQuotes(scope: { global: boolean; countries: string[] }) {
  let query = db().from('service_quotes').select('*, businesses(name, legal_form)').order('created_at', { ascending: false }).limit(100);
  if (!scope.global) query = query.in('country', scope.countries.length ? scope.countries : ['--']);
  const { data, error } = await query;
  if (error) throw new Error('quotes read failed');
  const rows = (data ?? []) as Row[];
  const pay = await paymentStatus(rows);
  const users = rows.map(r => r['user_id']).filter(Boolean) as string[];
  const youth = users.length ? await db().from('youth_card_links').select('user_id').in('user_id', users).eq('status', 'verified') : { data: [], error: null };
  const young = new Set(((youth.data ?? []) as Row[]).map(y => String(y['user_id'])));
  return rows.map(r => ({
    ...toClient(r, r['payment_transaction'] ? pay.get(String(r['payment_transaction'])) ?? null : null),
    country: String(r['country']), business: r['businesses']?.name ? String(r['businesses'].name) : null, legalForm: r['businesses']?.legal_form ? String(r['businesses'].legal_form) : null,
    contactName: r['contact_name'] ? String(r['contact_name']) : null, contact: r['contact'] ? String(r['contact']) : null,
    details: Object.entries((r['details'] ?? {}) as Record<string, unknown>).filter(([, v]) => String(v ?? '') !== '').map(([k, v]) => [k, String(v)] as [string, string]),
    youthCard: r['user_id'] ? young.has(String(r['user_id'])) : false,
  }));
}
export type AdminQuote = Awaited<ReturnType<typeof adminQuotes>>[number];

export async function decide(actorId: string, scope: { global: boolean; countries: string[] }, data: { action: 'quote' | 'reject'; quoteId: string; version: number; amount?: number | undefined; scope: string }) {
  const found = await db().from('service_quotes').select('*').eq('id', data.quoteId).maybeSingle();
  if (found.error) return { ok: false as const, message: 'Lecture impossible. Réessaie.' };
  const q = found.data as Row | null;
  if (!q || (!scope.global && !scope.countries.includes(String(q['country'])))) return { ok: false as const, message: 'Devis introuvable dans tes pays.' };
  if (q['business_id']) {
    // Nobody prices their own company's file.
    const own = await db().from('memberships').select('business_id').eq('user_id', actorId).eq('business_id', q['business_id']).maybeSingle();
    if (own.error) return { ok: false as const, message: 'Lecture impossible. Réessaie.' };
    if (own.data) return { ok: false as const, message: 'Un administrateur ne chiffre pas le devis d’une entreprise dont il est membre.' };
  }
  if (Number(q['version']) !== data.version) return { ok: false as const, message: 'Le devis a changé entre-temps. Recharge la page.' };
  let patch: Record<string, unknown>;
  if (data.action === 'reject') patch = { status: 'REJECTED', scope: data.scope };
  else {
    const wrong = quoteAmountError(Number(data.amount), Number(q['floor_amount']));
    if (wrong) return { ok: false as const, message: wrong };
    const validUntil = new Date(Date.now() + QUOTE_VALID_DAYS * 864e5).toISOString().slice(0, 10);
    // A new version must be accepted again before any payment.
    patch = { status: 'QUOTED', amount: data.amount, scope: data.scope, version: data.version + 1, valid_until: validUntil, quoted_by: actorId, quoted_at: new Date().toISOString(), accepted_version: null, accepted_at: null };
  }
  const up = await db().from('service_quotes').update(patch).eq('id', q['id']).eq('version', data.version).select('*').maybeSingle();
  if (up.error) { console.error('quote decide', up.error.message); return { ok: false as const, message: /payment already prepared/.test(up.error.message) ? 'Un paiement est en cours ou confirmé : le devis ne change plus.' : 'Cette étape n’est pas possible maintenant.' }; }
  if (!up.data) return { ok: false as const, message: 'Le devis a changé entre-temps. Recharge la page.' };
  await event(String(q['id']), actorId, data.action === 'quote' ? 'QUOTED' : 'REJECTED', Number((up.data as Row)['version']), data.action === 'quote' ? Number(data.amount) : null);
  if (q['user_id']) {
    const { notifyUsers } = await import('./notify.server');
    await notifyUsers(supabaseAdmin as never, [String(q['user_id'])], { businessId: q['business_id'] ? String(q['business_id']) : null, title: data.action === 'quote' ? 'Ton devis est prêt' : 'Ta demande de devis', body: data.action === 'quote' ? `Devis ${q['reference']} : ${Number(data.amount).toLocaleString('fr-FR')} FCFA, valable ${QUOTE_VALID_DAYS} jours.` : `Devis ${q['reference']} : ${data.scope}` })
      .catch(e => console.error('quote notify', (e as Error).message));
  }
  return { ok: true as const };
}
