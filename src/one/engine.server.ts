// Server-side business rules for Sankofa One, ported from the original Express API.
// Every call is scoped to a verified user; membership is checked before any read or write.
import type { SupabaseClient } from '@supabase/supabase-js';
import { countryPack } from './countries';
import { intakeColumns, sanitizeIntake } from './intake';
import { FEATURES } from './featureFlags';
import { CAPABILITY_VERSION } from './countryCapability';
import { notifyUsers } from './notify.server';
import { sha256Hex as sha } from './hash';
import { fail, now, object, text, data, validateData } from './engineBase.server';
import type { Row, Actor } from './engineBase.server';
import { makeEngineContext } from './engineContext.server';
import { partnerRoutes } from './enginePartner.server';
import { adminRoutes } from './engineAdmin.server';
import { businessRoutes } from './engineBusiness.server';
export { ApiError, connectors, positiveInteger, validateData, validateLedger, canTransition, ownerOnlyStatus } from './engineBase.server';
export type { Actor } from './engineBase.server';
export { sha };

export function createEngine(db: SupabaseClient<any>, actor: Actor) {
  const ctx = makeEngineContext(db, actor);
  const { q, audit, businessFor, owner, deskRoleOf, actorIsAdmin, deskCtx, session, notifyOwners, funnelEvent, scanProof } = ctx;
  async function handle(method: string, path: string, rawBody: unknown): Promise<unknown> {
    const parts = path.replace(/^\/v2\/?/, '').split('/').filter(Boolean);
    const body = rawBody === undefined ? {} : rawBody;
    // Desk accounts (agency head and agents) reach only the desk and its dossiers; decided here for every request.
    const deskRole = await deskRoleOf();
    if (deskRole && !(await actorIsAdmin())) {
      const { deskRequestAllowed, DESK_ONLY_MESSAGE } = await import('./agencyDesk');
      const ids = parts[0] === 'businesses' && parts[1] ? await (await import('./agencyDesk.server')).deskBusinessIds(deskCtx()) : new Set<string>();
      if (!deskRequestAllowed(method, parts, ids)) fail(403, 'DESK_ONLY', DESK_ONLY_MESSAGE);
    }
    if (parts[0] === 'session' && method === 'GET') return session();
    if (parts[0] === 'businesses' && parts[1] && parts[2] === 'api-grants') {
      // Connected applications: only the owner gives or withdraws access to the business data (Sankofa One API).
      const business = await businessFor(parts[1]); owner(business);
      const { ownerApiGrants } = await import('./apiClients.server');
      const preview = method === 'GET' && parts[3] === 'preview';
      const { result, audit: event } = await ownerApiGrants(db, actor.id, business, method, preview ? undefined : parts[3], preview ? { app: parts[4] ?? '' } : method === 'GET' ? {} : body as Record<string, unknown>);
      if (event) await audit(business.id, event.action, event.target);
      return result;
    }
    if (parts[0] === 'businesses' && parts[1] && parts[2] === 'legal-watch' && method === 'GET') {
      // Automatic legal & tax watch: only items Sankofa One IA sent for this company's country (and OHADA) and legal form.
      const business = await businessFor(parts[1]);
      const { scopesForBusiness, concerns } = await import('./legalWatch');
      const rows = await q(db.from('legal_watch_items').select('id, country, url, host, title, summary, action, category, legal_forms, published_on, sent_at').eq('status', 'SENT').in('country', scopesForBusiness(business.country)).order('sent_at', { ascending: false }).limit(60)) as Row[];
      return rows.filter(r => concerns({ country: r.country, legalForms: r.legal_forms ?? [] }, business)).slice(0, 30)
        .map(r => ({ id: r.id, country: r.country, url: r.url, host: r.host, title: r.title, summary: r.summary ?? {}, action: r.action ?? {}, category: r.category, publishedOn: r.published_on, sentAt: r.sent_at }));
    }
    if (parts[0] === 'businesses' && parts[1] && parts[2] === 'etribcom') {
      // e-TribCom (CI): the owner asks for a statutory modification to be transmitted to the registry, with a mandate.
      const business = await businessFor(parts[1]); owner(business);
      const { ownerList, ownerRequest } = await import('./etribcom.server');
      if (method === 'GET' && !parts[3]) return ownerList(db, business.id);
      if (method === 'POST' && !parts[3]) {
        const t = await ownerRequest(db, actor.id, business, object(body));
        await audit(business.id, 'ETRIBCOM_REQUESTED', t.id);
        const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[];
        try { await notifyUsers(db, admins.map(a => String(a.user_id)), { businessId: business.id, title: 'Modification à transmettre au greffe (e-TribCom)', body: `${business.name} · ${t.reference}` }); } catch (e) { console.error('etribcom staff notify', (e as Error).message); }
        return t;
      }
      fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    }
    if (parts[0] === 'notifications') {
      if (method === 'GET') {
        const rows = await q(db.from('notifications').select('*').eq('user_id', actor.id).order('created_at', { ascending: false }).limit(30)) as Row[];
        return rows.map(n => ({ id: n.id, businessId: n.business_id, title: n.title, body: n.body, readAt: n.read_at, createdAt: n.created_at }));
      }
      if (method === 'POST') {
        await q(db.from('notifications').update({ read_at: now() }).eq('user_id', actor.id).is('read_at', null));
        return { ok: true };
      }
      fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    }
    if (parts[0] === 'api-submissions' && parts[1] === 'accept' && method === 'POST') {
      // A prospect or dossier sent by a partner application enters this account only now, with the person's
      // explicit consent; a dossier stays a DRAFT that the person completes and sends to review (never filed automatically).
      const o = object(body);
      if (o.consent !== true) fail(400, 'CONSENT_REQUIRED', 'Confirme que tu acceptes cette proposition.');
      const token = text(o.token, 'Lien', 80);
      const { claimSubmission, linkSubmission } = await import('./apiSubmissions.server');
      const { row, payload, client } = await claimSubmission(db, token, { id: actor.id, email: actor.email ?? '' }, o.contact);
      const p = payload as Row; const person = p.person as Row;
      const campaign = `api-${client.public_id}`.slice(0, 64);
      if (row.kind === 'LEAD') return { kind: 'LEAD', country: row.country, activity: p.activity, city: p.city, intent: p.intent ?? null, campaign };
      if (!countryPack(row.country)) fail(400, 'UNSUPPORTED_COUNTRY', 'Ce pays ne dispose pas encore d’un contexte préparatoire.');
      const d = p.dossier as Row;
      const id = crypto.randomUUID();
      const intake = sanitizeIntake({ correlationId: crypto.randomUUID(), intent: p.intent, channel: 'partner', campaign, country: row.country });
      await q(db.from('businesses').insert({ id, name: d.companyName, legal_form: d.legalForm, country: row.country, activity: p.activity, city: p.city, status: 'DRAFT', ...intakeColumns(intake, CAPABILITY_VERSION) }));
      await q(db.from('memberships').insert({ user_id: actor.id, business_id: id, role: 'OWNER' }));
      await audit(id, 'BUSINESS_CREATED_DRAFT', id);
      const fields = validateData('formalizations', { companyName: d.companyName, legalForm: d.legalForm, activity: p.activity, city: p.city, manager: `${person.firstName} ${person.lastName}`.slice(0, 160), contact: person.phone ?? person.email, ...(d.capital ? { capital: d.capital } : {}), ...(d.address ? { address: d.address } : {}) });
      const rid = crypto.randomUUID();
      await q(db.from('records').insert({ id: rid, business_id: id, kind: 'formalizations', title: `Création · ${d.companyName}`.slice(0, 160), status: 'DRAFT', data: fields }));
      await audit(id, 'API_SUBMISSION_ACCEPTED', rid);
      // Optional and separate: let the sending application follow the progress (status only, withdrawable in Paramètres).
      let shared = false;
      if (o.shareProgress === true && (client.scopes as string[]).includes('dossiers:read') && (!(client.countries as string[]).length || (client.countries as string[]).includes(row.country))) {
        const g = await q(db.from('api_grants').insert({ client_id: client.id, business_id: id, granted_by: actor.id, scopes: ['dossiers:read'] }).select('id').single()) as Row;
        await audit(id, 'API_GRANT_GIVEN', g.id); shared = true;
      }
      await linkSubmission(db, row.id, { business_id: id, record_id: rid, progress_shared: shared });
      { const { syncBusinessFiscal } = await import('./fiscal.server'); await syncBusinessFiscal(db, { id, country: row.country, legal_form: d.legalForm }).catch(e => console.error('fiscal', e)); }
      return { kind: 'DOSSIER', businessId: id, recordId: rid, progressShared: shared };
    }
    if (parts[0] === 'partner-invite' && parts[1] === 'accept' && method === 'POST') {
      if (!FEATURES.partner_batch_v51) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
      const token = text(object(body).token, 'Invitation', 80);
      const item = await q(db.from('partner_batch_items').select('*, partner_batches(partner_user_id, country)').eq('token_hash', await sha(token)).maybeSingle()) as Row | null;
      if (!item || item.status === 'CANCELLED' || item.status === 'LINKED' && item.user_id !== actor.id) fail(404, 'NOT_FOUND', 'Cette invitation n’est pas valide.');
      if (item.partner_batches?.partner_user_id === actor.id) fail(409, 'INVALID_STATE', 'Ce lien est destiné à l’entrepreneur, pas au partenaire.');
      if (item.status === 'INVITED') {
        if (Date.parse(item.expires_at) < Date.now()) fail(410, 'EXPIRED', 'Cette invitation a expiré. Demande un nouveau lien à ton partenaire.');
        const rows = await q(db.from('partner_batch_items').update({ status: 'ACCEPTED', user_id: actor.id, accepted_at: now() }).eq('id', item.id).eq('status', 'INVITED').select('id')) as Row[];
        if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Invitation déjà utilisée.');
      } else if (item.user_id !== actor.id) fail(409, 'INVALID_STATE', 'Cette invitation a déjà été acceptée par un autre compte.');
      return { itemId: item.id, intent: item.intent, country: item.partner_batches?.country, activity: item.activity, city: item.city, linked: item.status === 'LINKED' };
    }
    if (parts[0] === 'test' && parts[1] === 'signup' && method === 'POST') {
      // Account-creation test mode (Legalis Africa team only): same identity checks as a real sign-up and a preview of
      // the profile the trigger would store. No account, no e-mail, no profile, no audit row; the password is never sent.
      const { data: isAdmin } = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' });
      if (!isAdmin) fail(403, 'FORBIDDEN', 'Le mode test est réservé à l’équipe Legalis Africa.');
      const { signupTestSchema, signupProfilePreview } = await import('./signup');
      const parsed = signupTestSchema.safeParse(object(body));
      if (!parsed.success) fail(400, 'INVALID_INPUT', parsed.error.issues[0]?.message ?? 'Vérifie tes informations.');
      const profile = signupProfilePreview(parsed.data!);
      return { saved: false, emailSent: false, profile: { name: profile.name, email: profile.email } };
    }
    if (parts[0] === 'partner' && parts[1] === 'api') {
      // Partner API inside the partner space: only an approved partner, for its own applications.
      const me = await q(db.from('partner_applications').select('status').eq('user_id', actor.id).maybeSingle()) as Row | null;
      if (me?.status !== 'APPROVED') fail(403, 'FORBIDDEN', 'Accès partenaire non actif.');
      const { partnerApi } = await import('./apiClients.server');
      return partnerApi(db, actor.id, method, parts[2], parts[3], method === 'GET' ? {} : object(body));
    }
    if (parts[0] === 'partner') return partnerRoutes(ctx, method, parts, body);
    if (parts[0] === 'desk') {
      // Guichet numérique des agences : l'agent prépare et suit les dossiers qu'il tient ; le responsable voit tout.
      const { agencyDeskApi } = await import('./agencyDesk.server');
      // GET bodies carry list filters (search, page) for the V6.1 desk screens.
      return agencyDeskApi({ ...deskCtx(), checkDossier: ctx.checkDossier }, method, parts, object(body));
    }
    if (parts[0] === 'desk-handover' && parts[1] === 'accept' && method === 'POST') {
      const { acceptDeskHandover } = await import('./agencyDesk.server');
      return acceptDeskHandover(deskCtx(), object(body));
    }
    if (parts[0] === 'state') {
      // Espace des agents de l'État : accès décidé côté serveur (administration active + convention contresignée).
      const { stateDeskApi } = await import('./stateDesk.server');
      return stateDeskApi({ db, actor, q, fail, audit, notifyOwners, funnelEvent, sha }, method, parts, method === 'GET' ? {} : object(body));
    }
    if (parts[0] === 'admin') return adminRoutes(ctx, method, parts, body);
    if (parts[0] !== 'businesses') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
    return businessRoutes(ctx, method, parts, body);
  }
  return { handle, scanProof };
}
