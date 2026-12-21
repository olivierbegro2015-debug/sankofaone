import { describe, expect, it } from 'vitest';
import { PIECE_MAX_BYTES, pieceFileError, piecePreviewable, quarterTurn } from '@/one/v5/pieceUpload';
import { byUrgency, dueLabel } from '@/one/dueLabel';
import { HIDDEN_AMOUNT, closeComparison, maskAmount } from '@/one/amountPrivacy';
import { zoneLabel } from '@/one/appointments';
import { mergePieceReturns, pendingPieceReturns, pieceReturnsFrom } from '@/one/staffReview';
import { WORKFLOW_FIELDS, completeness } from '@/one/compliance';

describe('PIE — papier choisi avant l’envoi', () => {
  it('accepte une photo ou un PDF jusqu’à 5 Mo et refuse le reste avec une phrase', () => {
    expect(pieceFileError({ type: 'image/jpeg', size: PIECE_MAX_BYTES })).toBeNull();
    expect(pieceFileError({ type: 'application/pdf', size: 1200 })).toBeNull();
    expect(pieceFileError({ type: 'image/jpeg', size: PIECE_MAX_BYTES + 1 })).toBe('Fichier trop lourd (5 Mo maximum).');
    expect(pieceFileError({ type: 'video/mp4', size: 10 })).toBe('Choisis une photo ou un PDF.');
    expect(pieceFileError({ type: 'image/png', size: 0 })).toBe('Ce fichier est vide. Choisis-en un autre.');
  });
  it('ne montre et ne tourne que les images', () => {
    expect(piecePreviewable('image/png')).toBe(true);
    expect(piecePreviewable('application/pdf')).toBe(false);
    expect(quarterTurn(1600, 900)).toEqual({ width: 900, height: 1600 });
  });
});

describe('ECH — échéance avec écart en jours', () => {
  it('échéance du 30 juin : 3 jours avant, le jour même, 2 jours après', () => {
    expect(dueLabel('2027-06-30', '2027-06-27')).toEqual({ days: 3, overdue: false });
    expect(dueLabel('2027-06-30', '2027-06-30')).toEqual({ days: 0, overdue: false });
    expect(dueLabel('2027-06-30', '2027-07-02')).toEqual({ days: -2, overdue: true });
    expect(dueLabel('30/06/2027', '2027-06-27')).toBeNull();
  });
  it('trie : en retard, puis la plus proche, puis sans date, terminé en dernier', () => {
    const item = (id: string, status: string, dueDate?: string) => ({ id, status, data: dueDate ? { dueDate } : {} });
    const list = [item('fait', 'CLOSED', '2027-06-01'), item('loin', 'OPEN', '2027-07-30'), item('sans', 'OPEN'), item('retard', 'IN_PROGRESS', '2027-06-20'), item('proche', 'OPEN', '2027-06-29')];
    expect([...list].sort(byUrgency('2027-06-27')).map(i => i.id)).toEqual(['retard', 'proche', 'loin', 'sans', 'fait']);
  });
});

describe('UX-05 — montants masqués', () => {
  it('garde la monnaie et cache le chiffre', () => {
    expect(maskAmount('48 000 FCFA', true, 'FCFA')).toBe(`${HIDDEN_AMOUNT} FCFA`);
    expect(maskAmount('48 000 FCFA', false, 'FCFA')).toBe('48 000 FCFA');
  });
});

describe('DEV-03 — fuseau montré avec les créneaux', () => {
  it('écrit le décalage du téléphone', () => {
    expect(zoneLabel('Africa/Abidjan', 0)).toBe('Africa/Abidjan (GMT+0)');
    expect(zoneLabel('Europe/Paris', 120)).toBe('Europe/Paris (GMT+2)');
    expect(zoneLabel('Asia/Kolkata', 330)).toBe('Asia/Kolkata (GMT+5:30)');
    expect(zoneLabel('America/New_York', -300)).toBe('America/New_York (GMT−5)');
  });
});

describe('DOS-02 — motifs par papier', () => {
  const data = { identityDocumentId: 'doc-cni-1', seatDocumentId: 'doc-bail-1' };
  it('garde le papier présent au renvoi et refuse une liste invalide', () => {
    expect(pieceReturnsFrom([{ key: 'identityDocumentId', reason: ' Photo floue ' }], data)).toEqual({ pieces: [{ key: 'identityDocumentId', reason: 'Photo floue', documentId: 'doc-cni-1' }] });
    expect(pieceReturnsFrom(undefined, data)).toEqual({ pieces: [] });
    expect(pieceReturnsFrom([{ key: 'officialDocumentId', reason: 'Photo floue' }], data)).toHaveProperty('error');
    expect(pieceReturnsFrom([{ key: 'identityDocumentId', reason: '' }], data)).toHaveProperty('error');
    expect(pieceReturnsFrom([{ key: 'identityDocumentId', reason: 'Floue' }, { key: 'identityDocumentId', reason: 'Verso' }], data)).toHaveProperty('error');
  });
  it('remplacer un papier ne lève que son motif ; l’autre reste demandé', () => {
    const asked = pieceReturnsFrom([{ key: 'identityDocumentId', reason: 'Photo floue' }, { key: 'seatDocumentId', reason: 'Bail non signé' }], data);
    if ('error' in asked) throw new Error(asked.error);
    const returned = { ...data, reviewPieces: JSON.stringify(asked.pieces) };
    expect(pendingPieceReturns(returned).map(p => p.key)).toEqual(['identityDocumentId', 'seatDocumentId']);
    expect(pendingPieceReturns({ ...returned, identityDocumentId: 'doc-cni-2' }).map(p => p.key)).toEqual(['seatDocumentId']);
    expect(pendingPieceReturns({ ...returned, identityDocumentId: 'doc-cni-2', seatDocumentId: 'doc-bail-2' })).toEqual([]);
  });
  it('papier absent au renvoi : le motif tombe dès qu’un papier est ajouté', () => {
    const asked = pieceReturnsFrom([{ key: 'residenceDocumentId', reason: 'Certificat manquant' }], data);
    if ('error' in asked) throw new Error(asked.error);
    expect(pendingPieceReturns({ ...data, reviewPieces: JSON.stringify(asked.pieces) })).toHaveLength(1);
    expect(pendingPieceReturns({ ...data, reviewPieces: 'pas du JSON' })).toEqual([]);
    expect(pendingPieceReturns({ ...data, reviewPieces: JSON.stringify(asked.pieces), residenceDocumentId: 'doc-res-1' })).toEqual([]);
  });
  it('le client ne peut pas écrire lui-même la liste des papiers à refaire', () => {
    expect(WORKFLOW_FIELDS).toContain('reviewPieces');
  });
  it('gives the completeness rate and sends an empty list to review (PF04.04)', () => {
    expect(completeness([{ ok: true }, { ok: true }, { ok: false }])).toEqual({ done: 2, total: 3, pct: 66, needsReview: false });
    expect(completeness([{ ok: true }])).toMatchObject({ pct: 100 });
    expect(completeness([])).toEqual({ done: 0, total: 0, pct: null, needsReview: true });
  });
  it('keeps earlier reasons on a second return while the paper was not replaced', () => {
    const data = { identityDocumentId: 'd1', seatDocumentId: 'd2', reviewPieces: JSON.stringify([{ key: 'identityDocumentId', reason: 'Photo floue', documentId: 'd1' }, { key: 'seatDocumentId', reason: 'Bail non signé', documentId: 'd2' }]) };
    expect(mergePieceReturns([], data).map(p => p.reason)).toEqual(['Photo floue', 'Bail non signé']);
    expect(mergePieceReturns([{ key: 'seatDocumentId', reason: 'Date manquante', documentId: 'd2' }], data).map(p => p.reason)).toEqual(['Photo floue', 'Date manquante']);
    expect(mergePieceReturns([], { ...data, identityDocumentId: 'd9' }).map(p => p.key)).toEqual(['seatDocumentId']);
  });
});

describe('clôture de journée avec montants masqués', () => {
  it('compare toujours, mais ne rend pas l’écart chiffré quand les montants sont masqués', () => {
    expect(closeComparison(18_000, 20_000, false)).toEqual({ verdict: 'SHORT', gap: 2_000 });
    expect(closeComparison(18_000, 20_000, true)).toEqual({ verdict: 'SHORT', gap: null });
    expect(closeComparison(21_500, 20_000, true)).toEqual({ verdict: 'OVER', gap: null });
    expect(closeComparison(20_000, 20_000, true)).toEqual({ verdict: 'OK', gap: null });
  });
});

describe('C01.02 — verrou après 15 minutes sans geste humain', () => {
  it('concerne l’équipe, le relecteur, les agents de guichet et les partenaires approuvés, pas les clients', async () => {
    const { idleLockApplies } = await import('@/one/idleLock');
    expect(idleLockApplies({ isAdmin: true })).toBe(true);
    expect(idleLockApplies({ desk: 'AGENT' })).toBe(true);
    expect(idleLockApplies({ reviewer: { countries: ['CI'], rights: ['rules'] } })).toBe(true);
    expect(idleLockApplies({ isPartner: true, partnerStatus: 'APPROVED' })).toBe(true);
    expect(idleLockApplies({ isPartner: true, partnerStatus: 'PENDING' })).toBe(false);
    expect(idleLockApplies({})).toBe(false);
    expect(idleLockApplies(null)).toBe(false);
  });
  it('se ferme à 15 minutes, pas avant', async () => {
    const { IDLE_LOCK_MS, idleExpired } = await import('@/one/idleLock');
    expect(IDLE_LOCK_MS).toBe(15 * 60_000);
    expect(idleExpired(0, 14 * 60_000 + 59_000)).toBe(false);
    expect(idleExpired(0, 15 * 60_000)).toBe(true);
    expect(idleExpired(0, 16 * 60_000)).toBe(true);
  });
});
