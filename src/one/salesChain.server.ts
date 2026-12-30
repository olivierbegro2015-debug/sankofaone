// Engine routes of the quote → invoice → carnet chain (rules in salesChain.ts); reached only through recordRoutes.
import { carnetRoutes, loadCarnetOps, loadCarnetStock, loadCreditReductions } from './carnet.server';
import { businessDay } from './businessDay';
import { fail, now, object, toRecord, validateData } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { invoiceAmount } from './insights';
import { invoiceReference } from './invoiceNumber';
import { INVOICE_CLIENT_FIELDS, convertError, invoiceCarnetDue, invoiceCarnetError, invoiceCarnetLink, quoteConverted } from './salesChain';
import type { Business, RecordItem } from './types';

/** An invoice paid through the carnet must not be shown as unpaid: what is still owed there travels with the record. */
export async function withCarnetDue(ctx: Pick<EngineContext, 'db' | 'q'>, businessId: string, records: RecordItem[]): Promise<RecordItem[]> {
  if (!records.some(r => r.kind === 'invoices' && (r.status === 'APPROVED' || r.status === 'PAID'))) return records;
  const linked = await ctx.q(ctx.db.from('carnet_ops').select('id').eq('business_id', businessId).like('client_ref', 'inv-%').limit(1)) as Row[] | null;
  if (!linked?.length) return records;
  const ops = await loadCarnetOps(ctx, businessId);
  const due = invoiceCarnetDue(ops, await loadCreditReductions(ctx, businessId, ops));
  return records.map(r => r.kind === 'invoices' && due.has(r.id) ? { ...r, carnetDue: due.get(r.id) as number } : r);
}

export async function salesChainRoutes(ctx: EngineContext, business: Business, method: string, id: string, action: string, body: unknown, requirePlan: (key: string) => Promise<void>): Promise<unknown> {
  const { db, q, audit, auditMany, findRecord, owner } = ctx;
  const bid = business.id;
  await requirePlan('invoices');
  const record = await findRecord(bid, 'invoices', id);

  if (action === 'convert' && method === 'POST') {
    // An interrupted conversion (quote marked, invoice not written) resumes with the same invoice id; a finished one is refused.
    let invoiceId = quoteConverted(record.data) ? String(record.data['convertedTo']) : '';
    if (invoiceId) {
      const done = await q(db.from('records').select('id').eq('id', invoiceId).eq('business_id', bid).maybeSingle());
      if (done) fail(409, 'ALREADY_CONVERTED', convertError(record) ?? 'Ce devis est déjà transformé en facture.');
    } else {
      const refused = convertError(record); if (refused) fail(409, 'INVALID_QUOTE', refused);
      invoiceId = crypto.randomUUID();
      // The mark is taken first, on the revision just read: of two simultaneous requests only one goes on.
      const marked = await q(db.from('records').update({ data: { ...record.data, convertedTo: invoiceId, acceptedAt: now() }, updated_at: now() }).eq('id', record.id).eq('business_id', bid).eq('status', 'DRAFT').eq('revision', record.revision).select('id').maybeSingle());
      if (!marked) fail(409, 'CONCURRENT_UPDATE', 'Ce devis a changé. Actualise avant de réessayer.');
    }
    // Tout ce que le client a écrit sur le devis suit la facture (contacts, FNE) ; les champs propres au devis restent.
    const carried = Object.fromEntries(INVOICE_CLIENT_FIELDS.filter(k => !['docType', 'validUntil', 'creditFor'].includes(k) && record.data[k] !== undefined && record.data[k] !== '').map(k => [k, record.data[k]]));
    const fields = validateData('invoices', carried, undefined, business.country);
    const year = new Date().getUTCFullYear();
    const { data: n, error } = await db.rpc('next_invoice_number', { _business: bid, _year: year });
    if (error || typeof n !== 'number') fail(500, 'INVOICE_NUMBER', 'Numéro de facture indisponible, réessaie.');
    const reference = invoiceReference(year, n as number);
    const at = now();
    const inserted = await db.from('records').insert({ id: invoiceId, business_id: bid, kind: 'invoices', title: record.title, status: 'DRAFT', data: { ...fields, reference, quoteId: record.id, quoteReference: String(record.data['reference'] ?? '') }, created_at: at, updated_at: at }).select('*').single();
    if (inserted.error?.code === '23505') fail(409, 'ALREADY_CONVERTED', 'Ce devis est déjà transformé en facture.');
    const invoice = toRecord(await q(Promise.resolve(inserted)) as Row);
    const fresh = await findRecord(bid, 'invoices', record.id);
    const quoteRow = await q(db.from('records').update({ data: { ...fresh.data, convertedReference: reference }, updated_at: now() }).eq('id', record.id).eq('business_id', bid).select('*').maybeSingle()) as Row | null;
    await auditMany(bid, [{ action: 'QUOTE_CONVERTED', targetId: record.id }, { action: 'INVOICES_CREATED', targetId: invoiceId }]);
    return { quote: quoteRow ? toRecord(quoteRow) : fresh, invoice };
  }

  if (action === 'carnet') {
    const refs = await q(db.from('carnet_ops').select('id, client_ref, kind, cancels_id, op_date').eq('business_id', bid).like('client_ref', `inv-${record.id}%`)) as Row[];
    const ids = refs.map(r => r.id as string);
    const cancels = ids.length ? await q(db.from('carnet_ops').select('id, client_ref, kind, cancels_id').eq('business_id', bid).eq('kind', 'CANCEL').in('cancels_id', ids)) as Row[] : [];
    const link = invoiceCarnetLink([...refs, ...cancels].map(r => ({ id: r.id, clientRef: r.client_ref, kind: r.kind, cancelsId: r.cancels_id })), record.id);
    const credits = await q(db.from('records').select('data, status').eq('business_id', bid).eq('kind', 'invoices').eq('data->>creditFor', record.id)) as Row[];
    const net = invoiceAmount(record as RecordItem) - credits.filter(c => c.status === 'APPROVED' || c.status === 'PAID').reduce((s, c) => s + Number(c.data?.amount ?? 0), 0);
    const opDate = link.active ? String(refs.find(r => r.id === link.active?.id)?.op_date ?? '') : null;
    if (method === 'GET') return { stock: business.role === 'OWNER' ? await loadCarnetStock(ctx, bid) : [], linked: Boolean(link.active), opDate, cancelledBefore: link.attempts > 0 && !link.active, amount: net, canLink: business.role === 'OWNER' && invoiceCarnetError(record, net, link) === null };
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    owner(business);
    const refused = invoiceCarnetError(record, net, link); if (refused) fail(409, 'INVALID_STATE', refused);
    const o = object(body);
    const rec = o.received && typeof o.received === 'object' && !Array.isArray(o.received) ? o.received as Record<string, unknown> : {};
    // The amount, the customer and the reference come from the invoice; the owner only says what was received, and how.
    const input = {
      ...(typeof o.stockId === 'string' && o.stockId ? { stockId: o.stockId, stockQuantity: o.stockQuantity } : {}),
      clientRef: link.nextRef, kind: 'SALE', opDate: businessDay(business.country), amount: net,
      received: { CASH: rec['CASH'] ?? 0, MOBILE: rec['MOBILE'] ?? 0, BANK: rec['BANK'] ?? 0 },
      customer: String(record.data['client'] ?? '').slice(0, 120), label: `Facture ${String(record.data['reference'] ?? '')}`.trim().slice(0, 200),
      ...(typeof o.dueDate === 'string' && o.dueDate ? { dueDate: o.dueDate } : {}),
    };
    const written = await carnetRoutes(ctx, business, 'POST', ['businesses', bid, 'carnet'], input) as { op?: { id: string; opDate: string; stockWarning?: boolean; stockAfter?: number | null }; replayed?: boolean };
    if (!written.replayed) await audit(bid, 'INVOICE_WRITTEN_IN_CARNET', record.id);
    return { stockWarning: written.op?.stockWarning === true, stockAfter: written.op?.stockAfter ?? null, linked: true, opDate: written.op?.opDate ?? input.opDate, cancelledBefore: false, amount: net, canLink: false };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

