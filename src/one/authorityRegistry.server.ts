// Lot 4 : registre des lieux de dépôt par ville. Toujours appelé à travers le moteur (rôle et pays vérifiés avant).
import { fail, object, now } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { COUNTRIES } from './countries';
import { foldCity, type Procedure, type RouteKind, type RouteStatus } from './authorityRouting';
import { PROCEDURES, circuitInputError, materialChange, visaError, type Circuit, type CircuitInput, type PublishedCircuit } from './authorityRegistry';

type Scope = { global: boolean; countries: string[] };
const STATUSES: RouteStatus[] = ['AVAILABLE_VALIDATED', 'NEEDS_CONFIRMATION', 'UNAVAILABLE', 'LEGALLY_INAPPLICABLE'];
const today = () => new Date().toISOString().slice(0, 10);
const str = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max + 1) : '';

function readInput(body: unknown): CircuitInput {
  const o = object(body);
  const procedures = Array.isArray(o.procedures) ? [...new Set(o.procedures.filter((p: unknown): p is Procedure => typeof p === 'string' && (PROCEDURES as string[]).includes(p)))] as Procedure[] : [];
  return {
    country: str(o.country, 2).toUpperCase(), cityLabel: str(o.cityLabel, 80), kind: (o.kind === 'REGISTRY_COURT' ? 'REGISTRY_COURT' : o.kind === 'ONE_STOP' ? 'ONE_STOP' : '') as RouteKind,
    authority: str(o.authority, 160), office: str(o.office, 120), court: str(o.court, 160), procedures,
    sourceUrl: str(o.sourceUrl, 500), legalBasis: str(o.legalBasis, 300), checkedOn: str(o.checkedOn, 10), reviewBefore: str(o.reviewBefore, 10), note: str(o.note, 500),
  };
}
const toCircuit = (r: Row): Circuit => ({
  id: r.id, country: r.country, city: r.city, cityLabel: r.city_label, kind: r.route_kind, authority: r.authority, office: r.office ?? '', court: r.court ?? '',
  procedures: r.procedures ?? [], sourceUrl: r.source_url ?? '', legalBasis: r.legal_basis ?? '', checkedOn: r.checked_on ?? '', reviewBefore: r.review_before ?? '', note: r.note ?? '',
  status: r.status, validatedAt: r.validated_at ?? null, revision: Number(r.revision), updatedAt: r.updated_at,
});
const toRow = (i: CircuitInput) => ({
  country: i.country, city: foldCity(i.cityLabel), city_label: i.cityLabel.trim(), route_kind: i.kind, authority: i.authority, office: i.office, court: i.court,
  procedures: i.procedures, source_url: i.sourceUrl, legal_basis: i.legalBasis, checked_on: i.checkedOn || null, review_before: i.reviewBefore || null, note: i.note,
});

/** GET /v2/authority-circuits/:country : voies visées seulement (les propositions en attente restent internes). */
export async function publishedCircuits(ctx: EngineContext, country: string): Promise<PublishedCircuit[]> {
  const { db, q } = ctx;
  if (!COUNTRIES.some(c => c.code === country)) fail(400, 'INVALID_INPUT', 'Pays inconnu.');
  const rows = await q(db.from('authority_circuits').select('*').eq('country', country).not('validated_at', 'is', null).neq('status', 'NEEDS_CONFIRMATION').limit(500)) as Row[];
  return rows.map(r => ({ id: r.id, country: r.country, city: r.city, kind: r.route_kind, authority: r.authority, office: r.office ?? '', court: r.court ?? '', procedures: r.procedures ?? [], status: r.status, sourceUrl: r.source_url ?? '', checkedOn: r.checked_on ?? '', reviewBefore: r.review_before ?? '', note: r.note ?? '' }));
}

/** /v2/admin/authority-circuits… : un admin pays propose dans son pays ; seule l'administration globale donne le visa. */
export async function adminCircuitRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  const allowed = scope.global ? COUNTRIES.map(c => c.code) : scope.countries;
  const inScope = (country: string) => { if (!allowed.includes(country)) fail(403, 'FORBIDDEN', 'Ce pays relève d’un autre administrateur.'); };
  const event = (id: string, action: string, row: Row) => q(db.from('authority_circuit_events').insert({ circuit_id: id, action, actor_id: actor.id, snapshot: row }));
  const load = async (id: string) => {
    if (!/^[0-9a-f-]{36}$/.test(id)) fail(400, 'INVALID_INPUT', 'Voie inconnue.');
    const row = await q(db.from('authority_circuits').select('*').eq('id', id).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Voie introuvable.');
    inScope(row!.country);
    return row!;
  };
  const revisionOf = (b: unknown) => { const r = Number(object(b).revision); if (!Number.isInteger(r) || r < 1) fail(400, 'INVALID_INPUT', 'Version manquante.'); return r; };
  const save = async (id: string, rev: number, patch: Record<string, unknown>, action: string) => {
    const rows = await q(db.from('authority_circuits').update({ ...patch, revision: rev + 1, updated_by: actor.id, updated_at: now() }).eq('id', id).eq('revision', rev).select('*')) as Row[];
    if (!rows.length) fail(409, 'STALE', 'Cette voie a été modifiée entre-temps. Recharge la liste.');
    await event(id, action, rows[0]!);
    return toCircuit(rows[0]!);
  };

  if (method === 'GET' && (!parts[2] || /^[A-Z]{2}$/.test(parts[2]))) {
    const country = parts[2] ?? (allowed.includes('CI') ? 'CI' : allowed[0] ?? '');
    inScope(country);
    const rows = await q(db.from('authority_circuits').select('*').eq('country', country).order('city').order('route_kind').limit(500)) as Row[];
    return { country, countries: allowed, global: scope.global, today: today(), items: rows.map(toCircuit) };
  }
  if (method === 'GET' && parts[2] && parts[3] === 'history') {
    const row = await load(parts[2]);
    const events = await q(db.from('authority_circuit_events').select('action, actor_id, created_at, snapshot').eq('circuit_id', row.id).order('created_at', { ascending: false }).limit(50)) as Row[];
    return events.map(e => ({ action: e.action, mine: e.actor_id === actor.id, at: e.created_at, status: e.snapshot?.status ?? '' }));
  }
  if (method === 'POST' && !parts[2]) {
    const input = readInput(body);
    const err = circuitInputError(input, today());
    if (err) fail(400, 'INVALID_INPUT', err);
    inScope(input.country);
    const { data: row, error } = await db.from('authority_circuits').insert({ ...toRow(input), status: 'NEEDS_CONFIRMATION', created_by: actor.id, updated_by: actor.id }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'DUPLICATE', 'Cette voie existe déjà pour cette ville.'); console.error('authority circuit', error.message); fail(500, 'INTERNAL_ERROR', 'Réessaie plus tard.'); }
    await event(row.id, 'PROPOSED', row);
    return toCircuit(row);
  }
  if (method === 'POST' && parts[2] && parts[3] === 'update') {
    const row = await load(parts[2]);
    const input = readInput(body);
    const err = circuitInputError(input, today());
    if (err) fail(400, 'INVALID_INPUT', err);
    inScope(input.country);
    const current = toCircuit(row);
    // Un changement de fond retire le visa : la voie redevient « à vérifier ».
    const reset = materialChange(current, input);
    return save(row.id, revisionOf(body), { ...toRow(input), ...(reset ? { status: 'NEEDS_CONFIRMATION', validated_by: null, validated_at: null } : {}) }, reset ? 'EDITED_VISA_REMOVED' : 'EDITED');
  }
  if (method === 'POST' && parts[2] && parts[3] === 'visa') {
    const row = await load(parts[2]);
    const target = String(object(body).status) as RouteStatus;
    if (!STATUSES.includes(target)) fail(400, 'INVALID_INPUT', 'État inconnu.');
    const err = visaError(toCircuit(row), target, { global: scope.global, today: today() });
    if (err) fail(400, 'INVALID_INPUT', err);
    const visa = target === 'NEEDS_CONFIRMATION' ? { validated_by: null, validated_at: null } : { validated_by: actor.id, validated_at: now() };
    return save(row.id, revisionOf(body), { status: target, ...visa }, target === 'NEEDS_CONFIRMATION' ? 'VISA_REMOVED' : `VISA_${target}`);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
