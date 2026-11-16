// États financiers, lot 1 : dossiers par exercice (lecture pour les membres, ouverture par le dirigeant).
// Sans abonnement : seule l'immatriculation (preuve officielle) est demandée. Aucun paiement, aucun état produit à ce stade.
import { b64decode, fail, object } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import type { Business } from './types';
import { EF_RULEPACK, EF_STATUS_LABEL, efEligibility, efFiscalYearError, type EfStatus } from './financialStatements';
import { EF_IMPORT_VERSION, EF_MAX_FILE_BYTES, EF_SOURCE_LABEL, analyzeSource, decodeText, detectFileFormat, isEfSourceKind, parseDelimited, type EfSourceKind, type Grid } from './efImport';
import { sha256Hex as sha } from './hash';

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
  if (parts[3]) return caseRoutes(ctx, business, Boolean(staff), open, method, parts, body);
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

// ---------- Lot 2 : sources (balance N, N-1, grand livre) et contrôles C01–C12 ----------
const sourceView = (r: Row) => ({
  id: r.id as string, kind: r.kind as EfSourceKind, kindLabel: EF_SOURCE_LABEL[r.kind as EfSourceKind], fileName: r.file_name as string, format: r.file_format as string,
  sha256: r.file_sha256 as string, lineCount: Number(r.line_count), skipped: Array.isArray(r.skipped_rows) ? (r.skipped_rows as unknown[]).length : 0,
  totals: r.totals as Record<string, number>, createdAt: r.created_at as string,
});
const META = 'id, case_id, kind, file_name, file_format, file_sha256, line_count, skipped_rows, totals, created_at';

async function caseRoutes(ctx: EngineContext, business: Business, staff: boolean, open: boolean, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q, audit, owner } = ctx;
  const bid = business.id;
  const caseId = String(parts[3]).slice(0, 40);
  const row = await q(db.from('financial_statement_cases').select('*').eq('id', caseId).eq('business_id', bid).maybeSingle()) as Row | null;
  if (!row) fail(404, 'NOT_FOUND', 'Dossier introuvable.');
  const c = row!;

  if (method === 'GET' && !parts[4]) {
    const history = await q(db.from('financial_statement_sources').select(META).eq('case_id', caseId).order('created_at', { ascending: false }).limit(60)) as Row[];
    const latest = new Map<string, string>();
    for (const h of history) if (!latest.has(h.kind as string)) latest.set(h.kind as string, h.id as string);
    const full = latest.size ? await q(db.from('financial_statement_sources').select('id, kind, lines, totals, column_map').in('id', [...latest.values()])) as Row[] : [];
    const { runEfChecks, efChecksSummary } = await import('./efChecks');
    const [forms, tax] = await Promise.all([
      q(db.from('records').select('kind,status').eq('business_id', bid).eq('kind', 'formalizations')) as Promise<{ kind: string; status: string }[]>,
      q(db.from('tax_profiles').select('taxpayer_id').eq('business_id', bid).maybeSingle()) as Promise<Row | null>,
    ]);
    const { companyFormed } = await import('./payments');
    const input = (kind: EfSourceKind) => {
      const f = full.find(x => x.kind === kind); if (!f) return null;
      const meta = (f.column_map ?? {}) as { hasOpening?: boolean; hasMovements?: boolean; yearsSeen?: number[]; currencyHints?: string[] };
      return { lines: f.lines as never[], hasOpening: Boolean(meta.hasOpening), hasMovements: Boolean(meta.hasMovements), yearsSeen: meta.yearsSeen ?? [], currencyHints: meta.currencyHints ?? [] };
    };
    const checks = runEfChecks({
      fiscalYear: Number(c.fiscal_year), regime: c.regime as 'SMT' | 'NORMAL', rulepack: String(c.rulepack_version), expectedRulepack: EF_RULEPACK, firstFiscalYear: Boolean(c.first_fiscal_year),
      identity: { formed: companyFormed(forms), taxpayerId: Boolean(tax?.taxpayer_id) },
      n: input('BALANCE_N'), n1: input('BALANCE_N1'), gl: input('GRAND_LIVRE'),
    });
    return { case: { ...view(c), firstFiscalYear: Boolean(c.first_fiscal_year) }, sources: history.map(h => ({ ...sourceView(h), active: latest.get(h.kind as string) === h.id })), checks, summary: efChecksSummary(checks), checksVersion: (await import('./efChecks')).EF_CHECKS_VERSION, open };
  }

  if (method !== 'POST') fail(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
  owner(business);
  if (!open) fail(403, 'FEATURE_OFF', 'Ce service n’est pas encore ouvert.');
  if (c.status === 'ANNULE') fail(409, 'INVALID_STATE', 'Ce dossier est annulé.');
  void staff;

  if (parts[4] === 'first-year') {
    const o = object(body);
    if (typeof o.value !== 'boolean') fail(400, 'INVALID_INPUT', 'Choix invalide.');
    const revision = Number(c.revision);
    if (Number(o.revision) !== revision) fail(409, 'STALE_REVISION', 'Le dossier a changé entre-temps. Recharge la page.');
    const updated = await q(db.from('financial_statement_cases').update({ first_fiscal_year: o.value, revision: revision + 1, updated_at: new Date().toISOString() }).eq('id', caseId).eq('revision', revision).select('*')) as Row[];
    if (!updated.length) fail(409, 'STALE_REVISION', 'Le dossier a changé entre-temps. Recharge la page.');
    await audit(bid, o.value ? 'EF_FIRST_YEAR_DECLARED' : 'EF_FIRST_YEAR_WITHDRAWN', caseId);
    return { ...view(updated[0]!), firstFiscalYear: o.value };
  }

  if (parts[4] === 'sources') {
    const o = object(body);
    if (!isEfSourceKind(o.kind)) fail(400, 'INVALID_INPUT', 'Choisis le type de fichier.');
    const kind = o.kind as EfSourceKind;
    const clientRequestId = String(o.clientRequestId ?? '');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(clientRequestId)) fail(400, 'INVALID_INPUT', 'Requête invalide : recharge la page.');
    const again = await q(db.from('financial_statement_sources').select(META).eq('case_id', caseId).eq('client_request_id', clientRequestId).maybeSingle()) as Row | null;
    if (again) return sourceView(again);
    const fileName = String(o.fileName ?? '').replace(/[\u0000-\u001f/\\]/g, '').trim().slice(0, 200) || 'import';
    const b64 = o.contentBase64;
    if (typeof b64 !== 'string' || b64.length > Math.ceil(EF_MAX_FILE_BYTES / 3) * 4 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail(400, 'INVALID_FILE', 'Fichier invalide ou supérieur à 5 Mo.');
    const bytes = b64decode(b64 as string);
    if (!bytes.length || bytes.length > EF_MAX_FILE_BYTES) fail(400, 'INVALID_FILE', 'Le fichier doit faire entre 1 octet et 5 Mo.');
    const format = detectFileFormat(bytes);
    if (!format) fail(400, 'INVALID_FILE', 'Formats acceptés : Excel (.xlsx), CSV ou texte (.txt). Les anciens fichiers .xls doivent être enregistrés en .xlsx.');
    const checksum = await sha(bytes);
    const dup = await q(db.from('financial_statement_sources').select('created_at').eq('case_id', caseId).eq('kind', kind).eq('file_sha256', checksum).maybeSingle()) as Row | null;
    if (dup) fail(409, 'DUPLICATE_FILE', 'Ce fichier est déjà importé pour ce dossier.');
    let grid: Grid, encoding: string | null = null;
    if (format === 'XLSX') {
      const { readXlsxGrid, XlsxError } = await import('./efXlsx');
      try { grid = readXlsxGrid(bytes); } catch (e) { fail(400, 'INVALID_FILE', e instanceof XlsxError ? e.message : 'Ce fichier Excel est illisible.'); }
    } else { const t = decodeText(bytes); encoding = t.encoding; grid = parseDelimited(t.text); }
    const override = o.mapping && typeof o.mapping === 'object' ? { headerRow: Number((o.mapping as Row).headerRow), columns: Object.fromEntries(Object.entries(((o.mapping as Row).columns ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Number(v)])) } : undefined;
    const a = analyzeSource(kind, grid!, override);
    if (!a.ok) fail(422, a.code, a.message);
    if (a.rejects.length) fail(422, 'REJECTED_ROWS', 'Des lignes sont illisibles. Corrige le fichier puis réessaie : rien n’a été importé.', { rejects: a.rejects.slice(0, 50), total: a.rejects.length });
    if (kind !== 'GRAND_LIVRE' && !a.balance.length || kind === 'GRAND_LIVRE' && !a.ledger.length) fail(422, 'EMPTY', 'Aucune ligne de compte n’a été trouvée.');
    // Fichier d'origine conservé tel quel (jamais modifié), puis la source normalisée ; le journal de l'entreprise n'est pas touché.
    const storagePath = `${bid}/ef/${caseId}/${kind}-${checksum}`;
    const up = await db.storage.from('documents').upload(storagePath, bytes, { contentType: format === 'XLSX' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv', upsert: false });
    if (up.error && !/exists|duplicate/i.test(up.error.message)) { console.error('ef storage', up.error.message); fail(500, 'INTERNAL_ERROR', 'Le fichier n’a pas pu être enregistré. Réessaie.'); }
    const { data: inserted, error } = await db.from('financial_statement_sources').insert({
      case_id: caseId, business_id: bid, kind, file_name: fileName, file_format: format, file_sha256: checksum, file_size: bytes.length, storage_path: storagePath, encoding,
      column_map: { headerRow: a.headerRow, columns: a.columns, headers: a.headers.slice(0, 40), hasOpening: a.hasOpening, hasMovements: a.hasMovements, closingSource: a.closingSource, yearsSeen: a.yearsSeen, currencyHints: a.currencyHints, warnings: a.warnings.slice(0, 100) },
      line_count: kind === 'GRAND_LIVRE' ? a.ledger.length : a.balance.length, skipped_rows: a.skipped.slice(0, 500), totals: a.totals,
      lines: kind === 'GRAND_LIVRE' ? a.ledger : a.balance, import_version: EF_IMPORT_VERSION, client_request_id: clientRequestId, created_by: actor.id,
    }).select(META).single();
    if (error) {
      if (error.code === '23505') fail(409, 'DUPLICATE_FILE', 'Ce fichier est déjà importé pour ce dossier.');
      console.error('ef source insert', error.message); fail(500, 'INTERNAL_ERROR', 'L’import n’a pas pu être enregistré. Réessaie.');
    }
    await audit(bid, 'EF_SOURCE_IMPORTED', String((inserted as Row).id));
    return sourceView(inserted as Row);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
