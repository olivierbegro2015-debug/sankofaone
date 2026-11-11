import { describe, expect, it } from 'vitest';
import { attributionFrom, intakeColumns, intentBadge, sanitizeIntake } from './intake';

const id = '3f2b8c1e-4d5a-4b6c-9d7e-1a2b3c4d5e6f';

describe('V5.1 intake (informal first)', () => {
  it('keeps only known, PII-free values', () => {
    const i = sanitizeIntake({ correlationId: id, intent: 'ALREADY_OPERATING', partial: 'UNSURE', since: 'GT3Y', name: 'Awa', phone: '+225070000', channel: 'sms', country: 'CI' });
    expect(i).toEqual({ correlationId: id, channel: 'web', intent: 'ALREADY_OPERATING', partial: 'UNSURE', since: 'GT3Y', country: 'CI' });
    expect(sanitizeIntake({ correlationId: 'not-a-uuid' })).toBeNull();
  });
  it('sub-answers are dropped unless the person already operates', () => {
    expect(sanitizeIntake({ correlationId: id, intent: 'NEW_ACTIVITY', partial: 'NONE', since: 'LT1Y' })).toEqual({ correlationId: id, channel: 'web', intent: 'NEW_ACTIVITY' });
  });
  it('never infers a legal status: « déjà exercée » is only set from the declaration', () => {
    expect(intakeColumns(sanitizeIntake({ correlationId: id, intent: 'ALREADY_OPERATING' }), 'v')['activity_already_operating']).toBe(true);
    expect(intakeColumns(sanitizeIntake({ correlationId: id, intent: 'NEW_ACTIVITY' }), 'v')['activity_already_operating']).toBe(false);
    expect(intakeColumns(sanitizeIntake({ correlationId: id }), 'v')['activity_already_operating']).toBeNull();
    expect(intakeColumns(null, 'v')).toEqual({});
  });
  it('a self-declared registered company is shown as « preuve à vérifier » until an official proof exists', () => {
    expect(intentBadge('ALREADY_REGISTERED', false)).toBe('Déjà immatriculée · preuve à vérifier');
    expect(intentBadge('ALREADY_REGISTERED', true)).toBeNull();
  });
  it('reads campaign and partner attribution from the URL, rejecting free text', () => {
    expect(attributionFrom(`?campagne=marche-adjame&partenaire=${id}`)).toEqual({ campaign: 'marche-adjame', partner: id, channel: 'partner' });
    expect(attributionFrom('?campagne=<script>&partenaire=x')).toEqual({});
  });
});
