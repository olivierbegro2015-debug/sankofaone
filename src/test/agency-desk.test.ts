import { describe, expect, it } from 'vitest';
import { DESK_FEE, DESK_INVITE_DAYS, DESK_MAX_AGENTS, deskAgentState, deskEntrepreneurError, deskInviteError, deskReceiptError, deskRemovalError, deskRequestAllowed, deskStage, sameIdNumber } from '../one/agencyDesk';

const mine = new Set(['b1']);
const ok = (method: string, path: string) => deskRequestAllowed(method, path.split('/').filter(Boolean), mine);
const valid = { firstName: 'Awa', lastName: 'Koné', phone: '+225 07 00 00 00 00', companyName: 'Awa Couture', legalForm: 'SARLU', activity: 'Couture', city: 'Abidjan', paperMandate: true };

describe('desk accounts can only use the desk', () => {
  it('keeps the desk, the session, notifications and the partner agreement', () => {
    for (const p of ['desk/dossiers', 'desk/agents', 'notifications', 'partner/me', 'partner/contract']) expect(ok('GET', p)).toBe(true);
    expect(ok('GET', 'session')).toBe(true);
  });
  it('refuses Gérer, Sécuriser and Développer on a desk dossier', () => {
    for (const p of ['businesses/b1/invoices', 'businesses/b1/contracts', 'businesses/b1/financing', 'businesses/b1/journal', 'businesses/b1/contract-library', 'businesses/b1/marketplace', 'businesses/b1/appointments', 'businesses/b1/travel']) expect(ok('GET', p)).toBe(false);
  });
  it('refuses other partner tools and the back-office', () => {
    for (const p of ['partner/batches', 'partner/services', 'partner/api/keys', 'admin/review/queue', 'state/filings']) expect(ok('GET', p)).toBe(false);
  });
  it('refuses creating a company outside the desk', () => expect(ok('POST', 'businesses')).toBe(false));
  it('refuses a company that is not one of its desk dossiers', () => expect(ok('GET', 'businesses/other/workspace')).toBe(false));
  it('allows filling, uploading and sending the dossier', () => {
    expect(ok('GET', 'businesses/b1/workspace')).toBe(true);
    expect(ok('POST', 'businesses/b1/documents')).toBe(true);
    expect(ok('GET', 'businesses/b1/documents/d1/download')).toBe(true);
    expect(ok('POST', 'businesses/b1/formalizations')).toBe(true);
    expect(ok('PATCH', 'businesses/b1/formalizations/r1')).toBe(true);
    expect(ok('POST', 'businesses/b1/formalizations/r1/prepare-documents')).toBe(true);
  });
  it('refuses electronic signatures and shares: the entrepreneur signs on paper', () => {
    for (const p of ['businesses/b1/documents/d1/sign', 'businesses/b1/documents/d1/sign-requests', 'businesses/b1/documents/d1/shares', 'businesses/b1/formalizations/r1/sign', 'businesses/b1/formalizations/r1/pay']) expect(ok('POST', p)).toBe(false);
  });
});

describe('desk dossier stages', () => {
  // V6.3 C-05 : census and dossier never wait for a payment.
  it('starts with the dossier, paid or not', () => {
    expect(deskStage({ paid: false, signedScan: false, claimed: false }, 'DRAFT')).toBe('DOSSIER');
    expect(deskStage({ paid: false, signedScan: false, claimed: false }, null)).toBe('DOSSIER');
    expect(deskStage({ paid: false, signedScan: false, claimed: false }, 'IN_REVIEW')).toBe('REVIEW');
  });
  it('then the dossier, the review and the paper signature', () => {
    expect(deskStage({ paid: true, signedScan: false, claimed: false }, 'DRAFT')).toBe('DOSSIER');
    expect(deskStage({ paid: true, signedScan: false, claimed: false }, 'IN_REVIEW')).toBe('REVIEW');
    expect(deskStage({ paid: true, signedScan: false, claimed: false }, 'APPROVED')).toBe('SIGNATURE');
    expect(deskStage({ paid: true, signedScan: true, claimed: false }, 'APPROVED')).toBe('DEPOSIT');
  });
  it('ends with the company created, then handed over', () => {
    expect(deskStage({ paid: true, signedScan: true, claimed: false }, 'OFFICIAL_PROOF_RECORDED')).toBe('CREATED');
    expect(deskStage({ paid: true, signedScan: true, claimed: true }, 'OFFICIAL_PROOF_RECORDED')).toBe('HANDED_OVER');
  });
});

describe('desk rules', () => {
  it('charges the 20 000 FCFA formalization fee', () => expect(DESK_FEE).toBe(20_000));
  it('accepts a complete entrepreneur', () => expect(deskEntrepreneurError(valid)).toBe(''));
  it('requires the paper mandate', () => expect(deskEntrepreneurError({ ...valid, paperMandate: false })).toMatch(/mandat sur papier/));
  it('does not offer the entreprenant status at the desk', () => expect(deskEntrepreneurError({ ...valid, legalForm: 'ENTREPRENANT' })).not.toBe(''));
  it('requires a receipt number', () => { expect(deskReceiptError('')).not.toBe(''); expect(deskReceiptError('REC-2026-0012')).toBe(''); });
  it('matches the ID number without spaces or case', () => { expect(sameIdNumber('ci 0012-3456', 'CI00123456')).toBe(true); expect(sameIdNumber('CI0012', 'CI00123456')).toBe(false); expect(sameIdNumber('', '')).toBe(false); });
});

describe('accès des agents du guichet', () => {
  const NOW = Date.parse('2026-11-15T12:00:00Z');
  it('une invitation ne donne aucun accès une fois sa date passée', () => {
    expect(deskAgentState({ status: 'INVITED', inviteExpiresAt: '2026-11-20T12:00:00Z' }, NOW)).toBe('PENDING');
    expect(deskAgentState({ status: 'INVITED', inviteExpiresAt: '2026-11-15T11:59:59Z' }, NOW)).toBe('EXPIRED');
    expect(deskAgentState({ status: 'INVITED', inviteExpiresAt: null }, NOW)).toBe('EXPIRED');
    expect(deskAgentState({ status: 'REMOVED' }, NOW)).toBe('REMOVED');
  });
  it('une invitation dure 7 jours et un guichet a au plus 50 agents ou invitations', () => {
    expect(DESK_INVITE_DAYS).toBe(7);
    expect(DESK_MAX_AGENTS).toBe(50);
    expect(deskInviteError({ email: 'agent@gude.ci', confirmMember: true }, 49)).toBe('');
    expect(deskInviteError({ email: 'agent@gude.ci', confirmMember: true }, 50)).toMatch(/50 agents/);
  });
  it('le responsable doit confirmer que la personne travaille pour son agence', () => {
    expect(deskInviteError({ email: 'agent@gude.ci', confirmMember: false }, 0)).toMatch(/travaille pour ton agence/);
    expect(deskInviteError({ email: 'pas-une-adresse', confirmMember: true }, 0)).toMatch(/adresse e-mail/);
  });
  it('un retrait demande un motif et une personne qui reprend les dossiers', () => {
    const others = new Set(['agent-b']);
    expect(deskRemovalError({ reason: 'LEFT', reassignTo: 'HEAD' }, others)).toBe('');
    expect(deskRemovalError({ reason: 'SECURITY', reassignTo: 'agent-b' }, others)).toBe('');
    expect(deskRemovalError({ reason: '', reassignTo: 'HEAD' }, others)).toMatch(/pourquoi/);
    expect(deskRemovalError({ reason: 'LEFT', reassignTo: 'agent-x' }, others)).toMatch(/reprend ses dossiers/);
  });
});

describe('pagination des listes du guichet (C-06)', () => {
  it('borne la page et calcule la plage serveur', async () => {
    const { deskPage, deskRange, deskHasMore, DESK_PAGE_SIZE } = await import('@/one/agencyDesk');
    expect(DESK_PAGE_SIZE).toBe(50);
    expect(deskPage(undefined)).toBe(1);
    expect(deskPage(-3)).toBe(1);
    expect(deskPage('2')).toBe(2);
    expect(deskPage(1e9)).toBe(10_000);
    expect(deskRange(1)).toEqual([0, 49]);
    expect(deskRange(3)).toEqual([100, 149]);
    expect(deskHasMore(1, 50)).toBe(false);
    expect(deskHasMore(1, 51)).toBe(true);
    expect(deskHasMore(2, 101)).toBe(true);
  });
});
