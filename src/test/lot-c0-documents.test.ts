// Lot C0 — sûreté des documents et des signatures (règles demandées dans le plan approuvé du 15 nov. 2026).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { amendmentError } from '@/one/amendments';
import { approvalStatus, reviewError, type ReviewMark } from '@/one/dossierDocuments';
import { descendantsOf, internallyReviewed } from '@/one/documentTrace';
import { REVIEW_REQUIRED_MESSAGE, exceptionReasonError, signatureGateError } from '@/one/signatureGate';
import { SIGNING_LINK_DAYS, linkExpiry, linkState } from '@/one/signingFlow';
import { SWITCHES, switchState } from '@/one/switches';
import { INTEGRITY_SAMPLE, integrityFindings, sampleOffset } from '@/one/documentIntegrity';
import { ALLOWED_FIELDS } from '@/one/engineBase.server';

const SUM = 'a'.repeat(64);
const mark = (decision: ReviewMark['decision'], reviewer: string, at: string, version = 1, checksum = SUM): ReviewMark => ({ decision, reviewer, createdAt: at, version, checksum });

describe('relecture à deux personnes', () => {
  it('producteur inconnu : la même personne ne peut pas valider deux fois', () => {
    expect(reviewError('APPROVED_INTERNAL', 'Conforme', 'u1', null, ['u1'])).toMatch(/deuxième personne/);
    expect(reviewError('APPROVED_INTERNAL', 'Conforme', 'u2', null, ['u1'])).toBeNull();
  });
  it('producteur connu : celui qui a demandé la production ne valide pas seul', () => {
    expect(reviewError('APPROVED_INTERNAL', 'Conforme', 'u1', 'u1')).toMatch(/autre personne/);
    expect(reviewError('APPROVED_INTERNAL', 'Conforme', 'u2', 'u1')).toBeNull();
  });
  it('producteur inconnu : une validation ne suffit pas, deux personnes différentes oui', () => {
    expect(approvalStatus([mark('APPROVED_INTERNAL', 'u1', '2026-11-16T10:00:00Z')], 1, SUM, false).approved).toBe(false);
    expect(approvalStatus([mark('APPROVED_INTERNAL', 'u1', '2026-11-16T10:00:00Z'), mark('APPROVED_INTERNAL', 'u2', '2026-11-16T11:00:00Z')], 1, SUM, false).approved).toBe(true);
    expect(approvalStatus([mark('APPROVED_INTERNAL', 'u1', '2026-11-16T10:00:00Z')], 1, SUM, true).approved).toBe(true);
  });
  it('une demande de correction remet le compte à zéro, et un autre fichier ne profite pas de la validation', () => {
    const r = [mark('APPROVED_INTERNAL', 'u1', '2026-11-16T09:00:00Z'), mark('CHANGES_REQUESTED', 'u2', '2026-11-16T10:00:00Z'), mark('APPROVED_INTERNAL', 'u2', '2026-11-16T11:00:00Z')];
    expect(approvalStatus(r, 1, SUM, false).approved).toBe(false);
    expect(approvalStatus([mark('APPROVED_INTERNAL', 'u1', 'x'), mark('APPROVED_INTERNAL', 'u2', 'y')], 1, 'b'.repeat(64), false).approved).toBe(false);
  });
  it('la fiche d’origine n’affiche « validé » qu’après les deux relectures quand il en faut deux', () => {
    const one = [{ decision: 'APPROVED_INTERNAL' as const, version: 1, checksum: SUM, createdAt: '1', reviewer: '1' }];
    expect(internallyReviewed(one, 1, SUM, 2)).toBe(false);
    expect(internallyReviewed([...one, { ...one[0]!, createdAt: '2', reviewer: '2' }], 1, SUM, 2)).toBe(true);
    expect(internallyReviewed(one, 1, SUM)).toBe(true);
  });
});

describe('signature seulement après relecture', () => {
  it('interrupteur coupé par défaut', () => {
    expect(SWITCHES.signature_requires_review.default).toBe(false);
    expect(switchState([], 'signature_requires_review')).toBe(false);
  });
  it('interrupteur ouvert : un projet Sankofa non relu ne se signe pas', () => {
    expect(signatureGateError({ switchOn: true, sankofaDraft: true, approved: false, exception: false })).toBe(REVIEW_REQUIRED_MESSAGE);
    expect(signatureGateError({ switchOn: true, sankofaDraft: true, approved: true, exception: false })).toBeNull();
    expect(signatureGateError({ switchOn: true, sankofaDraft: true, approved: false, exception: true })).toBeNull();
    expect(signatureGateError({ switchOn: true, sankofaDraft: false, approved: false, exception: false })).toBeNull();
    expect(signatureGateError({ switchOn: false, sankofaDraft: true, approved: false, exception: false })).toBeNull();
  });
  it('une exception exige un motif d’au moins 10 caractères', () => {
    expect(exceptionReasonError('urgent')).not.toBeNull();
    expect(exceptionReasonError('Rendez-vous chez le notaire demain matin')).toBeNull();
  });
});

describe('liens personnels de signature', () => {
  it('un lien marche 30 jours', () => {
    const now = Date.parse('2026-11-16T00:00:00Z');
    expect(SIGNING_LINK_DAYS).toBe(30);
    expect(linkExpiry(now)).toBe('2026-12-16T00:00:00.000Z');
  });
  it('expiré, retiré, signé ou actif', () => {
    const now = Date.parse('2026-11-16T00:00:00Z');
    expect(linkState({ status: 'WAITING', expiresAt: '2026-11-15T00:00:00Z' }, now)).toBe('EXPIRED');
    expect(linkState({ status: 'WAITING', expiresAt: '2026-12-15T00:00:00Z', revokedAt: '2026-11-15T00:00:00Z' }, now)).toBe('REVOKED');
    expect(linkState({ status: 'SIGNED', expiresAt: '2026-11-15T00:00:00Z' }, now)).toBe('SIGNED');
    expect(linkState({ status: 'WAITING', expiresAt: '2026-12-15T00:00:00Z' }, now)).toBe('ACTIVE');
  });
});

describe('fiche d’origine : toutes les suites', () => {
  it('liste les deux branches d’un même document', () => {
    const lineage = [
      { document_id: 'b', parent_document_id: 'a', relation: 'SIGNED' },
      { document_id: 'c', parent_document_id: 'a', relation: 'CORRECTED' },
      { document_id: 'd', parent_document_id: 'c', relation: 'SIGNED' },
    ];
    expect(descendantsOf(lineage, 'a').map(x => x.id)).toEqual(['b', 'c', 'd']);
    expect(descendantsOf(lineage, 'a').find(x => x.id === 'd')?.parentId).toBe('c');
  });
});

describe('modifications d’entreprise et e-TribCom', () => {
  const base = { amendmentType: 'SIEGE', newAddress: 'Cocody, Abidjan' };
  it('une date qui n’existe pas est refusée', () => {
    expect(amendmentError({ ...base, effectiveDate: '2026-04-31' })).toMatch(/date invalide/);
    expect(amendmentError({ ...base, effectiveDate: '2026-02-30' })).toMatch(/date invalide/);
    expect(amendmentError({ ...base, effectiveDate: '2026-04-30' })).toBeNull();
  });
  it('la décision et les statuts peuvent être joints au registre', () => {
    expect(ALLOWED_FIELDS['registry']).toContain('decisionDocumentId');
    expect(ALLOWED_FIELDS['registry']).toContain('statutesDocumentId');
  });
});

describe('contrôle quotidien des fichiers', () => {
  it('le lot du jour tourne et revient au début', () => {
    expect(sampleOffset(10, 3)).toBe(0);
    expect(sampleOffset(100, 0)).toBe(0);
    expect(sampleOffset(100, 1)).toBe(INTEGRITY_SAMPLE);
    expect(sampleOffset(100, 7)).toBe(0);
  });
  it('un fichier modifié ou disparu déclenche une alerte', () => {
    expect(integrityFindings([{ id: '1', ok: true }])).toEqual([]);
    expect(integrityFindings([{ id: '1', ok: false, reason: 'CHANGED' }])[0]?.key).toBe('checksum_mismatch');
    expect(integrityFindings([{ id: '1', ok: false, reason: 'MISSING' }])[0]?.level).toBe('ALERT');
  });
  it('aucun code ne remplace ni n’efface un fichier du coffre', () => {
    const files: string[] = [];
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)) files.push(p); } };
    walk('src');
    const offenders = files.filter(f => { const s = readFileSync(f, 'utf8'); return /from\(['"]documents['"]\)\s*\.(remove|update|move|copy)\(/.test(s) || /from\(['"]documents['"]\)\.upload\([^)]*upsert:\s*true/.test(s); });
    // This one path cleans only uploads made by the current request, never immutable document rows.
    // Behaviour (including ambiguous finalization errors) is exercised in doc-corrections.test.ts.
    expect(offenders.filter(f => f !== 'src/one/docCorrections.server.ts')).toEqual([]);
    const corrections = readFileSync('src/one/docCorrections.server.ts', 'utf8');
    expect(corrections).toContain('docs.filter(d => !saved.newDocumentIds.includes(d.id))');
    expect(corrections).toContain('if (!finalizationStarted) await clean(uploaded)');
  });
});

describe('e-TribCom : réponse du greffe reçue deux fois', () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it('une relivraison applique encore l’étape si la première fois a échoué', async () => {
    vi.stubEnv('ETRIBCOM_WEBHOOK_SECRET', 'test-secret');
    const { inboundEvent } = await import('@/one/etribcom.server');
    const t = { id: '11111111-1111-4111-8111-111111111111', business_id: '22222222-2222-4222-8222-222222222222', reference: 'SNK-ETC-ABCDEFGH23', status: 'SENT', external_ref: null };
    const updates: unknown[] = [];
    const chain = (table: string): any => {
      const c: any = { _upd: null as unknown };
      for (const m of ['select', 'eq', 'in', 'order', 'limit', 'is', 'or']) c[m] = () => c;
      c.maybeSingle = async () => ({ data: table === 'etrib_transmissions' ? t : null, error: null });
      c.insert = async () => (table === 'etrib_events' ? { error: { code: '23505' } } : { error: null });
      c.update = (patch: unknown) => { c._upd = patch; return c; };
      c.then = (res: (v: unknown) => unknown) => { if (c._upd && table === 'etrib_transmissions') { updates.push(c._upd); return Promise.resolve(res({ data: [{ id: t.id }], error: null })); } return Promise.resolve(res({ data: [], error: null })); };
      return c;
    };
    const db: any = { from: chain };
    const raw = JSON.stringify({ reference: t.reference, event: 'ACKNOWLEDGED', occurredAt: new Date().toISOString() });
    const ts = String(Math.floor(Date.now() / 1000));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${ts}.${raw}`)))].map(b => b.toString(16).padStart(2, '0')).join('');
    const r = await inboundEvent(db, raw, new Headers({ 'x-etribcom-signature': `t=${ts},v1=${sig}`, 'x-etribcom-delivery': 'delivery-0001' }));
    expect(r.status).toBe(200);
    expect(r.body.applied).toBe(true);
    expect(updates).toHaveLength(1);
  });
});
