import type { EngineContext } from './engineContext.server';
import type { WaDraft } from './whatsappNative';
import { advancedBody, advancedError, DOSSIER_PIECE_SLOTS } from './whatsappAdvanced';
import { fail, b64encode } from './engineBase.server';
import type { Business } from './types';
import { parityBody } from './whatsappParity';

export async function executeAdvanced(ctx: EngineContext, d: WaDraft, business: Business, confirmation: Record<string, unknown>, handle: (method: string, path: string, body: unknown) => Promise<unknown>): Promise<{ result: unknown; keep?: boolean } | null> {
  const base = `/v2/businesses/${business.id}`;
  if (d.feature === 'fne' && business.country !== 'CI') fail(400, 'UNSUPPORTED_COUNTRY', 'La FNE de la DGI concerne seulement la Côte d’Ivoire.');
  const values = advancedBody({ ...d, businessLegalForm: business.legalForm });
  const err = advancedError({ ...d, businessLegalForm: business.legalForm }, new Date().toISOString().slice(0, 10)); if (err) fail(400, 'INVALID_INPUT', err);
  if (d.feature === 'overview') return { result: await (await import('./whatsappParity.server')).readWhatsAppWorkspace(ctx, d, business, handle) };
  if (d.feature === 'record-action') {
    const current = typeof confirmation['recordId'] === 'string' ? await ctx.findRecord(business.id, d.values['recordKind'] as import('./types').ResourceKind, confirmation['recordId']) : null;
    if (!current || current.title !== d.values['recordTitle']) fail(400, 'INVALID_INPUT', 'Choisis le dossier de cette entreprise correspondant à ta saisie.');
    if (confirmation['expectedRevision'] !== current.revision || !Number.isSafeInteger(confirmation['expectedRevision'])) fail(409, 'REVISION_CONFLICT', 'Ce dossier a changé. Actualise avant de continuer.');
    const action = String(d.values['recordAction']);
    const statuses: Record<string, string> = { SUBMIT: 'IN_REVIEW', DRAFT: 'DRAFT', PREPARE: 'PREPARED', PROGRESS: 'IN_PROGRESS', WON: 'WON', LOST: 'LOST', OPEN: 'OPEN' };
    if (action !== 'RENAME' && action !== 'DRAFT' && confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme séparément ce changement de statut.');
    if (action !== 'RENAME' && !statuses[action]) fail(400, 'INVALID_INPUT', 'Action inconnue.');
    return { result: await handle('PATCH', `${base}/${String(d.values['recordKind'])}/${current.id}`, { expectedRevision: current.revision, ...(action === 'RENAME' ? { title: d.values['newTitle'] } : { status: statuses[action] }) }) };
  }
  if (d.feature === 'products') {
    if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme que ce produit peut être publié sur ton profil.');
    const { businessRoutes } = await import('./engineBusiness.server');
    return { result: await businessRoutes(ctx, 'POST', ['businesses', business.id, 'products'], parityBody(d), d.id) };
  }
  if (d.feature === 'experts') {
    if (d.values['appointmentAction'] === 'REQUEST') {
      const { businessRoutes } = await import('./engineBusiness.server');
      return { result: await businessRoutes(ctx, 'POST', ['businesses', business.id, 'appointments'], parityBody(d), d.id) };
    }
    if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme séparément l’annulation de ce rendez-vous.');
    const items = await handle('GET', `${base}/appointments`, {}) as { id: string; topic: string }[];
    const item = items.find(r => r.id === confirmation['recordId'] && r.topic === d.values['appointmentTopic']);
    if (!item) fail(400, 'INVALID_INPUT', 'Choisis le rendez-vous de cette entreprise correspondant à ta saisie.');
    return { result: await handle('POST', `${base}/appointments/${item.id}/cancel`, {}) };
  }
  const source = async (pdf = false) => {
    const id = confirmation['documentId'];
    const doc = typeof id === 'string' ? await ctx.q(ctx.db.from('documents').select('id,name,mime_type,category').eq('id', id).eq('business_id', business.id).maybeSingle()) as { id: string; name: string; mime_type: string; category: string } | null : null;
    if (!doc || (pdf && doc.mime_type !== 'application/pdf') || (pdf && d.feature === 'documents' && doc.name !== d.values['documentName'])) fail(400, 'INVALID_PROOF', 'Choisis une pièce de cette entreprise correspondant à ta saisie dans ton espace sécurisé.');
    return doc;
  };
  if (d.feature === 'registration') {
    if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme que tu demandes la vérification de ce certificat, pas une immatriculation automatique.');
    const doc = await source();
    return { result: await handle('POST', `${base}/registration-claim`, { reference: d.values['reference'], relation: d.values['relation'], documentId: doc.id, ...(d.values['relation'] !== 'DIRIGEANT' ? { mandateDocumentId: confirmation['mandateDocumentId'] } : {}) }) };
  }
  if (d.feature === 'dossiers') {
    const action = d.values['dossierAction'];
    const fields = { ...values }; delete fields['dossierAction']; delete fields['recordTitle'];
    const identity = confirmation['documentId'] ? await source() : null;
    if (identity?.category === 'Formalisation') fail(400, 'INVALID_PROOF', 'La pièce d’identité doit être un original reçu, pas un projet Sankofa.');
    if (identity) fields['identityDocumentId'] = identity.id;
    fields['legalForm'] = business.legalForm;
    if (action === 'NEW') {
      const { recordRoutes } = await import('./engineRecords.server');
      return { result: await recordRoutes(ctx, 'POST', ['businesses', business.id, 'formalizations'], { title: `Création · ${fields['companyName']}`, data: fields }, business, d.id) };
    }
    const id = confirmation['recordId'];
    const current = typeof id === 'string' ? await ctx.findRecord(business.id, 'formalizations', id) : null;
    if (!current || current.title !== d.values['recordTitle']) fail(400, 'INVALID_INPUT', 'Choisis le dossier correspondant à ta saisie.');
    if (!Number.isSafeInteger(confirmation['expectedRevision']) || confirmation['expectedRevision'] !== current.revision) fail(409, 'REVISION_CONFLICT', 'Ce dossier a changé. Actualise et vérifie les réponses avant de continuer.');
    if (action === 'PREPARE') { const result = await handle('POST', `${base}/formalizations/${current.id}/prepare-documents`, {}) as { ready: boolean }; return { result, keep: !result.ready }; }
    if (action === 'SUBMIT') {
      if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme les informations et confie explicitement le dossier pour contrôle.');
      return { result: await handle('PATCH', `${base}/formalizations/${current.id}`, { expectedRevision: current.revision, status: 'IN_REVIEW', data: { mandate: true, ...(identity ? { identityDocumentId: identity.id } : {}) } }) };
    }
    if (action === 'ATTACH') {
      const slot = String(d.values['pieceSlot']);
      if (!(slot in DOSSIER_PIECE_SLOTS)) fail(400, 'INVALID_INPUT', 'Type de pièce non accepté.');
      if (!identity) fail(400, 'INVALID_PROOF', 'Choisis dans ton espace sécurisé la pièce reçue à ajouter.');
      return { result: await handle('PATCH', `${base}/formalizations/${current.id}`, { expectedRevision: current.revision, data: { [slot]: identity.id } }) };
    }
    if (action !== 'UPDATE') fail(400, 'INVALID_INPUT', 'Action dossier inconnue.');
    return { result: await handle('PATCH', `${base}/formalizations/${current.id}`, { expectedRevision: current.revision, data: fields }) };
  }
  if (d.feature === 'changes') {
    if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme ton rôle et confie explicitement la préparation de cette modification.');
    return { result: await handle('POST', `${base}/changes`, { type: d.values['changeType'], answers: values, consent: true, clientRequestId: d.id, ...(business.role !== 'OWNER' ? { mandate: confirmation['mandate'] } : {}) }) };
  }
  if (d.feature === 'statements') return { result: await handle('POST', `${base}/financial-statements`, { ...values, clientRequestId: d.id }) };
  if (d.feature === 'tax-profile') {
    const doc = await source();
    return { result: await handle('POST', `${base}/tax-profile`, { ...values, evidenceDocumentId: doc.id }) };
  }
  if (d.feature === 'payments') {
    ctx.owner(business);
    if (confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme ton choix avant d’ouvrir le paiement sécurisé.');
    return { result: { kind: 'payment', product: d.values['product'], businessId: business.id, requestId: d.id, legalForm: business.legalForm ?? null }, keep: true };
  }
  if (d.feature === 'documents' && d.values['documentAction'] === 'SIGN') {
    ctx.owner(business); const doc = await source(true);
    return { result: { kind: 'signature', document: { id: doc.id, name: doc.name }, businessId: business.id, defaultName: ctx.actor.name }, keep: true };
  }
  if (d.feature === 'fne') {
    const action = d.values['fneAction'];
    if (action === 'CREATE') {
      const { recordRoutes } = await import('./engineRecords.server');
      const fields = { ...values }; delete fields['fneAction']; delete fields['title'];
      return { result: await recordRoutes(ctx, 'POST', ['businesses', business.id, 'invoices'], { title: d.values['title'], data: fields }, business, d.id) };
    }
    if (action === 'SEND' && confirmation['sensitiveConfirmed'] !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme séparément l’envoi à la DGI.');
    const id = confirmation['invoiceId'];
    const invoice = typeof id === 'string' ? await ctx.findRecord(business.id, 'invoices', id) : null;
    if (!invoice || invoice.title !== d.values['invoiceTitle']) fail(400, 'INVALID_INPUT', 'Choisis la facture de cette entreprise correspondant à ta saisie.');
    if (action === 'COMPLETE') {
      if (!Number.isSafeInteger(confirmation['expectedRevision']) || confirmation['expectedRevision'] !== invoice.revision) fail(409, 'REVISION_CONFLICT', 'Cette facture a changé. Actualise et vérifie-la avant de continuer.');
      const fields = { ...values }; delete fields['fneAction']; delete fields['invoiceTitle'];
      return { result: await handle('PATCH', `${base}/invoices/${invoice.id}`, { expectedRevision: invoice.revision, data: fields }) };
    }
    if (!['SEND', 'STATUS'].includes(String(action))) fail(400, 'INVALID_INPUT', 'Action FNE inconnue.');
    const status = await handle('GET', `${base}/fne`, {}) as { configured: boolean; submissions: Record<string, unknown>[] };
    const signed = status.submissions.find(s => s['record_id'] === invoice.id && s['status'] === 'SIGNED');
    const latest = signed ?? status.submissions.find(s => s['record_id'] === invoice.id);
    if (action === 'STATUS' || signed) return { result: { kind: 'fne-result', status: String(latest?.['status'] ?? 'NOT_SENT'), reference: latest?.['fne_reference'] ?? null, warning: latest?.['warning'] ?? null, errorMessage: latest?.['error_message'] ?? null } };
    ctx.owner(business);
    if (!status.configured) fail(409, 'FNE_NOT_CONFIGURED', 'Le dirigeant doit enregistrer la clé FNE dans l’espace sécurisé. Ne l’envoie jamais sur WhatsApp.');
    const result = await handle('POST', `${base}/fne/invoices/${invoice.id}`, {}) as { reference: string; warning?: string | null };
    return { result: { kind: 'fne-result', status: 'SIGNED', reference: result.reference, warning: result.warning ?? null } };
  }
  if (d.feature === 'documents') {
    const msg = await ctx.q(ctx.db.from('whatsapp_messages').select('media_id,mime,av_status,created_at').eq('meta_message_id', String(d.values['mediaMessageId'])).eq('wa_id', String(confirmation['_waId'])).eq('direction', 'in').maybeSingle()) as { media_id: string; mime: string; av_status: string; created_at: string } | null;
    // A link/relink cannot import a file sent before this draft existed.
    const receivedAt = msg ? new Date(msg.created_at).getTime() : NaN;
    if (!msg || !msg.media_id || !Number.isFinite(receivedAt) || receivedAt < d.expiresAt - 24 * 3600_000 || receivedAt > d.expiresAt || msg.av_status === 'malicious') fail(400, 'INVALID_PROOF', 'Pièce absente, ancienne ou dangereuse. Renvoie-la pendant cette démarche.');
    const { downloadWhatsAppMedia } = await import('./whatsappVoice.server');
    const file = await downloadWhatsAppMedia(msg.media_id, 5 * 1024 * 1024);
    if (!file || file === 'too_long') fail(400, 'INVALID_FILE', 'La pièce n’est pas disponible ou dépasse 5 Mo.');
    const { sha256Hex, scanByHash } = await import('./whatsappAntivirus.server');
    const verdict = await scanByHash(await sha256Hex(file.bytes));
    if (verdict === 'malicious' || verdict === 'suspicious') fail(400, 'INVALID_FILE', 'Contrôle antivirus : cette pièce est bloquée.');
    if (verdict !== 'clean' && confirmation['acceptUnscanned'] !== true) fail(409, 'AV_CONFIRMATION_REQUIRED', 'Cette pièce n’a pas pu être confirmée saine. Confirme séparément que tu fais confiance à son origine.');
    return { result: await handle('POST', `${base}/documents`, { name: d.values['name'], category: 'Pièces reçues', mimeType: file.mime, contentBase64: b64encode(file.bytes) }) };
  }
  return null;
}