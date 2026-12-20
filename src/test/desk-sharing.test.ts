import { describe, expect, it } from 'vitest';
import { agreementError, agreementState, aggregateTable, maskBreakdown, consentGranted, consentStepError, consentText, individualTable, sharingAllowed, transitionError, type ShareRow } from '../one/desk/sharing';
import { deskCan } from '../one/desk/roles';

const base = { campaignId: 'c', recipientName: 'Banque test', recipientKind: 'FUNDER', purpose: 'FUNDING', level: 'AGGREGATE', fields: [] as string[], startsOn: '2026-11-15', endsOn: '2027-11-15', reference: 'CONV-1' };
const label = { step: (s: string) => s, sector: (s: string) => s };
const row = (n: number, extra: Partial<ShareRow> = {}): ShareRow => ({ id: `id${n}`, reference: `R${n}`, firstName: 'Awa', lastName: `N${n}`, commune: 'Adjamé', city: 'Abidjan', sector: 'FOOD', trade: 'Resto', step: 'RECENSE', aid: 0, ...extra });

describe('accords de partage des campagnes', () => {
  it('l’agence propose, seule la direction gère ; Legalis Africa valide (aucun rôle de guichet ne valide)', () => {
    expect(deskCan('NATIONAL_ADMIN', 'sharing.manage')).toBe(true);
    expect(deskCan('INTAKE_AGENT', 'sharing.manage')).toBe(false);
    expect(deskCan('INTAKE_AGENT', 'sharing.consent')).toBe(true);
    expect(deskCan('AUDITOR', 'sharing.consent')).toBe(false);
    expect(transitionError('PROPOSED', 'APPROVED')).toBe('');
    expect(transitionError('REVOKED', 'APPROVED')).not.toBe('');
    expect(transitionError('REJECTED', 'APPROVED')).not.toBe('');
  });

  it('exige convention, dates bornées à 2 ans, et rien par personne avec les chiffres globaux', () => {
    expect(agreementError(base, '2026-11-15')).toBe('');
    expect(agreementError({ ...base, reference: '' }, '2026-11-15')).toMatch(/convention/);
    expect(agreementError({ ...base, endsOn: '2029-01-01' }, '2026-11-15')).toMatch(/2 ans/);
    expect(agreementError({ ...base, fields: ['NAME'] }, '2026-11-15')).toMatch(/aucune information/);
    expect(agreementError({ ...base, level: 'INDIVIDUAL' }, '2026-11-15')).toMatch(/au moins une/);
    expect(agreementError({ ...base, level: 'INDIVIDUAL', fields: ['PHONE'] }, '2026-11-15')).toMatch(/inconnue/);
  });

  it('un accord arrêté ou terminé ne partage plus rien', () => {
    const a = { startsOn: '2026-11-01', endsOn: '2027-11-01' };
    expect(sharingAllowed(agreementState({ ...a, status: 'APPROVED' }, '2026-11-15'))).toBe(true);
    expect(sharingAllowed(agreementState({ ...a, status: 'REVOKED' }, '2026-11-15'))).toBe(false);
    expect(sharingAllowed(agreementState({ ...a, status: 'APPROVED' }, '2027-11-02'))).toBe(false);
    expect(sharingAllowed(agreementState({ ...a, status: 'PROPOSED' }, '2026-11-15'))).toBe(false);
  });

  it('silence = pas de partage ; le dernier choix compte ; le oui doit venir de la personne', () => {
    expect(consentGranted([])).toBe(false);
    expect(consentGranted([{ granted: true, seq: 1, at: '' }, { granted: false, seq: 2, at: '' }])).toBe(false);
    expect(consentStepError({ grant: true, current: false, personSaidYes: false, state: 'ACTIVE', level: 'INDIVIDUAL' })).toMatch(/elle-même/);
    expect(consentStepError({ grant: true, current: false, personSaidYes: true, state: 'REVOKED', level: 'INDIVIDUAL' })).not.toBe('');
    expect(consentStepError({ grant: false, current: true, personSaidYes: false, state: 'REVOKED', level: 'INDIVIDUAL' })).toBe('');
  });

  it('le fichier par personne ne contient que celles qui ont dit oui, et seulement les informations prévues', () => {
    const t = individualTable([row(1), row(2), row(3)], ['ACTIVITY'], new Set(['id2']), label);
    expect(t.header).toEqual(['Référence', 'Secteur', 'Activité']);
    expect(t.lines).toEqual([['R2', 'FOOD', 'Resto']]);
  });

  it('les chiffres globaux masquent les nombres de 1 à 9, et ce qui permettrait de les retrouver', () => {
    const many = (from: number, n: number, over: Partial<ShareRow> = {}) => Array.from({ length: n }, (_, i) => row(from + i, over));
    // 30 personnes : Adjamé 12, Cocody 11, Plateau 7 (cahier GUDE-PME T20 : un groupe de 7 personnes).
    const t = aggregateTable([...many(1, 12), ...many(100, 11, { commune: 'Cocody' }), ...many(200, 7, { commune: 'Plateau' })], label);
    const commune = (name: string) => t.find(r => r[0] === 'Commune' && r[1] === name)?.[2];
    expect(t[0]).toEqual(['Entrepreneurs recensés', 'Total', '30']);
    expect(commune('Plateau')).toBe('< 10');
    expect(commune('Cocody')).toBe('Masqué'); // sinon 30 − 12 − 11 redonnerait 7
    expect(commune('Adjamé')).toBe('12');
    expect(t.find(r => r[0] === 'Aide accordée')?.[2]).toBe('0');
    // Deux petits groupes qui se trahiraient par le total (14 − 12 = 2 → 1 et 1) : tout est caché, sans dire lequel est petit.
    expect(maskBreakdown([['A', 12], ['B', 1], ['C', 1]])).toEqual([['A', 'Masqué'], ['B', 'Masqué'], ['C', 'Masqué']]);
    // 12, 10, 1 : cacher 10 seul redonnerait 1.
    expect(maskBreakdown([['A', 12], ['B', 10], ['C', 1]])).toEqual([['A', 'Masqué'], ['B', 'Masqué'], ['C', 'Masqué']]);
    expect(maskBreakdown([['A', 40], ['B', 25], ['C', 9]])).toEqual([['A', '40'], ['B', 'Masqué'], ['C', '< 10']]);
    expect(maskBreakdown([['A', 12], ['B', 11], ['C', 0]])).toEqual([['A', '12'], ['B', '11'], ['C', '0']]);
  });


  it('la phrase lue cite l’organisme, ce qui part, la date de fin et le droit de retirer', () => {
    const s = consentText({ recipientName: 'Banque test', purpose: 'FUNDING', fields: ['NAME', 'STEP'], endsOn: '2027-11-15' }, 'GUDE-PME');
    expect(s).toContain('Banque test');
    expect(s).toContain('nom et prénom');
    expect(s).toContain('15/11/2027');
    expect(s).toContain('retirer');
  });
});
