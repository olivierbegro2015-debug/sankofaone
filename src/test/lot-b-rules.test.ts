// Lot B (F21) : règles versionnées — recettes AT-F21-01 à 03, deux personnes, second relecteur.
import { describe, expect, it, beforeEach } from 'vitest';
import { casesPass, canActOnCountry, evaluateDecision, parseDraft, rollbackPlan, ruleAt, runCases, transitionError, type RuleBody, type RuleCase, type RuleVersion } from '../one/regulatoryRules';
import { ruleForAct, designateReviewer, RuleError, recordRuleApplication } from '../one/regulatoryRules.server';
import { forgetSwitches } from '../one/switches.server';
import { reviewerRoutes } from '../one/engineReview.server';

const half: RuleBody = { kind: 'decision', organ: 'Assemblée des associés', majority: { type: 'fraction', num: 1, den: 2, base: 'capital', strict: true }, quorum: null, pieces: [], deadlineDays: null };
const threeQuarters: RuleBody = { ...half, majority: { type: 'fraction', num: 3, den: 4, base: 'capital', strict: false } };
const cases: RuleCase[] = [{ name: '60 % des parts', input: { total: 100, present: 100, votesFor: 60 }, expected: { adopted: true } }, { name: '50 % des parts', input: { total: 100, present: 100, votesFor: 50 }, expected: { adopted: false } }];
const v = (o: Partial<RuleVersion>): RuleVersion => ({ id: `v${o.version ?? 1}`, version: 1, status: 'PUBLISHED', body: half, cases, sourceTitle: 'AUSCGIE art. 358', sourceUrl: null, effectiveFrom: '2026-01-01', effectiveTo: null, checksum: 'a'.repeat(64), authorId: 'olivier', approvedBy: 'relecteur', publishedBy: 'relecteur', ...o });

describe('Décision déterministe', () => {
  it('« plus de la moitié » refuse exactement 50 % et accepte 60 %', () => {
    expect(evaluateDecision(half, { total: 100, present: 100, votesFor: 50 }).adopted).toBe(false);
    expect(evaluateDecision(half, { total: 100, present: 100, votesFor: 60 }).adopted).toBe(true);
  });
  it('« au moins 3/4 » accepte 75 % pile', () => {
    expect(evaluateDecision(threeQuarters, { total: 100, present: 100, votesFor: 75 }).adopted).toBe(true);
    expect(evaluateDecision(threeQuarters, { total: 100, present: 100, votesFor: 74 }).adopted).toBe(false);
  });
  it('quorum non atteint : refus avant même le vote', () => {
    const b: RuleBody = { ...half, majority: { type: 'fraction', num: 1, den: 2, base: 'present', strict: true }, quorum: { num: 1, den: 2 } };
    expect(evaluateDecision(b, { total: 100, present: 40, votesFor: 40 })).toEqual({ adopted: false, reason: 'QUORUM_NOT_MET' });
  });
  it('unanimité : une seule voix manquante suffit à refuser', () => {
    expect(evaluateDecision({ ...half, majority: { type: 'unanimity' } }, { total: 3, present: 3, votesFor: 2 }).adopted).toBe(false);
  });
});

describe('AT-F21-01 — une règle à effet futur n’affecte pas un dossier antérieur', () => {
  it('le dossier du 10 janvier garde la v1 ; celui du 2 décembre prend la v2', () => {
    const versions = [v({ version: 1 }), v({ id: 'v2', version: 2, body: threeQuarters, effectiveFrom: '2026-12-01' })];
    expect(ruleAt(versions, '2026-01-10')?.version).toBe(1);
    expect(ruleAt(versions, '2026-12-02')?.version).toBe(2);
    expect(ruleAt(versions, '2025-12-31')).toBeNull();
  });
});

describe('AT-F21-02 — une règle non approuvée ne sert jamais à produire un acte', () => {
  it('brouillon, en relecture, approuvée non publiée ou retirée : aucune version en vigueur', () => {
    for (const status of ['DRAFT', 'IN_REVIEW', 'APPROVED', 'RETIRED'] as const) expect(ruleAt([v({ status })], '2026-06-01')).toBeNull();
  });
  it('côté serveur : interrupteur coupé ⇒ refus ; ouvert sans version publiée ⇒ refus', async () => {
    forgetSwitches();
    expect(await ruleForAct(fakeDb({ feature_switches: [] }) as never, 'ci.sarl.siege', '2026-06-01')).toEqual({ ok: false, reason: 'SWITCH_OFF' });
    forgetSwitches();
    const db = fakeDb({ feature_switches: [{ key: 'regulatory_rules_for_acts', enabled: true }], regulatory_rules: [{ id: 'r1', rule_key: 'ci.sarl.siege' }], regulatory_rule_versions: [row({ status: 'APPROVED' })] });
    expect(await ruleForAct(db as never, 'ci.sarl.siege', '2026-06-01')).toEqual({ ok: false, reason: 'NO_PUBLISHED_RULE' });
    forgetSwitches();
  });
});

describe('AT-F21-03 — le retour arrière redonne les résultats précédents', () => {
  it('après retrait de la v2, les cas étalons donnent de nouveau les résultats de la v1', () => {
    const etalon: RuleCase[] = [{ name: '70 %', input: { total: 100, present: 100, votesFor: 70 }, expected: { adopted: true } }];
    const v1 = v({ version: 1, cases: etalon }), v2 = v({ id: 'v2', version: 2, body: threeQuarters, cases: etalon, effectiveFrom: '2026-03-01' });
    const before = runCases(ruleAt([v1], '2026-06-01')!.body, etalon);
    expect(runCases(ruleAt([v1, v2], '2026-06-01')!.body, etalon)[0]!.got).toBe(false);
    const plan = rollbackPlan([v1, v2], '2026-06-01');
    expect('retire' in plan && plan.retire.id).toBe('v2');
    const after = ruleAt([v1, { ...v2, status: 'RETIRED' as const }], '2026-06-01')!;
    expect(runCases(after.body, etalon)).toEqual(before);
  });
  it('pas de retour arrière sans version précédente publiée', () => {
    expect(rollbackPlan([v({})], '2026-06-01')).toEqual({ error: 'Aucune version précédente publiée : retire plutôt la règle.' });
  });
});

describe('Deux personnes différentes', () => {
  const admin = { id: 'olivier', countries: 'ALL' as const, rights: ['rules', 'publish', 'documents'] as const };
  const reviewer = { id: 'relecteur', countries: ['CI'], rights: ['rules', 'publish', 'documents'] as const };
  it('l’auteur ne peut pas approuver sa propre règle', () => {
    expect(transitionError('approve', v({ status: 'IN_REVIEW' }), admin)).toBe('Une autre personne que l’auteur doit approuver cette règle.');
    expect(transitionError('approve', v({ status: 'IN_REVIEW' }), reviewer)).toBeNull();
  });
  it('l’auteur ne peut pas publier sa propre règle', () => {
    expect(transitionError('publish', v({ status: 'APPROVED' }), admin)).toBe('Une autre personne que l’auteur doit publier cette règle.');
    expect(transitionError('publish', v({ status: 'APPROVED' }), reviewer)).toBeNull();
  });
  it('publication refusée si un cas témoin ne donne plus le résultat attendu', () => {
    const broken: RuleCase[] = [{ name: 'faux', input: { total: 100, present: 100, votesFor: 50 }, expected: { adopted: true } }];
    expect(transitionError('publish', v({ status: 'APPROVED', cases: broken }), reviewer)).toBe('Un cas témoin ne donne plus le résultat attendu : publication refusée.');
  });
  it('envoi en relecture refusé sans cas témoin', () => {
    expect(casesPass(half, [])).toBe(false);
    expect(transitionError('submit', v({ status: 'DRAFT', cases: [] }), admin)).toMatch(/cas témoin/);
  });
  it('sans le droit « publier », le relecteur ne publie pas', () => {
    expect(transitionError('publish', v({ status: 'APPROVED' }), { ...reviewer, rights: ['rules'] })).toBe('Tu n’as pas le droit de publier des règles.');
  });
});

describe('Périmètre pays du second relecteur', () => {
  it('un relecteur CI n’agit ni sur le Sénégal ni sur les règles OHADA communes', () => {
    const r = { id: 'x', countries: ['CI'], rights: ['rules'] as const };
    expect(canActOnCountry(r, 'CI')).toBe(true);
    expect(canActOnCountry(r, 'SN')).toBe(false);
    expect(canActOnCountry(r, 'OHADA')).toBe(false);
    expect(canActOnCountry({ ...r, countries: 'ALL' }, 'OHADA')).toBe(true);
  });
});

describe('Brouillon : source et dates obligatoires', () => {
  const base = { body: { organ: 'Assemblée', majority: { type: 'fraction', num: 1, den: 2, base: 'capital', strict: true } }, cases, sourceTitle: 'AUSCGIE art. 358', effectiveFrom: '2026-01-01' };
  it('sans source officielle : refus', () => expect(parseDraft({ ...base, sourceTitle: '' })).toEqual({ error: 'Indique la source officielle (texte et article).' }));
  it('lien non sécurisé : refus', () => expect(parseDraft({ ...base, sourceUrl: 'http://x.ci' })).toEqual({ error: 'Le lien de la source doit commencer par https://.' }));
  it('date de fin avant la date d’effet : refus', () => expect(parseDraft({ ...base, effectiveTo: '2025-12-31' })).toEqual({ error: 'La date de fin doit être après la date d’effet.' }));
  it('date impossible (31 avril) : refus', () => expect(parseDraft({ ...base, effectiveFrom: '2026-04-31' })).toEqual({ error: 'Indique la date d’effet.' }));
  it('brouillon complet : accepté', () => expect('value' in parseDraft(base)).toBe(true));
});

describe('Second relecteur', () => {
  beforeEach(() => forgetSwitches());
  it('Olivier ne peut pas se désigner lui-même', async () => {
    const db = fakeDb({ profiles: [{ id: 'olivier', name: 'Olivier', email: 'o@x.ci' }] });
    await expect(designateReviewer(db as never, { id: 'olivier', name: 'Olivier' }, { email: 'o@x.ci', countries: ['CI'], rights: ['rules'] })).rejects.toMatchObject({ code: 'SELF' });
  });
  it('un profil dont l’adresse a été changée pour celle d’un autre n’est jamais désigné', async () => {
    const db = fakeDb({ profiles: [{ id: 'intrus', name: 'Intrus', email: 'cible@x.ci' }], auth_users: [{ id: 'intrus', email: 'intrus@x.ci', email_confirmed_at: '2026-01-01T00:00:00Z' }] });
    await expect(designateReviewer(db as never, { id: 'olivier', name: 'Olivier' }, { email: 'cible@x.ci', countries: ['CI'], rights: ['rules'] })).rejects.toMatchObject({ code: 'NO_ACCOUNT' });
  });
  it('adresse non confirmée : pas de désignation', async () => {
    const db = fakeDb({ profiles: [{ id: 'u2', name: 'A', email: 'a@x.ci' }], auth_users: [{ id: 'u2', email: 'a@x.ci', email_confirmed_at: null }] });
    await expect(designateReviewer(db as never, { id: 'olivier', name: 'Olivier' }, { email: 'a@x.ci', countries: ['CI'], rights: ['rules'] })).rejects.toMatchObject({ code: 'NO_ACCOUNT' });
  });
  it('adresse sans compte : refus clair', async () => {
    await expect(designateReviewer(fakeDb({ profiles: [] }) as never, { id: 'olivier', name: 'Olivier' }, { email: 'x@y.ci', countries: ['CI'], rights: ['rules'] })).rejects.toBeInstanceOf(RuleError);
  });
  it('un compte non désigné n’ouvre pas l’espace Relecture', async () => {
    const ctx = { db: fakeDb({ reviewer_designations: [] }), actor: { id: 'u1', name: 'U' }, q: async (p: PromiseLike<{ data: unknown }>) => (await p).data, audit: async () => {} };
    await expect(reviewerRoutes(ctx as never, 'GET', ['review', 'rules'], {})).rejects.toMatchObject({ status: 403 });
  });
  it('un relecteur sans le droit « documents » ne voit pas les documents', async () => {
    const ctx = { db: fakeDb({ reviewer_designations: [{ id: 'd1', user_id: 'u1', countries: ['CI'], rights: ['rules'], revoked_at: null }] }), actor: { id: 'u1', name: 'U' }, q: async (p: PromiseLike<{ data: unknown }>) => (await p).data, audit: async () => {} };
    await expect(reviewerRoutes(ctx as never, 'GET', ['review', 'documents'], {})).rejects.toMatchObject({ status: 403 });
  });
});

describe('Règle appliquée gardée par dossier', () => {
  it('une deuxième application garde la première version', async () => {
    const db = fakeDb({ rule_applications: [{ record_id: 'rec', rule_key: 'k', rule_version_id: 'v1', version: 1, checksum: 'a'.repeat(64), reference_date: '2026-01-10' }] }, { insertError: { code: '23505', message: 'duplicate' } });
    const r = await recordRuleApplication(db as never, { recordId: 'rec', businessId: 'b', key: 'k', version: v({ id: 'v2', version: 2 }), referenceDate: '2026-12-02' });
    expect(r).toMatchObject({ versionId: 'v1', version: 1, duplicate: true });
  });
});

function row(o: Record<string, unknown>) {
  return { id: 'x', rule_id: 'r1', version: 1, status: 'PUBLISHED', body: half, cases, source_title: 's', source_url: null, effective_from: '2026-01-01', effective_to: null, checksum: 'a'.repeat(64), author_id: 'a', approved_by: 'b', published_by: 'b', ...o };
}
type Tables = Record<string, Record<string, unknown>[]>;
function fakeDb(tables: Tables, opts: { insertError?: { code: string; message: string } } = {}) {
  const from = (t: string) => {
    let rows = [...(tables[t] ?? [])];
    let inserting = false;
    const b: Record<string, unknown> = {
      select: () => b, order: () => b, limit: () => b,
      eq: (c: string, val: unknown) => { rows = rows.filter(r => r[c] === val); return b; },
      is: (c: string, val: unknown) => { rows = rows.filter(r => (r[c] ?? null) === val); return b; },
      in: (c: string, vals: unknown[]) => { rows = rows.filter(r => vals.includes(r[c])); return b; },
      ilike: (c: string, val: string) => { rows = rows.filter(r => String(r[c]).toLowerCase() === val.toLowerCase()); return b; },
      insert: () => { inserting = true; return b; },
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      single: async () => ({ data: rows[0] ?? null, error: rows[0] ? null : { message: 'none' } }),
      then: (res: (v: unknown) => unknown) => Promise.resolve(inserting ? { data: null, error: opts.insertError ?? null } : { data: rows, error: null }).then(res),
    };
    return b;
  };
  // Comptes de connexion : par défaut, l'adresse confirmée est celle du profil ; `auth_users` la remplace.
  const authUsers = (tables['auth_users'] ?? (tables['profiles'] ?? []).map(p => ({ id: p['id'], email: p['email'], email_confirmed_at: '2026-01-01T00:00:00Z' }))) as Record<string, unknown>[];
  const auth = { admin: { getUserById: async (id: string) => ({ data: { user: authUsers.find(u => u['id'] === id) ?? null } }) } };
  return { from, auth, rpc: async () => ({ data: false, error: null }) };
}
