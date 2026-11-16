// États financiers, lot 1 : dossiers par exercice (lecture pour les membres, ouverture par le dirigeant).
// Sans abonnement : seule l'immatriculation (preuve officielle) est demandée. Aucun paiement, aucun état produit à ce stade.
import { fail, object } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import type { Business } from './types';
import { EF_RULEPACK, EF_STATUS_LABEL, efEligibility, efFiscalYearError, type EfStatus } from './financialStatements';

const view = (r: Row) => ({
  id: r.id as string, fiscalYear: Number(r.fiscal_year), sector: r.sector as string, turnoverHT: Number(r.turnover_ht), optionNormal: Boolean(r.option_normal),
  regime: r.regime as 'SMT' | 'NORMAL', reasons: ((r.eligibility as { reasons?: string[] })?.reasons ?? []), rulepackVersion: r.rulepack_version as string,
  status: r.status as EfStatus, statusLabel: EF_STATUS_LABEL[r.status as EfStatus], createdAt: r.created_at as string, revision: Number(r.revision),
});

export async function financialStatementRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q, audit, owner } = ctx;
  const bid = business.id;
  const { data: staff } = await db.rpc('has_role', { _user_id: actor.id, _role: 'admin' });
  const { switchOn } = await import('./switches.server');
  const open = Boolean(staff) || await switchOn(db, 'financial_statements');
  if (method === 'GET' && !parts[3]) {
    const rows = await q(db.from('financial_statement_cases').select('*').eq('business_id', bid).order('fiscal_year', { ascending: false }).limit(20)) as Row[];
    return { open, cases: rows.map(view) };
  }
  if (method === 'POST' && !parts[3]) {
    owner(business);
    if (!open) fail(403, 'FEATURE_OFF', 'Ce service n’est pas encore ouvert. Tu peux déjà voir quel système s’applique à ton entreprise.');
    if (!staff) {
      const { companyFormed } = await import('./payments');
      const forms = await q(db.from('records').select('kind,status').eq('business_id', bid).eq('kind', 'formalizations')) as { kind: string; status: string }[];
      if (!companyFormed(forms)) fail(403, 'COMPANY_NOT_FORMED', 'Ce service est réservé aux entreprises immatriculées (preuve officielle enregistrée).');
    }
    const o = object(body);
    const yearErr = efFiscalYearError(o.fiscalYear); if (yearErr) fail(400, 'INVALID_INPUT', yearErr);
    const clientRequestId = String(o.clientRequestId ?? '');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(clientRequestId)) fail(400, 'INVALID_INPUT', 'Requête invalide : recharge la page.');
    const elig = efEligibility({ country: business.country, sector: o.sector, turnoverHT: o.turnoverHT, optionNormal: o.optionNormal === true });
    if (!elig.ok) fail(elig.code === 'INVALID_INPUT' ? 400 : 409, elig.code, elig.message);
    // Same request sent twice (double tap, network retry): the same folder comes back.
    const again = await q(db.from('financial_statement_cases').select('*').eq('business_id', bid).eq('client_request_id', clientRequestId).maybeSingle()) as Row | null;
    if (again) return view(again);
    const year = Number(o.fiscalYear);
    const existing = await q(db.from('financial_statement_cases').select('id').eq('business_id', bid).eq('fiscal_year', year).neq('status', 'ANNULE').maybeSingle()) as Row | null;
    if (existing) fail(409, 'ALREADY_OPEN', `Un dossier existe déjà pour l’exercice ${year}.`);
    const { data: row, error } = await db.from('financial_statement_cases').insert({
      business_id: bid, country: business.country, fiscal_year: year, sector: o.sector, turnover_ht: Number(o.turnoverHT), option_normal: o.optionNormal === true,
      regime: elig.regime, eligibility: { reasons: elig.reasons, humanReview: elig.humanReview, at: new Date().toISOString() }, rulepack_version: EF_RULEPACK,
      client_request_id: clientRequestId, created_by: actor.id,
    }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'ALREADY_OPEN', `Un dossier existe déjà pour l’exercice ${year}.`); console.error('ef insert', error.message); fail(500, 'INTERNAL_ERROR', 'Le dossier n’a pas pu être ouvert. Réessaie.'); }
    await audit(bid, 'EF_CASE_OPENED', String((row as Row).id));
    return view(row as Row);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
