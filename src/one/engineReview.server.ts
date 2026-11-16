// Lot B : espace « Relecture » du second relecteur désigné par un administrateur global.
// Accès limité : règles de ses pays et relecture des projets produits par Sankofa ; jamais le back-office, les paiements, les comptes ni les réglages.
import { fail, object, text, b64encode } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { sha256Hex as sha } from './hash';

export async function reviewerRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q, audit } = ctx;
  const rules = await import('./regulatoryRules.server');
  const r = await rules.reviewerOf(db, actor.id);
  if (!r || !r.countries.length) fail(403, 'FORBIDDEN', 'Espace réservé au second relecteur désigné.');
  const reviewer = r!;
  const scope = { global: false, countries: reviewer.countries };
  if (parts[1] === 'rules') {
    if (!reviewer.rights.includes('rules') && !reviewer.rights.includes('publish')) fail(403, 'FORBIDDEN', 'La relecture des règles ne fait pas partie de tes droits.');
    try { return await rules.rulesRoutes(db, { id: actor.id, name: actor.name, countries: reviewer.countries, rights: reviewer.rights }, method, parts.slice(2), object(body)); }
    catch (e) { if (e instanceof rules.RuleError) fail(e.status, e.code, e.message); throw e; }
  }
  if (parts[1] === 'documents') {
    if (!reviewer.rights.includes('documents')) fail(403, 'FORBIDDEN', 'La relecture des documents ne fait pas partie de tes droits.');
    const m = await import('./dossierDocuments.server');
    const { parseDocQuery } = await import('./dossierDocuments');
    try {
      if (method === 'GET' && !parts[2]) {
        const list = await m.listFormalizationDossiers(db, scope, { ...parseDocQuery(body), status: 'IN_REVIEW' });
        return { page: list.page, total: list.total, items: list.items.map(i => ({ id: i.id, title: i.title, status: i.status, updatedAt: i.updatedAt, businessName: i.businessName, country: i.country, legalForm: i.legalForm, generated: i.counts.generated })) };
      }
      const recordId = text(parts[2], 'Dossier', 40);
      const detail = await m.dossierDocumentDetail(db, scope, recordId);
      if (!detail) fail(404, 'NOT_FOUND', 'Dossier introuvable dans tes pays.');
      const d = detail!;
      const generated = new Set(d.links.filter(l => l.role === 'GENERATED').map(l => l.documentId));
      if (method === 'GET' && !parts[3]) {
        return { item: { id: d.record.id, title: d.record.title, status: d.record.status, businessName: d.business.name, country: d.business.country },
          documents: d.documents.filter(x => generated.has(x.id)), reviews: d.reviews.filter(x => generated.has(x.documentId)), producerKnown: d.producerKnown };
      }
      if (method === 'GET' && parts[3] === 'file' && parts[4] && !parts[5]) {
        const documentId = text(parts[4], 'Document', 40);
        if (!generated.has(documentId)) fail(403, 'FORBIDDEN', 'Seuls les projets produits par Sankofa pour ce dossier s’ouvrent ici.');
        const row = await q(db.from('documents').select('*').eq('id', documentId).eq('business_id', d.business.id).maybeSingle()) as Row | null;
        if (!row) fail(404, 'NOT_FOUND', 'Document introuvable.');
        const dl = await db.storage.from('documents').download(row.storage_path);
        if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
        const bytes = new Uint8Array(await dl.data.arrayBuffer());
        if ((await sha(bytes)) !== row.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
        await audit(d.business.id, 'DOCUMENT_OPENED_BY_REVIEWER', row.id);
        return { name: row.name, mimeType: row.mime_type, contentBase64: b64encode(bytes) };
      }
      if (method === 'POST' && parts[3] === 'review' && !parts[4]) {
        const o = object(body);
        const res = await m.reviewDocument(db, scope, { recordId, documentId: text(o.documentId, 'Document', 40), decision: o.decision, comment: o.comment, reviewerId: actor.id, reviewerName: actor.name });
        if (res.error) fail(409, 'INVALID_REVIEW', res.error);
        await audit(res.businessId!, o.decision === 'APPROVED_INTERNAL' ? 'DOCUMENT_APPROVED_INTERNAL' : 'DOCUMENT_CHANGES_REQUESTED', String(o.documentId));
        return { ok: true };
      }
    } catch (e) { if (e instanceof m.ScopeError) fail(403, 'FORBIDDEN', e.message); throw e; }
  }
  if (parts[1] === 'acts') {
    // Validation des modèles d'actes par un juriste local de Legalis Africa (droit « acts », ses pays seulement).
    if (!reviewer.rights.includes('acts')) fail(403, 'FORBIDDEN', 'La validation des modèles d’actes ne fait pas partie de tes droits.');
    const { templatesFor } = await import('./actTemplates');
    const { templateState } = await import('./corporateChange.server');
    const list = templatesFor(reviewer.countries);
    if (method === 'GET' && !parts[2]) {
      const items = [];
      for (const t of list) { const st = await templateState(ctx, t.country, t.type); items.push({ ...t, fingerprint: st.fingerprint, validated: st.validated, last: st.last }); }
      return { items };
    }
    if (method === 'POST' && !parts[2]) {
      const o = object(body);
      const t = list.find(x => x.country === o.country && x.type === o.type);
      if (!t) fail(403, 'FORBIDDEN', 'Ce modèle n’est pas dans tes pays.');
      const st = await templateState(ctx, t!.country, t!.type);
      if (o.fingerprint !== st.fingerprint) fail(409, 'STALE', 'Le modèle a changé depuis ta lecture : recharge la page et relis-le.');
      const decision = o.decision === 'APPROVED' ? 'APPROVED' : o.decision === 'CHANGES_REQUESTED' ? 'CHANGES_REQUESTED' : fail(400, 'INVALID_INPUT', 'Décision inconnue.');
      if (decision === 'APPROVED' && o.confirmed !== true) fail(400, 'CONFIRM_REQUIRED', 'Confirme que tu as relu toutes les variantes au regard de l’OHADA et du droit national.');
      const comment = text(o.comment, 'Commentaire', 2000);
      if (comment.length < 3) fail(400, 'INVALID_INPUT', 'Écris un commentaire (au moins 3 caractères).');
      const { ACTS_BASIS } = await import('./corporateActs');
      const ins = await db.from('act_template_validations').insert({ country: t!.country, change_type: t!.type, basis: ACTS_BASIS, fingerprint: st.fingerprint, decision, comment, reviewer_id: actor.id, reviewer_name: actor.name.slice(0, 160), designation_id: reviewer.id });
      if (ins.error) { console.error('template validation', ins.error.message); fail(409, 'REFUSED', 'Validation refusée : ta désignation ne couvre pas ce pays.'); }
      try {
        const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[];
        const { notifyUsers } = await import('./notify.server');
        await notifyUsers(db, admins.map(a => String(a.user_id)), { title: decision === 'APPROVED' ? 'Modèle d’actes validé' : 'Correction demandée sur un modèle d’actes', body: `${t!.label} · ${actor.name}` });
      } catch (e) { console.error('template notify', (e as Error).message); }
      return { ok: true };
    }
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
