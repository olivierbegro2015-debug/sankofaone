// In-memory database only: no client data or production writes.
import { beforeEach, describe, expect, it } from 'vitest';
import { pieceRequests } from '@/one/pieceRequests';
import { createEngine } from '../one/engine.server';
import { forgetSwitches } from '../one/switches.server';
import { WA_DRAFT_KEY, startNative, type WaDraft } from '../one/whatsappNative';
type Row = Record<string, unknown>;
const businessId = '22222222-2222-4222-8222-222222222222';
const draftId = '11111111-1111-4111-8111-111111111111';
const actor = { id: 'test-client', name: 'Client fictif', email: 'fixture@example.invalid' };
let tables: Record<string, Row[]>;
let failClear = false;
function database(admin = false) {
  return {
    rpc: async (name: string) => ({ data: name === 'next_invoice_number' ? 1 : admin, error: null }),
    from(table: string) {
      let inserted: Row[] | undefined; let patch: Row | undefined; let embed = false;
      const filters: ((row: Row) => boolean)[] = [];
      const run = () => {
        const rows = (tables[table] ??= []);
        if (inserted) { const saved = inserted; inserted = undefined; if (saved.some(row => row['id'] && rows.some(r => r['id'] === row['id']))) return { data: [], error: { code: '23505', message: 'duplicate' } }; rows.push(...saved); return { data: saved, error: null }; }
        const selected = rows.filter(r => filters.every(f => f(r)));
        if (patch) { if (failClear && table === 'whatsapp_contacts') { failClear = false; return { data: [], error: { message: 'simulated clear failure' } }; } selected.forEach(r => Object.assign(r, patch)); }
        return { data: embed ? selected.map(r => ({ ...r, businesses: (tables['businesses'] ?? []).find(b => b['id'] === r['business_id']) })) : selected, error: null };
      };
      const query: any = {
        select: (columns = '') => { embed = columns.includes('businesses('); return query; }, order: () => query, limit: () => query, range: () => query,
        eq: (key: string, value: unknown) => { filters.push(r => key === 'answers' && typeof value === 'string' ? JSON.stringify(r[key]) === value : r[key] === value); return query; },
        neq: (key: string, value: unknown) => { filters.push(r => r[key] !== value); return query; },
        in: (key: string, values: unknown[]) => { filters.push(r => values.includes(r[key])); return query; },
        is: (key: string, value: unknown) => { filters.push(r => (r[key] ?? null) === value); return query; },
        insert: (rows: Row | Row[]) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        update: (value: Row) => { patch = value; return query; },
        single: async () => { const result = run(); return { data: result.data[0] ?? null, error: result.error }; },
        maybeSingle: async () => { const result = run(); return { data: result.data[0] ?? null, error: result.error }; },
        then: (resolve: (v: unknown) => void) => Promise.resolve(run()).then(resolve),
      };
      return query;
    },
  };
}
function stagedDraft(feature = 'invoices'): WaDraft {
  const d = startNative(feature, 'SN', { userId: actor.id, draftId, businesses: [{ id: businessId, name: 'Entreprise fictive', country: 'SN', legalForm: 'SARL', activity: 'Commerce', city: 'Dakar' }] }, Date.now());
  if (!d) throw new Error('Draft missing');
  return { ...d, phase: 'ready', businessId, businessName: 'Entreprise fictive', values: { title: 'Facture fictive', client: 'Client fictif', description: 'Articles', quantity: 3, unitPrice: 1500 } };
}
function setDraft(d: WaDraft) { tables['whatsapp_contacts'] = [{ wa_id: '0000000000', user_id: actor.id, opted_out_at: null, answers: { [WA_DRAFT_KEY]: JSON.stringify(d) } }]; }
beforeEach(() => {
  forgetSwitches(); failClear = false;
  tables = {
    businesses: [{ id: businessId, name: 'Entreprise fictive', country: 'SN', legal_form: 'SARL', activity: 'Commerce', city: 'Dakar' }],
    memberships: [{ user_id: actor.id, business_id: businessId, role: 'OWNER' }],
    records: [{ id: '33333333-3333-4333-8333-333333333333', business_id: businessId, kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' }],
    payments: [{ business_id: businessId, product: 'TPE', status: 'PAID', amount: 5000, created_at: new Date(Date.now() - 86400000).toISOString(), paid_at: new Date(Date.now() - 86400000).toISOString() }],
  };
  setDraft(stagedDraft());
});
describe('Confirmation WhatsApp par le moteur métier existant', () => {
  it('un devis préparé sur WhatsApp et confirmé dans le compte reste un devis, sans numéro de facture', async () => {
    const d = stagedDraft();
    setDraft({ ...d, values: { ...d.values, docType: 'QUOTE', validUntil: '2027-01-15' } });
    const out = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { id: string; status: string; data: Row };
    expect(out).toMatchObject({ id: draftId, status: 'DRAFT', data: { docType: 'QUOTE', validUntil: '2027-01-15', amount: 4500 } });
    expect(String(out.data['reference'])).toMatch(/^DEV-/);
  });
  it('une consultation lit la facture déjà créée sur le Web sans ajouter de dossier métier', async () => {
    tables['records']?.push({ id: '99999999-9999-4999-8999-999999999999', business_id: businessId, kind: 'invoices', title: 'Facture du Web fictive', status: 'DRAFT', data: { amount: 25000 } });
    setDraft({ ...stagedDraft('overview'), values: { readGroup: 'ACTIVITY', readView: 'INVOICES' } });
    const count = tables['records']?.length;
    const result = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { kind: string; rows: { label: string; value: string }[] };
    expect(result.kind).toBe('wa-read'); expect(result.rows).toEqual([{ label: 'Facture du Web fictive', value: 'DRAFT' }]); expect(tables['records']).toHaveLength(count ?? 0);
  });
  it('la lecture du solde reste refusée sans abonnement comme sur le site', async () => {
    setDraft({ ...stagedDraft('overview'), values: { readGroup: 'ACTIVITY', readView: 'CASH' } }); tables['payments'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' });
  });
  it('une lecture privée est refusée après retrait de l’accès à l’entreprise', async () => {
    setDraft({ ...stagedDraft('overview'), values: { readGroup: 'FILES', readView: 'DOCUMENTS' } }); tables['memberships'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 403 });
  });
  it('un produit ne se publie qu’avec accord distinct et reste unique après reprise', async () => {
    setDraft({ ...stagedDraft('products'), values: { name: 'Produit fictif', description: 'Description fictive', price: 1500 } }); const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, sensitiveConfirmed: true })).rejects.toMatchObject({ status: 500 });
    await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, sensitiveConfirmed: true });
    expect(tables['business_products']).toHaveLength(1); expect(tables['business_products']?.[0]?.['price_fcfa']).toBe(1500);
    expect((await engine.handle('GET', `/v2/businesses/${businessId}/products`, {}) as Row[])[0]?.['id']).toBe(draftId);
  });
  it('le rendez-vous garde une seule demande et ne devient jamais confirmé par le chat', async () => {
    setDraft({ ...stagedDraft('experts'), values: { appointmentAction: 'REQUEST', profession: 'avocat', topic: 'Conseil juridique fictif', mode: 'visio', slotCount: '1', slot0: new Date(Date.now() + 86400000).toISOString() } });
    const engine = createEngine(database() as never, actor); failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 500 });
    await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true });
    expect(tables['expert_appointments']).toHaveLength(1); expect(tables['expert_appointments']?.[0]?.['scheduled_at']).toBeUndefined();
    expect((await engine.handle('GET', `/v2/businesses/${businessId}/appointments`, {}) as Row[])[0]?.['id']).toBe(draftId);
  });
  it('demander un expert ne contourne pas l’abonnement requis', async () => {
    setDraft({ ...stagedDraft('experts'), values: { appointmentAction: 'REQUEST', profession: 'avocat', topic: 'Conseil juridique fictif', mode: 'visio', slotCount: '1', slot0: new Date(Date.now() + 86400000).toISOString() } }); tables['payments'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' }); expect(tables['expert_appointments'] ?? []).toHaveLength(0);
  });
  it('reprendre un dossier exige sa révision réelle, sans autoriser une fausse validation', async () => {
    const id = '88888888-8888-4888-8888-888888888888';
    tables['records']?.push({ id, business_id: businessId, kind: 'invoices', title: 'Facture fictive', status: 'IN_REVIEW', revision: 7, data: { quantity: 3, unitPrice: 1500 } });
    setDraft({ ...stagedDraft('record-action'), values: { recordKind: 'invoices', recordTitle: 'Facture fictive', recordAction: 'DRAFT' } });
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: id, expectedRevision: 6 })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: id, expectedRevision: 7, status: 'APPROVED' }) as Row;
    expect(result['status']).toBe('DRAFT');
  });
  it('la demande de vérification d’immatriculation exige un accord et une pièce de cette entreprise', async () => {
    setDraft({ ...stagedDraft('registration'), values: { reference: 'SN-FICTIF-123', relation: 'DIRIGEANT' } });
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, sensitiveConfirmed: true, documentId: 'other-business-proof' })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
  });
  it('un livre conserve une seule recette de 4500 après un échec et une reprise', async () => {
    setDraft({ ...stagedDraft('activity-book'), values: { operationDate: new Date().toISOString().slice(0, 10), nature: 'RESOURCE', counterpart: 'Client fictif', amount: 4500, payment: 'CASH', label: 'Vente fictive' } });
    const engine = createEngine(database() as never, actor); failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 500 });
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as Row;
    expect(result['amount']).toBe(4500); expect(tables['activity_book_entries']).toHaveLength(1);
    expect((await engine.handle('GET', `/v2/businesses/${businessId}/activity-book`, {}) as { entries: Row[] }).entries[0]?.['id']).toBe(draftId);
  });
  it('refuse une recette sans abonnement payé', async () => {
    setDraft({ ...stagedDraft('activity-book'), values: { operationDate: new Date().toISOString().slice(0, 10), nature: 'RESOURCE', counterpart: 'Client fictif', amount: 4500, payment: 'CASH', label: 'Vente fictive' } }); tables['payments'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' });
    expect(tables['activity_book_entries'] ?? []).toHaveLength(0);
  });
  it('un voyage est demandé une seule fois, sans billet ni paiement inventé', async () => {
    setDraft({ ...stagedDraft('travel'), values: { origin: 'Dakar', destination: 'Abidjan', departDate: new Date().toISOString().slice(0, 10), roundTrip: false, travelers: 1, travelerNames: 'Voyageur fictif', cabin: 'ECONOMY', flexible: false, purpose: 'Mission commerciale fictive' } });
    const engine = createEngine(database() as never, actor); failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 500 });
    await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true });
    expect(tables['travel_requests']).toHaveLength(1); expect(tables['travel_requests']?.[0]?.['ticket_reference']).toBeUndefined(); expect(tables['travel_requests']?.[0]?.['paid_at']).toBeUndefined();
    expect((await engine.handle('GET', `/v2/businesses/${businessId}/travel`, {}) as Row[])[0]?.['id']).toBe(draftId);
  });
  it('un journal équilibré exige une pièce de cette entreprise et reste DRAFT', async () => {
    const docId = '44444444-4444-4444-8444-444444444444';
    setDraft({ ...stagedDraft('ledger'), values: { label: 'Vente fictive', date: new Date().toISOString().slice(0, 10), lineCount: 2, line0Account: '571', line0Label: 'Caisse', line0Side: 'DEBIT', line0Amount: 4500, line1Account: '701', line1Label: 'Ventes', line1Side: 'CREDIT', line1Amount: 4500 } });
    const engine = createEngine(database() as never, actor);
    tables['documents'] = [{ id: docId, business_id: 'other-business' }];
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, documentId: docId })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
    tables['documents'] = [{ id: docId, business_id: businessId }];
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, documentId: docId }) as Row;
    expect(result['status']).toBe('DRAFT'); expect(tables['journal']?.[0]?.['document_id']).toBe(docId);
    expect((await engine.handle('GET', `/v2/businesses/${businessId}/workspace`, {}) as { journal: Row[] }).journal.some(r => r['id'] === draftId)).toBe(true);
  });
  it('prépare un dossier en DRAFT sans inventer de preuve officielle ou de mandat', async () => {
    setDraft({ ...stagedDraft('dossiers'), values: { dossierAction: 'NEW', companyName: 'Entreprise fictive', activity: 'Commerce', address: 'Dakar quartier fictif', city: 'Dakar', manager: 'Dirigeant fictif', contact: 'fixture@example.invalid', capital: 1000000 } });
    const result = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { status: string; data: Row };
    expect(result.status).toBe('DRAFT'); expect(result.data['legalForm']).toBe('SARL'); expect(result.data['mandate']).toBeUndefined(); expect(result.data['officialDocumentId']).toBeUndefined();
  });
  it('compléter un dossier refuse une ancienne révision puis retrouve les nouvelles réponses', async () => {
    const rid = '66666666-6666-4666-8666-666666666666';
    tables['records']?.push({ id: rid, business_id: businessId, kind: 'formalizations', title: 'Dossier fictif', status: 'DRAFT', revision: 7, data: { legalForm: 'SARL', companyName: 'Entreprise fictive' } });
    setDraft({ ...stagedDraft('dossiers'), values: { dossierAction: 'UPDATE', recordTitle: 'Dossier fictif', companyName: 'Entreprise fictive', activity: 'Commerce', address: 'Dakar quartier fictif', city: 'Dakar', manager: 'Dirigeant fictif', contact: 'fixture@example.invalid', capital: 1000000 } });
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 6 })).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 7 }) as { status: string; data: Row };
    expect(result.status).toBe('DRAFT'); expect(result.data['address']).toBe('Dakar quartier fictif'); expect(result.data['mandate']).toBeUndefined();
    const workspace = await engine.handle('GET', `/v2/businesses/${businessId}/workspace`, {}) as { records: { id: string; data: Row }[] };
    expect(workspace.records.find(r => r.id === rid)?.data['address']).toBe('Dakar quartier fictif');
  });
  it('envoyer un dossier pour contrôle refuse sans mandat distinct, sans changer le statut', async () => {
    const rid = '66666666-6666-4666-8666-666666666666';
    tables['records']?.push({ id: rid, business_id: businessId, kind: 'formalizations', title: 'Dossier fictif', status: 'DRAFT', revision: 7, data: {} });
    setDraft({ ...stagedDraft('dossiers'), values: { dossierAction: 'SUBMIT', recordTitle: 'Dossier fictif' } });
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 7 })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(tables['records']?.find(r => r['id'] === rid)?.['status']).toBe('DRAFT');
  });
  it('ajoute une pièce reçue au dossier, jamais un projet Sankofa ni une autre entreprise', async () => {
    const rid = '66666666-6666-4666-8666-666666666666', docId = '44444444-4444-4444-8444-444444444444';
    tables['records']?.push({ id: rid, business_id: businessId, kind: 'formalizations', title: 'Dossier fictif', status: 'DRAFT', revision: 7, data: {} });
    setDraft({ ...stagedDraft('dossiers'), values: { dossierAction: 'ATTACH', recordTitle: 'Dossier fictif', pieceSlot: 'residenceDocumentId' } });
    const engine = createEngine(database() as never, actor);
    tables['documents'] = [{ id: docId, business_id: businessId, name: 'Projet', mime_type: 'application/pdf', category: 'Formalisation' }];
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 7, documentId: docId })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
    tables['documents'] = [{ id: docId, business_id: 'other-business', name: 'Facture', mime_type: 'application/pdf', category: 'Pièces reçues' }];
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 7, documentId: docId })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
    tables['documents'] = [{ id: docId, business_id: businessId, name: 'Facture', mime_type: 'application/pdf', category: 'Pièces reçues' }];
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 7, documentId: docId }) as { status: string; data: Row };
    expect(result.status).toBe('DRAFT'); expect(result.data['residenceDocumentId']).toBe(docId); expect(result.data['officialDocumentId']).toBeUndefined();
  });
  it('range l’extrait de naissance reçu dans sa propre case du dossier, quel que soit le nom du fichier', async () => {
    const rid = '66666666-6666-4666-8666-666666666667', docId = '44444444-4444-4444-8444-444444444445';
    tables['records']?.push({ id: rid, business_id: businessId, kind: 'formalizations', title: 'Dossier extrait fictif', status: 'DRAFT', revision: 3, data: {} });
    setDraft({ ...stagedDraft('dossiers'), values: { dossierAction: 'ATTACH', recordTitle: 'Dossier extrait fictif', pieceSlot: 'birthExtractDocumentId' } });
    tables['documents'] = [{ id: docId, business_id: businessId, name: 'IMG_0042.jpg', mime_type: 'image/jpeg', category: 'Pièces reçues' }];
    const result = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, recordId: rid, expectedRevision: 3, documentId: docId }) as { data: Row };
    expect(result.data['birthExtractDocumentId']).toBe(docId);
    expect(pieceRequests('CI', result.data, [{ id: docId, name: 'IMG_0042.jpg', category: 'Pièces reçues' }])[0]).toMatchObject({ field: 'birthExtractDocumentId', state: 'LINKED' });
  });
  it('la pièce reçue sur un autre numéro ne peut pas entrer dans le coffre', async () => {
    setDraft({ ...stagedDraft('documents'), values: { documentAction: 'UPLOAD', name: 'Pièce fictive', mediaMessageId: 'message-fictif' } });
    tables['whatsapp_messages'] = [{ meta_message_id: 'message-fictif', wa_id: 'other-phone', direction: 'in', media_id: 'media-fictif', mime: 'application/pdf', created_at: new Date().toISOString() }];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, acceptUnscanned: true })).rejects.toMatchObject({ code: 'INVALID_PROOF' });
    expect(tables['documents'] ?? []).toHaveLength(0);
  });
  it('une demande de modification exige son consentement distinct et respecte la fermeture du service', async () => {
    setDraft({ ...stagedDraft('changes'), businessLegalForm: 'SARL', values: { changeType: 'NOM', rccm: 'SN-FICTIF-123456', currentName: 'Entreprise fictive', newName: 'Nouveau nom fictif', acronym: '', nameChecked: 'NO', effectiveDate: new Date().toISOString().slice(0, 10) } });
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    tables['feature_switches'] = [{ key: 'corporate_changes', enabled: false }]; forgetSwitches();
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, sensitiveConfirmed: true })).rejects.toMatchObject({ code: 'FEATURE_OFF' });
    expect(tables['corporate_change_requests'] ?? []).toHaveLength(0);
  });
  it('la confirmation WhatsApp ne marque jamais un paiement payé et conserve la référence de reprise', async () => {
    setDraft({ ...stagedDraft('payments'), values: { product: 'TPE' } }); const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, paid: true })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, sensitiveConfirmed: true, paid: true }) as Row;
    expect(result).toEqual({ kind: 'payment', product: 'TPE', businessId, requestId: draftId, legalForm: 'SARL' });
    expect(tables['payments']).toHaveLength(1); expect((await engine.handle('GET', '/v2/wa-drafts', {}) as WaDraft[])[0]?.id).toBe(draftId);
  });
  it('un document ne devient pas signé par une confirmation de chat', async () => {
    const docId = '44444444-4444-4444-8444-444444444444'; tables['documents'] = [{ id: docId, business_id: businessId, name: 'Projet.pdf', mime_type: 'application/pdf' }];
    setDraft({ ...stagedDraft('documents'), values: { documentAction: 'SIGN', documentName: 'Projet.pdf' } });
    const result = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true, documentId: docId, signed: true }) as Row;
    expect(result['kind']).toBe('signature'); expect(tables['documents']).toHaveLength(1); expect(tables['document_lineage'] ?? []).toHaveLength(0);
  });
  it('la transmission FNE exige un consentement distinct avant tout appel externe', async () => {
    const b = tables['businesses']?.[0]; if (!b) throw new Error('Missing business'); b['country'] = 'CI';
    setDraft({ ...stagedDraft('fne'), country: 'CI', values: { fneAction: 'SEND', invoiceTitle: 'Facture fictive' } });
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
  });
  it('une facture FNE préparée depuis WhatsApp reste brouillon, sans numéro officiel inventé', async () => {
    const b = tables['businesses']?.[0]; if (!b) throw new Error('Missing business'); b['country'] = 'CI';
    setDraft({ ...stagedDraft('fne'), country: 'CI', values: { fneAction: 'CREATE', title: 'Facture FNE fictive', client: 'Client fictif', description: 'Prestation fictive', quantity: 3, unitPrice: 1500, fneTemplate: 'B2C', fnePaymentMethod: 'mobile-money', fneVatType: 'TVAD', fnePointOfSale: 'Boutique fictive', fneEstablishment: 'Siège fictif', fneUnit: 'pièce', fneClientPhone: '', fneClientEmail: '' } });
    const result = await createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { status: string; data: Row };
    expect(result.status).toBe('DRAFT'); expect(result.data['amount']).toBe(4500); expect(result.data['fneTemplate']).toBe('B2C'); expect(result.data['fne_reference']).toBeUndefined(); expect(tables['fne_submissions'] ?? []).toHaveLength(0);
  });
  it('fermer la saisie n’est ni un paiement ni une signature', async () => {
    setDraft({ ...stagedDraft('payments'), values: { product: 'TPE' } }); const engine = createEngine(database() as never, actor);
    expect(await engine.handle('POST', `/v2/wa-drafts/${draftId}/dismiss`, { confirmed: true })).toEqual({ dismissed: true });
    expect(await engine.handle('GET', '/v2/wa-drafts', {})).toEqual([]); expect(tables['payments']).toHaveLength(1);
  });
  it('lit puis enregistre 4500 FCFA en brouillon et retrouve la facture dans le module', async () => {
    const engine = createEngine(database() as never, actor);
    const ready = await engine.handle('GET', '/v2/wa-drafts', {}) as WaDraft[];
    expect(ready[0]?.id).toBe(draftId);
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { id: string; status: string; data: Row };
    expect(result.id).toBe(draftId); expect(result.status).toBe('DRAFT'); expect(result.data['amount']).toBe(4500); expect(result.data['taxStatus']).toBe('NOT_CONFIGURED');
    expect((tables['records'] ?? []).filter(r => r['id'] === draftId)).toHaveLength(1);
    expect(await engine.handle('GET', '/v2/wa-drafts', {})).toEqual([]);
    const back = await engine.handle('GET', `/v2/businesses/${businessId}/workspace`, {}) as { records: { id: string }[] };
    expect(back.records.some(r => r.id === draftId)).toBe(true);
  });
  it('refuse sans confirmation explicite, sans créer de facture', async () => {
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: false })).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    expect((tables['records'] ?? []).filter(r => r['kind'] === 'invoices')).toHaveLength(0);
  });
  it('un autre compte ne lit ni ne confirme les réponses', async () => {
    const engine = createEngine(database() as never, { ...actor, id: 'other-client' });
    expect(await engine.handle('GET', '/v2/wa-drafts', {})).toEqual([]);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
  });
  it('refuse après retrait de l’accès à l’entreprise', async () => {
    tables['memberships'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 403 });
  });
  it('refuse la facture sans abonnement payé pour cette entreprise', async () => {
    tables['payments'] = [];
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' });
  });
  it('refuse si le pays de l’entreprise a changé', async () => {
    const b = tables['businesses']?.[0]; if (!b) throw new Error('Missing fixture'); b['country'] = 'CI';
    await expect(createEngine(database() as never, actor).handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'COUNTRY_MISMATCH' });
  });
  it('après un échec de nettoyage, réessayer ne crée pas une deuxième facture', async () => {
    const engine = createEngine(database() as never, actor); failClear = true;
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ status: 500 });
    await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true });
    expect((tables['records'] ?? []).filter(r => r['kind'] === 'invoices')).toHaveLength(1);
  });
  it('STOP et expiration empêchent toute confirmation', async () => {
    const d = stagedDraft(); d.expiresAt = Date.now() - 1; setDraft(d);
    const engine = createEngine(database() as never, actor);
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
    setDraft(stagedDraft()); const c = tables['whatsapp_contacts']?.[0]; if (!c) throw new Error('Missing fixture'); c['opted_out_at'] = new Date().toISOString();
    await expect(engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true })).rejects.toMatchObject({ code: 'WA_DRAFT_UNAVAILABLE' });
  });
  it('ajouter une entreprise déjà créée garde un profil DRAFT, sans preuve officielle inventée', async () => {
    const d = { ...stagedDraft('registered'), businessId: null, values: { name: 'Ajout fictif', legalForm: 'SARL', activity: 'Commerce', city: 'Dakar' } };
    setDraft(d);
    const engine = createEngine(database() as never, actor);
    const result = await engine.handle('POST', `/v2/wa-drafts/${draftId}/confirm`, { confirmed: true }) as { id: string; status: string; initialIntent: string };
    expect(result.status).toBe('DRAFT'); expect(result.initialIntent).toBe('ALREADY_REGISTERED');
    expect((tables['records'] ?? []).filter(r => r['business_id'] === result.id && r['status'] === 'OFFICIAL_PROOF_RECORDED')).toHaveLength(0);
  });
});