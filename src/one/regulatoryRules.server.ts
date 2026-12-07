// Server-only (Lot B, F21) : règles versionnées et second relecteur. Appelé par le moteur après contrôle du rôle ;
// chaque fonction ré-applique le périmètre pays et la règle des deux personnes. Rien n'est jamais effacé.
import type { SupabaseClient } from '@supabase/supabase-js';
import { sha256Hex } from './hash';
import { REVIEWER_RIGHTS, RULE_CATEGORIES, canActOnCountry, draftFingerprintInput, parseDraft, rollbackPlan, ruleAt, runCases, transitionError, type ReviewerRight, type RuleActor, type RuleVersion } from './regulatoryRules';

type Db = SupabaseClient<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows
type Row = any;
export class RuleError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
const bad = (status: number, code: string, message: string): never => { throw new RuleError(status, code, message); };
async function run<T = Row>(p: PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>): Promise<T> {
  const r = await p;
  if (r.error) { const e = new Error(r.error.message) as Error & { code?: string }; if (r.error.code) e.code = r.error.code; throw e; }
  return r.data as T;
}
const today = () => new Date().toISOString().slice(0, 10);
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : '';

export const toVersion = (r: Row): RuleVersion & Record<string, unknown> => ({
  id: r.id, version: r.version, status: r.status, body: r.body, cases: r.cases ?? [], sourceTitle: r.source_title, sourceUrl: r.source_url ?? null,
  effectiveFrom: r.effective_from, effectiveTo: r.effective_to ?? null, checksum: r.checksum, authorId: r.author_id, approvedBy: r.approved_by ?? null, publishedBy: r.published_by ?? null,
  authorName: r.author_name ?? '', approvedName: r.approved_name ?? null, approvedAt: r.approved_at ?? null, publishedName: r.published_name ?? null, publishedAt: r.published_at ?? null,
  retiredAt: r.retired_at ?? null, retiredNote: r.retired_note ?? null, aiAssisted: Boolean(r.ai_assisted), createdAt: r.created_at,
});

/** Second relecteur actif (ou null). */
export async function reviewerOf(db: Db, userId: string): Promise<{ id: string; countries: string[]; rights: ReviewerRight[] } | null> {
  const { data, error } = await db.from('reviewer_designations').select('id, countries, rights').eq('user_id', userId).is('revoked_at', null).maybeSingle();
  // A read failure is not « not a reviewer ».
  if (error) throw new Error(`reviewer check ${error.code}`);
  if (!data) return null;
  return { id: data.id, countries: (data.countries ?? []).filter((c: string) => /^[A-Z]{2}$/.test(c)), rights: (data.rights ?? []).filter((r: string) => (REVIEWER_RIGHTS as readonly string[]).includes(r)) as ReviewerRight[] };
}

async function event(db: Db, ruleId: string, versionId: string | null, action: string, actor: { id: string; name: string }, note = '') {
  await run(db.from('regulatory_rule_events').insert({ rule_id: ruleId, version_id: versionId, action, actor_id: actor.id, actor_name: actor.name.slice(0, 160), note: note.slice(0, 1000) }));
}

async function loadRule(db: Db, actor: RuleActor, ruleId: string) {
  const rule = await run<Row | null>(db.from('regulatory_rules').select('*').eq('id', ruleId).maybeSingle());
  if (!rule) bad(404, 'NOT_FOUND', 'Règle introuvable.');
  if (!canActOnCountry(actor, rule.country)) bad(403, 'FORBIDDEN', 'Cette règle relève d’un autre pays.');
  const versions = await run<Row[]>(db.from('regulatory_rule_versions').select('*').eq('rule_id', ruleId).order('version'));
  return { rule, versions };
}

/** Liste des règles du périmètre, avec versions, résultats des cas témoins et journal récent. */
export async function listRules(db: Db, actor: RuleActor) {
  let query = db.from('regulatory_rules').select('*').order('created_at', { ascending: false }).limit(200);
  if (actor.countries !== 'ALL') query = query.in('country', actor.countries.length ? actor.countries : ['--']);
  const rules = await run<Row[]>(query);
  const ids = rules.map(r => r.id);
  const [versions, events] = ids.length ? await Promise.all([
    run<Row[]>(db.from('regulatory_rule_versions').select('*').in('rule_id', ids).order('version')),
    run<Row[]>(db.from('regulatory_rule_events').select('rule_id, version_id, action, actor_name, note, created_at').in('rule_id', ids).order('created_at', { ascending: false }).limit(400)),
  ]) : [[], []];
  const day = today();
  return { me: actor.id, today: day, rules: rules.map(r => {
    const vs = versions.filter(v => v.rule_id === r.id).map(toVersion);
    const current = ruleAt(vs, day);
    return { id: r.id, key: r.rule_key, country: r.country, authority: r.authority, category: r.category, legalForm: r.legal_form, title: r.title, createdAt: r.created_at,
      currentVersionId: current?.id ?? null,
      versions: vs.map(v => ({ ...v, results: runCases(v.body, v.cases) })),
      events: events.filter(e => e.rule_id === r.id).slice(0, 20).map(e => ({ versionId: e.version_id, action: e.action, actorName: e.actor_name, note: e.note, createdAt: e.created_at })) };
  }) };
}

async function fingerprint(d: ReturnType<typeof parseDraft>) {
  if ('error' in d) bad(400, 'INVALID_INPUT', d.error);
  const v = (d as { value: import('./regulatoryRules').DraftInput }).value;
  return { v, checksum: await sha256Hex(draftFingerprintInput(v)) };
}
const versionRow = (v: import('./regulatoryRules').DraftInput, checksum: string) => ({ body: v.body, cases: v.cases, source_title: v.sourceTitle, source_url: v.sourceUrl, effective_from: v.effectiveFrom, effective_to: v.effectiveTo, checksum, ai_assisted: v.aiAssisted });

/** Nouvelle règle + version 1 en brouillon. */
export async function createRule(db: Db, actor: RuleActor & { name: string }, raw: Row) {
  if (!actor.rights.includes('rules')) bad(403, 'FORBIDDEN', 'Tu n’as pas le droit d’écrire des règles.');
  const key = clean(raw.key, 80).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,79}$/.test(key)) bad(400, 'INVALID_INPUT', 'Identifiant : lettres minuscules, chiffres, points ou tirets (3 caractères au moins).');
  const country = clean(raw.country, 5).toUpperCase();
  if (!/^([A-Z]{2}|OHADA)$/.test(country)) bad(400, 'INVALID_INPUT', 'Pays inconnu.');
  if (!canActOnCountry(actor, country)) bad(403, 'FORBIDDEN', 'Ce pays ne fait pas partie de ton périmètre.');
  const category = clean(raw.category, 40);
  if (!(RULE_CATEGORIES as readonly string[]).includes(category)) bad(400, 'INVALID_INPUT', 'Catégorie inconnue.');
  const title = clean(raw.title, 200), authority = clean(raw.authority, 160), legalForm = clean(raw.legalForm, 40) || null;
  if (title.length < 3 || authority.length < 2) bad(400, 'INVALID_INPUT', 'Indique le titre et l’autorité.');
  const { v, checksum } = await fingerprint(parseDraft(raw.draft));
  let rule: Row;
  try { rule = await run(db.from('regulatory_rules').insert({ rule_key: key, country, authority, category, legal_form: legalForm, title, created_by: actor.id }).select('*').single()); }
  catch (e) { if ((e as { code?: string }).code === '23505') bad(409, 'DUPLICATE', 'Une règle porte déjà cet identifiant.'); throw e; }
  const ver = await run<Row>(db.from('regulatory_rule_versions').insert({ rule_id: rule.id, version: 1, status: 'DRAFT', author_id: actor.id, author_name: actor.name.slice(0, 160), ...versionRow(v, checksum) }).select('id').single());
  await event(db, rule.id, ver.id, 'CREATED', actor);
  return { id: rule.id, versionId: ver.id };
}

/** Brouillon : modifie le brouillon de l'auteur, sinon crée la version suivante (jamais de réécriture d'une version envoyée). */
export async function saveDraft(db: Db, actor: RuleActor & { name: string }, ruleId: string, raw: unknown) {
  if (!actor.rights.includes('rules')) bad(403, 'FORBIDDEN', 'Tu n’as pas le droit d’écrire des règles.');
  const { versions } = await loadRule(db, actor, ruleId);
  const { v, checksum } = await fingerprint(parseDraft(raw));
  const open = versions.find(x => x.status === 'DRAFT' || x.status === 'IN_REVIEW' || x.status === 'APPROVED');
  if (open && open.status !== 'DRAFT') bad(409, 'IN_PROGRESS', 'Une version est déjà en relecture ou approuvée : termine-la d’abord.');
  if (open) {
    if (open.author_id !== actor.id) bad(409, 'NOT_AUTHOR', 'Ce brouillon a été écrit par une autre personne.');
    const rows = await run<Row[]>(db.from('regulatory_rule_versions').update(versionRow(v, checksum)).eq('id', open.id).eq('status', 'DRAFT').select('id'));
    if (!rows.length) bad(409, 'INVALID_STATE', 'Ce brouillon vient de changer : recharge la page.');
    await event(db, ruleId, open.id, 'DRAFT_EDITED', actor);
    return { versionId: open.id };
  }
  const next = Math.max(0, ...versions.map(x => Number(x.version))) + 1;
  try {
    const ver = await run<Row>(db.from('regulatory_rule_versions').insert({ rule_id: ruleId, version: next, status: 'DRAFT', author_id: actor.id, author_name: actor.name.slice(0, 160), ...versionRow(v, checksum) }).select('id').single());
    await event(db, ruleId, ver.id, 'NEW_VERSION', actor);
    return { versionId: ver.id };
  } catch (e) { if ((e as { code?: string }).code === '23505') bad(409, 'INVALID_STATE', 'Une autre version vient d’être créée : recharge la page.'); throw e; }
}

const NEXT: Record<'submit' | 'approve' | 'send_back' | 'publish', [string, string, string]> = {
  submit: ['DRAFT', 'IN_REVIEW', 'SUBMITTED'], approve: ['IN_REVIEW', 'APPROVED', 'APPROVED'], send_back: ['IN_REVIEW', 'DRAFT', 'SENT_BACK'], publish: ['APPROVED', 'PUBLISHED', 'PUBLISHED'],
};

/** Étapes d'une version (mise à jour conditionnelle : deux clics simultanés n'en font qu'un). */
export async function moveVersion(db: Db, actor: RuleActor & { name: string }, ruleId: string, versionId: string, action: 'submit' | 'approve' | 'send_back' | 'publish' | 'retire', note: unknown) {
  const { versions } = await loadRule(db, actor, ruleId);
  const row = versions.find(x => x.id === versionId);
  if (!row) bad(404, 'NOT_FOUND', 'Version introuvable.');
  const v = toVersion(row);
  const err = transitionError(action, v, actor);
  if (err) bad(409, 'INVALID_TRANSITION', err);
  const text = clean(note, 1000);
  if ((action === 'send_back' || action === 'retire') && text.length < 5) bad(400, 'INVALID_INPUT', 'Explique la raison en quelques mots.');
  const stamp = new Date().toISOString();
  let patch: Record<string, unknown>; let from: string; let label: string;
  if (action === 'retire') { from = v.status; label = 'RETIRED'; patch = { status: 'RETIRED', retired_by: actor.id, retired_at: stamp, retired_note: text }; }
  else {
    const [f, to, l] = NEXT[action]; from = f; label = l;
    patch = { status: to, ...(action === 'submit' ? { submitted_at: stamp } : {}), ...(action === 'approve' ? { approved_by: actor.id, approved_name: actor.name.slice(0, 160), approved_at: stamp } : {}),
      ...(action === 'send_back' ? { approved_by: null, approved_name: null, approved_at: null } : {}), ...(action === 'publish' ? { published_by: actor.id, published_name: actor.name.slice(0, 160), published_at: stamp } : {}) };
  }
  const rows = await run<Row[]>(db.from('regulatory_rule_versions').update(patch).eq('id', versionId).eq('status', from).select('id'));
  if (!rows.length) bad(409, 'INVALID_STATE', 'Cette version vient de changer : recharge la page.');
  await event(db, ruleId, versionId, label, actor, text);
  return { ok: true };
}

/** Retour arrière : la version en vigueur est retirée, la précédente version publiée s'applique de nouveau. */
export async function rollbackRule(db: Db, actor: RuleActor & { name: string }, ruleId: string, note: unknown) {
  if (!actor.rights.includes('publish')) bad(403, 'FORBIDDEN', 'Tu n’as pas le droit de publier ou retirer des règles.');
  const { versions } = await loadRule(db, actor, ruleId);
  const text = clean(note, 1000);
  if (text.length < 5) bad(400, 'INVALID_INPUT', 'Explique la raison du retour arrière.');
  const plan = rollbackPlan(versions.map(toVersion), today());
  if ('error' in plan) bad(409, 'NO_PREVIOUS', plan.error);
  const { retire, back } = plan as { retire: RuleVersion; back: RuleVersion };
  const rows = await run<Row[]>(db.from('regulatory_rule_versions').update({ status: 'RETIRED', retired_by: actor.id, retired_at: new Date().toISOString(), retired_note: `Retour à la v${back.version} : ${text}` }).eq('id', retire.id).eq('status', 'PUBLISHED').select('id'));
  if (!rows.length) bad(409, 'INVALID_STATE', 'Cette version vient de changer : recharge la page.');
  await event(db, ruleId, retire.id, 'ROLLBACK', actor, `v${retire.version} → v${back.version} : ${text}`);
  return { retired: retire.version, current: back.version };
}

/**
 * Pour produire un acte (Lot C1) : version publiée en vigueur à la date du dossier, sinon refus.
 * Interrupteur coupé ⇒ aucun acte ne s'appuie sur les règles versionnées.
 */
export async function ruleForAct(db: Db, key: string, day: string): Promise<{ ok: true; version: RuleVersion; ruleId: string } | { ok: false; reason: 'SWITCH_OFF' | 'UNKNOWN_RULE' | 'NO_PUBLISHED_RULE' }> {
  const { switchOn } = await import('./switches.server');
  if (!(await switchOn(db, 'regulatory_rules_for_acts'))) return { ok: false, reason: 'SWITCH_OFF' };
  const rule = await run<Row | null>(db.from('regulatory_rules').select('id').eq('rule_key', key).maybeSingle());
  if (!rule) return { ok: false, reason: 'UNKNOWN_RULE' };
  const versions = (await run<Row[]>(db.from('regulatory_rule_versions').select('*').eq('rule_id', rule.id))).map(toVersion);
  const v = ruleAt(versions, day);
  return v ? { ok: true, version: v, ruleId: rule.id } : { ok: false, reason: 'NO_PUBLISHED_RULE' };
}

/** Garde la règle appliquée à un dossier ; une deuxième application renvoie la première, sans la changer. */
export async function recordRuleApplication(db: Db, o: { recordId: string; businessId: string; key: string; version: RuleVersion; referenceDate: string }) {
  const row = { record_id: o.recordId, business_id: o.businessId, rule_key: o.key, rule_version_id: o.version.id, version: o.version.version, checksum: o.version.checksum, reference_date: o.referenceDate };
  const { error } = await db.from('rule_applications').insert(row);
  if (error && error.code !== '23505') throw new Error(error.message);
  const kept = await run<Row>(db.from('rule_applications').select('rule_version_id, version, checksum, reference_date').eq('record_id', o.recordId).eq('rule_key', o.key).single());
  return { versionId: kept.rule_version_id as string, version: Number(kept.version), checksum: String(kept.checksum), referenceDate: String(kept.reference_date), duplicate: Boolean(error) };
}

/** Désignations (administrateur global seulement, vérifié par l'appelant). */
export async function listReviewers(db: Db) {
  const rows = await run<Row[]>(db.from('reviewer_designations').select('*').order('created_at', { ascending: false }).limit(50));
  return rows.map(r => ({ id: r.id, userId: r.user_id, name: r.name, email: r.email, countries: r.countries, rights: r.rights, note: r.note, createdAt: r.created_at, revokedAt: r.revoked_at }));
}
export async function designateReviewer(db: Db, actor: { id: string; name: string }, raw: Row) {
  const email = clean(raw.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad(400, 'INVALID_INPUT', 'Adresse e-mail invalide.');
  const countries = [...new Set((Array.isArray(raw.countries) ? raw.countries : []).map((c: unknown) => clean(c, 2).toUpperCase()).filter((c: string) => /^[A-Z]{2}$/.test(c)))];
  if (!countries.length) bad(400, 'INVALID_INPUT', 'Choisis au moins un pays.');
  const rights = [...new Set((Array.isArray(raw.rights) ? raw.rights : []).filter((r: unknown) => (REVIEWER_RIGHTS as readonly unknown[]).includes(r)))] as string[];
  if (!rights.length) bad(400, 'INVALID_INPUT', 'Choisis au moins un droit.');
  const { confirmedProfileByEmail } = await import('./profileLookup.server');
  const profile = await confirmedProfileByEmail(db as never, email) as Row | null;
  if (!profile) bad(404, 'NO_ACCOUNT', 'Aucun compte SANKOFA ONE avec cette adresse : la personne doit d’abord s’inscrire.');
  if (profile.id === actor.id) bad(409, 'SELF', 'Le second relecteur doit être une autre personne que toi.');
  const { data: isAdmin, error: isAdminErr } = await db.rpc('has_role', { _user_id: profile.id, _role: 'admin' });
  // Unreadable role: stop instead of treating an admin as a client (or the reverse).
  if (isAdminErr) throw new Error(`role check ${isAdminErr.code}`);
  if (isAdmin) bad(409, 'ALREADY_ADMIN', 'Cette personne est déjà administrateur.');
  try {
    const row = await run<Row>(db.from('reviewer_designations').insert({ user_id: profile.id, name: String(profile.name ?? '').slice(0, 160), email: String(profile.email ?? email).slice(0, 254), countries, rights, note: clean(raw.note, 500), designated_by: actor.id }).select('id').single());
    return { id: row.id as string, userId: profile.id as string, name: String(profile.name ?? '') };
  } catch (e) { if ((e as { code?: string }).code === '23505') bad(409, 'DUPLICATE', 'Cette personne est déjà second relecteur : retire d’abord sa désignation pour la changer.'); throw e; }
}
export async function revokeReviewer(db: Db, actor: { id: string }, id: string) {
  const rows = await run<Row[]>(db.from('reviewer_designations').update({ revoked_at: new Date().toISOString(), revoked_by: actor.id }).eq('id', id).is('revoked_at', null).select('user_id'));
  if (!rows.length) bad(409, 'INVALID_STATE', 'Cette désignation est déjà retirée.');
  return { userId: rows[0].user_id as string };
}

/** Routes partagées (back-office et espace Relecture). `sub` = morceaux après « rules ». */
export async function rulesRoutes(db: Db, actor: RuleActor & { name: string }, method: string, sub: string[], body: Row) {
  if (method === 'GET' && !sub.length) return listRules(db, actor);
  if (method !== 'POST') bad(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  if (!sub.length) return createRule(db, actor, body);
  const ruleId = clean(sub[0], 40);
  if (sub[1] === 'draft' && !sub[2]) return saveDraft(db, actor, ruleId, body);
  if (sub[1] === 'rollback' && !sub[2]) return rollbackRule(db, actor, ruleId, body.note);
  if (sub[1] === 'versions' && sub[2] && ['submit', 'approve', 'send_back', 'publish', 'retire'].includes(String(sub[3])) && !sub[4]) return moveVersion(db, actor, ruleId, clean(sub[2], 40), sub[3] as 'submit', body.note);
  return bad(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
