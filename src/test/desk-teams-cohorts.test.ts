import { describe, expect, it } from 'vitest';
import { cohortError, roleUnitError, teamError, unitError } from '../one/desk/roles';
import { deskIndicators, type StatRow } from '../one/desk/stats';
import { censusBody } from '../one/desk/offlineCensus';

const u = (kind: 'REGION' | 'SITE' | 'CAMPAIGN' | 'TEAM' | 'COHORT', active = true) => ({ kind, active });

describe('Guichet : équipes et groupes de bénéficiaires (LOT 3 COLLECTIF)', () => {
  it('a team hangs on a region, a site or the whole desk, never on a campaign', () => {
    expect(unitError({ kind: 'TEAM', name: 'Équipe marchés', parent: null })).toBe('');
    expect(unitError({ kind: 'TEAM', name: 'Équipe marchés', parent: u('SITE') })).toBe('');
    expect(unitError({ kind: 'TEAM', name: 'Équipe marchés', parent: u('CAMPAIGN') })).toMatch(/région, à un site/);
  });
  it('a beneficiary group always belongs to a campaign', () => {
    expect(unitError({ kind: 'COHORT', name: 'Marché d’Adjamé', parent: u('CAMPAIGN') })).toBe('');
    expect(unitError({ kind: 'COHORT', name: 'Marché d’Adjamé', parent: null })).toMatch(/campagne/);
    expect(unitError({ kind: 'CAMPAIGN', name: 'Campagne', parent: u('TEAM') })).toMatch(/région, à un site/);
  });
  it('teams and groups never give an access scope', () => {
    expect(roleUnitError('SITE_MANAGER', u('TEAM'))).toMatch(/ne sert pas de périmètre/);
    expect(roleUnitError('INTAKE_AGENT', u('COHORT'))).toMatch(/ne sert pas de périmètre/);
  });
  it('a census in a group stays in that group’s campaign', () => {
    const g = { kind: 'COHORT' as const, active: true, parentId: 'c1' };
    expect(cohortError(g, 'c1')).toBe('');
    expect(cohortError(g, null)).toBe('');
    expect(cohortError(g, 'c2')).toMatch(/autre campagne/);
    expect(cohortError({ ...g, active: false }, 'c1')).toMatch(/archivé/);
    expect(cohortError({ kind: 'CAMPAIGN', active: true, parentId: null }, null)).toMatch(/n’existe pas/);
  });
  it('an agent joins only a team of their own region or site', () => {
    const units = [{ id: 'r1', parentId: null }, { id: 'r2', parentId: null }, { id: 's1', parentId: 'r1' }];
    const siteAgent = { id: 's1', kind: 'SITE' as const, parentId: 'r1' };
    expect(teamError({ kind: 'TEAM', active: true, parentId: 'r1' }, siteAgent, units)).toBe('');
    expect(teamError({ kind: 'TEAM', active: true, parentId: 's1' }, siteAgent, units)).toBe('');
    expect(teamError({ kind: 'TEAM', active: true, parentId: null }, siteAgent, units)).toBe('');
    expect(teamError({ kind: 'TEAM', active: true, parentId: 'r2' }, siteAgent, units)).toMatch(/autre région/);
    expect(teamError({ kind: 'TEAM', active: true, parentId: 's1' }, { id: 'r1', kind: 'REGION', parentId: null }, units)).toBe('');
    expect(teamError({ kind: 'TEAM', active: false, parentId: null }, null, units)).toMatch(/archivée/);
  });
  it('the dashboard counts census per team and per group of the campaign', () => {
    const row = (p: Partial<StatRow>): StatRow => ({ status: 'RECENSE', statusAt: '2026-11-01T00:00:00Z', createdAt: '2026-11-01T00:00:00Z', regionId: null, siteId: null, campaignId: null, sector: 'COMMERCE', agentUserId: 'a', abandonedAt: null, abandonReason: null, duplicateOf: null, duplicateSuspects: 0, situation: null, proposedSituation: 'INFORMAL', path: null, milestones: {}, followupStartedAt: null, ...p });
    const k = deskIndicators([row({ teamId: 't1', campaignId: 'c1', cohortId: 'g1' }), row({ teamId: 't1', campaignId: 'c1' }), row({})], [], Date.parse('2026-11-15T00:00:00Z'));
    expect(k.byTeam).toEqual([{ key: 't1', census: 2, registered: 0 }, { key: '', census: 1, registered: 0 }]);
    expect(k.byCohort.map(g => [g.key, g.census])).toEqual([['g1', 1], ['', 1]]);
  });
  it('an offline draft sends its group only with its campaign', () => {
    const a = { firstName: 'A', lastName: 'B', usualName: '', phone: '', regionLabel: '', city: '', commune: '', district: '', location: '', language: 'fr', channel: 'DESK' };
    const b = { trade: '', sector: '', startedOn: '', workers: '', partners: '', revenueBand: '', otherProof: '', need: '', existing: false, hasRccm: false, hasDfe: false, needsLicense: false };
    expect(censusBody(a as never, b as never, { infoGiven: true, mandate: false, mandateReference: '', campaignId: 'c1', cohortId: 'g1' }, 'req12345', false).cohortId).toBe('g1');
    expect(censusBody(a as never, b as never, { infoGiven: true, mandate: false, mandateReference: '', campaignId: '', cohortId: 'g1' }, 'req12345', false).cohortId).toBeUndefined();
  });
});
