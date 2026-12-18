// Back-office · « Documents de formalisation » (V6.0 P1) : inventaire, précontrôle, relecture, exceptions et régénération.
// Appelé par adminRoutes (engineAdmin.server.ts) après la vérification du rôle et du périmètre pays : rien ne change pour l'appelant.
import { correctionCall, fail, object, text, toBusiness, toRecord } from './engineBase.server';
import type { EngineContext } from './engineContext.server';

type Scope = { global: boolean; countries: string[] };

export async function formalizationDocumentRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, audit, auditMany, dossierInputHash, runTrackedGeneration } = ctx;
  // V6.0 P1 : inventaire des documents de formalisation, par lien enregistré dossier ↔ document, périmètre pays appliqué.
  const m = await import('./dossierDocuments.server');
  const { parseDocQuery, REGENERABLE_STATUSES } = await import('./dossierDocuments');
  try {
    if (method === 'GET') {
      if (parts[2] === 'unlinked') return await m.listUnlinkedDocuments(db, scope, parseDocQuery(body).page);
      if (parts[2] === 'jobs') {
        const { parseJobMonitorQuery } = await import('./dossierDocuments');
        return await m.productionMonitor(db, scope, parseJobMonitorQuery(body));
      }
      if (parts[2] && parts[3] === 'prechecks') {
        const c = await import('./docCorrections.server');
        return { prechecks: await correctionCall(c, () => c.listPrechecks(db, scope, text(parts[2], 'Dossier', 40))) };
      }
      if (parts[2]) {
        const detail = await m.dossierDocumentDetail(db, scope, text(parts[2], 'Dossier', 40));
        if (!detail) return fail(404, 'NOT_FOUND', 'Dossier introuvable.');
        return { item: { ...toRecord(detail.record), businessName: detail.business.name, business: toBusiness(detail.business, 'OWNER') }, links: detail.links, documents: detail.documents, jobs: detail.jobs, reviews: detail.reviews, producerKnown: detail.producerKnown };
      }
      const [list, monitor] = await Promise.all([m.listFormalizationDossiers(db, scope, parseDocQuery(body)), m.productionMonitor(db, scope, { page: 1, filter: 'attention', country: null })]);
      return { ...list, failedJobs: monitor.kpis.failed + monitor.kpis.stuck, slowJobs: monitor.kpis.slow };
    }
    if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    const o = object(body);
    if (parts[2] === 'unlinked' && parts[3] && parts[4] === 'link') {
      if (o.confirm !== true) fail(409, 'CONFIRMATION_REQUIRED', 'Confirme que ce document appartient bien à ce dossier.');
      const r = await m.linkDocumentManually(db, scope, { documentId: text(parts[3], 'Document', 40), recordId: text(o.recordId, 'Dossier', 40), note: text(o.note, 'Motif du rattachement', 500), actorId: actor.id });
      if (r.error === 'NOT_FOUND') fail(404, 'NOT_FOUND', 'Document ou dossier introuvable.');
      if (r.error === 'OTHER_BUSINESS') fail(409, 'OTHER_BUSINESS', 'Ce dossier appartient à une autre entreprise : rattachement refusé.');
      if (r.error === 'ALREADY_LINKED') fail(409, 'ALREADY_LINKED', 'Ce document est déjà rattaché à un dossier.');
      await audit(r.businessId!, 'DOCUMENT_LINKED_BY_STAFF', text(parts[3], 'Document', 40));
      return { ok: true };
    }
    const recordId = text(parts[2], 'Dossier', 40);
    if (parts[3] === 'precheck') {
      // CDC 02 · IA-2 : précontrôle (règles + propositions IA), décision humaine par proposition, version corrigée.
      const c = await import('./docCorrections.server');
      if (!parts[4]) {
        const documentId = text(o.documentId, 'Document', 40);
        const { generateResponse, GatewayError } = await import('@lovable.dev/ai-gateway');
        const { reserveAi } = await import('./aiBudget.server');
        const r = await correctionCall(c, () => c.runPrecheck(db, scope, { recordId, documentId, actorId: actor.id, actorName: actor.name }, {
          reserve: () => reserveAi(db, `u:${actor.id}`, 'doc_precheck'),
          model: async (instructions, input) => {
            const res = await generateResponse({ model: c.PRECHECK_MODEL, instructions, input: [{ role: 'user' as const, content: input }], max_output_tokens: 2500 }, { signal: AbortSignal.timeout(55_000), maxRetries: 1 });
            const out = res.output.flatMap(x => x.type === 'message' ? x.content : []).map(x => x.type === 'output_text' ? x.text : '').join('').trim();
            return { text: out, inputTokens: res.usage?.input_tokens, outputTokens: res.usage?.output_tokens };
          },
        }));
        await audit(r.businessId, 'DOCUMENT_PRECHECKED', documentId);
        return { id: r.id, aiStatus: r.aiStatus, items: r.items.length };
      }
      const precheckId = text(parts[4], 'Précontrôle', 40);
      if (parts[5] === 'decide') {
        const r = await correctionCall(c, () => c.decideCorrection(db, scope, { recordId, precheckId, item: o.item, decision: o.decision, comment: o.comment, actorId: actor.id, actorName: actor.name }));
        await audit(r.businessId, `DOCUMENT_CORRECTION_${r.decision}`, precheckId);
        return { ok: true };
      }
      if (parts[5] === 'apply') {
        if (o.confirm !== true) fail(409, 'CONFIRMATION_REQUIRED', 'Confirme la création d’une version corrigée.');
        const r = await correctionCall(c, () => c.applyCorrections(db, scope, { recordId, precheckId, actorId: actor.id, actorName: actor.name }));
        if (!r.reused) await auditMany(r.businessId, r.newDocumentIds.map(id => ({ action: 'DOCUMENT_CORRECTED', targetId: id })));
        return { ok: true, reused: r.reused, applied: r.applied, skipped: r.skipped };
      }
      fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    }
    if (parts[3] === 'signature-exception') {
      // Lot C0 : exception notée (motif obligatoire, journal) pour signer un projet avant sa relecture.
      const r = await m.grantSignatureException(db, scope, { recordId, documentId: text(o.documentId, 'Document', 40), reason: o.reason, actorId: actor.id, actorName: actor.name });
      if (r.error) fail(409, 'INVALID_EXCEPTION', r.error);
      await audit(r.businessId!, 'SIGNATURE_REVIEW_EXCEPTION', String(o.documentId));
      return { ok: true };
    }
    if (parts[3] === 'review') {
      const r = await m.reviewDocument(db, scope, { recordId, documentId: text(o.documentId, 'Document', 40), decision: o.decision, comment: o.comment, reviewerId: actor.id, reviewerName: actor.name });
      if (r.error) fail(409, 'INVALID_REVIEW', r.error);
      await audit(r.businessId!, o.decision === 'APPROVED_INTERNAL' ? 'DOCUMENT_APPROVED_INTERNAL' : 'DOCUMENT_CHANGES_REQUESTED', String(o.documentId));
      return { ok: true };
    }
    if (parts[3] === 'generation') {
      // Régénération contrôlée : nouvelle version, jamais d'écrasement ; mêmes données = aucun doublon.
      if (o.confirm !== true) fail(409, 'CONFIRMATION_REQUIRED', 'Confirme la production d’une nouvelle version des documents.');
      const detail = await m.dossierDocumentDetail(db, scope, recordId);
      if (!detail) return fail(404, 'NOT_FOUND', 'Dossier introuvable.');
      const record = toRecord(detail.record);
      if (!(REGENERABLE_STATUSES as readonly string[]).includes(record.status)) fail(409, 'INVALID_STATUS', 'Seul un dossier en revue ou validé en interne peut être reproduit.');
      const business = toBusiness(detail.business, 'OWNER');
      const inputHash = await dossierInputHash(business, record.title, record.data);
      const { GENERATOR_VERSION } = await import('./dossierDocuments');
      const { data: same, error: sameErr } = await db.from('document_generation_jobs').select('id').eq('record_id', record.id).eq('input_hash', inputHash).eq('generator_version', GENERATOR_VERSION).eq('state', 'COMPLETED').limit(1);
      if (sameErr) throw new Error(`generation jobs ${sameErr.code}`);
      if ((same ?? []).length) return { ok: true, unchanged: true, created: 0 };
      const produced = await runTrackedGeneration(business, record, 'REGENERATION', inputHash);
      if (produced.reused) {
        // A job left half-way is finished here (linked and verified), so a relaunch really unblocks it.
        if (produced.jobId) { await m.linkGeneratedDocuments(db, business.id, record.id, produced.items); await m.jobVerifyAndComplete(db, produced.jobId, business.id, produced.items.map(i => i.id)); }
        return { ok: true, unchanged: true, created: 0 };
      }
      await m.linkGeneratedDocuments(db, business.id, record.id, produced.items);
      await auditMany(business.id, [...produced.items.map(doc => ({ action: doc.action, targetId: doc.id })), { action: 'FORMALIZATION_DOCUMENTS_REGENERATED', targetId: record.id }]);
      if (produced.jobId && !(await m.jobVerifyAndComplete(db, produced.jobId, business.id, produced.items.map(i => i.id)))) fail(500, 'DOCUMENTS_UNVERIFIED', 'Les documents régénérés n’ont pas pu être vérifiés (fichier absent ou sans empreinte).');
      return { ok: true, unchanged: false, created: produced.items.length };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  } catch (e) {
    if (e instanceof m.ScopeError) fail(403, 'FORBIDDEN', e.message);
    throw e;
  }
}
