import { describe, expect, it } from 'vitest';
import { normalizeSelfCensus, orientSelfCensus, reminderDue, selfCensusError, waCensusAnswer, type WaCensus } from '@/one/selfCensus';

const base = { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo', since: 'Y1_3', income: 'LT50', helpers: 0, hasIdCard: true, consentInfo: true };
describe('auto-recensement PNRI', () => {
  it('refuse sans accord d’information', () => { expect(selfCensusError(normalizeSelfCensus({ ...base, consentInfo: false }))).toMatch(/accepte/); });
  it('petite activité → entreprenant proposé en premier', () => { expect(orientSelfCensus(normalizeSelfCensus(base)).paths[0]).toBe('ENTREPRENANT'); });
  it('métier réglementé → autorité en premier', () => { expect(orientSelfCensus(normalizeSelfCensus({ ...base, activity: 'pharmacie', income: 'GT500' })).paths[0]).toBe('AUTHORITY'); });
  it('activité plus grande → création au guichet', () => { expect(orientSelfCensus(normalizeSelfCensus({ ...base, income: 'GT500', helpers: 5 })).paths[0]).toBe('FORMALIZE'); });
  it('rappels : seulement avec un oui, 3 au plus, à J7', () => {
    const r = { consentReminders: true, status: 'SELF_DECLARED', createdAt: '2026-12-01T00:00:00Z', remindersSent: 0 };
    expect(reminderDue(r, new Date('2026-12-07T00:00:00Z'))).toBe(false);
    expect(reminderDue(r, new Date('2026-12-08T00:00:00Z'))).toBe(true);
    expect(reminderDue({ ...r, consentReminders: false }, new Date('2027-01-08T00:00:00Z'))).toBe(false);
    expect(reminderDue({ ...r, remindersSent: 3 }, new Date('2027-06-01T00:00:00Z'))).toBe(false);
  });
  it('WhatsApp : parcours complet et refus d’accord', () => {
    let c: WaCensus | null = { i: 0, values: { firstName: 'Awa', activity: 'couture', commune: 'Yopougon' } };
    let last;
    for (const a of ['2', '1', '0', '1', '1', '2', '1']) { last = waCensusAnswer(c!, a); c = last.census; }
    expect(last!.done?.consentShare).toBe(true);
    let d: WaCensus | null = { i: 4, values: {} };
    const no = waCensusAnswer(d, '2'); d = no.census;
    expect(d).toBeNull(); expect(no.done).toBeUndefined();
  });
});
