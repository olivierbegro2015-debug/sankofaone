import { describe, expect, it } from 'vitest';
import { answer, boussole, nextQuestion, partnerSummary, questionPath, sanitizeAnswers, sankofaCost, ALL_RULE_IDS, BOUSSOLE_QUESTIONS, type BoussoleAnswers } from '@/one/boussole';
import { COUNTRIES } from '@/one/countries';

const ids = (r: ReturnType<typeof boussole>) => r!.orientations.map(o => o.id);

describe('Boussole — business cases (F08)', () => {
  it('CI, working alone without papers: the free entreprenant declaration on pde.ci comes first', () => {
    const r = boussole({ stage: 'INFORMAL', team: 'ONE', special: 'NONE' }, 'CI')!;
    expect(r.situation).toBe('INFORMAL');
    expect(ids(r)).toEqual(['entreprenant', 'create', 'diy']);
    expect(r.orientations[0]!.costs).toEqual([{ label: 'Déclaration gratuite', kind: 'FREE', xof: null }]);
    expect(r.rules.map(x => x.id)).toContain('ENT-CI');
    expect(r.professional).toBeNull();
  });
  it('CI, project with associates: company creation with the known fees, no entreprenant', () => {
    const r = boussole({ stage: 'IDEA', team: 'MANY', special: 'NONE' }, 'CI')!;
    expect(r.situation).toBe('CREATING');
    expect(ids(r)[0]).toBe('create');
    expect(ids(r)).not.toContain('entreprenant');
    expect(r.orientations[0]!.costs.map(c => c.xof)).toEqual([35_000, 15_000, 33_000]);
  });
  it('Senegal, alone: entreprenant offered under OHADA law, without the Ivorian decree or pde.ci', () => {
    const r = boussole({ stage: 'IDEA', team: 'ONE', special: 'NONE' }, 'SN')!;
    expect(ids(r)[0]).toBe('entreprenant');
    expect(r.rules.map(x => x.id)).not.toContain('ENT-CI');
    expect(JSON.stringify(r)).not.toMatch(/pde\.ci|CEPICI/);
  });
  it('Ghana (outside OHADA): no entreprenant, no OHADA rule, verified official fees shown (lot 3)', () => {
    const r = boussole({ stage: 'INFORMAL', team: 'ONE', special: 'NONE' }, 'GH')!;
    expect(ids(r)).not.toContain('entreprenant');
    expect(r.rules.map(x => x.id).some(id => id.includes('OHADA'))).toBe(false);
    const costs = r.orientations[0]!.costs;
    expect(costs.some(c => c.kind === 'OFFICIAL')).toBe(true);
    expect(costs.some(c => c.kind === 'TO_CONFIRM')).toBe(false);
  });
  it('country without a verified scale (Sudan): official fees stay to confirm', () => {
    const r = boussole({ stage: 'INFORMAL', team: 'ONE', special: 'NONE' }, 'SD')!;
    expect(r.orientations[0]!.costs.find(c => c.label === 'Frais officiels du pays')?.kind).toBe('TO_CONFIRM');
  });
  it('activity needing an authorisation: a professional is shown first', () => {
    const r = boussole({ stage: 'IDEA', team: 'ONE', special: 'REGULATED' }, 'CI')!;
    expect(r.professional?.reasons[0]).toMatch(/autorisation/);
    expect(ids(r)[0]).toBe('expert');
  });
  it('late declarations: compliance, professional first, e-Impôts in Côte d’Ivoire', () => {
    const r = boussole({ stage: 'REGISTERED', upToDate: 'LATE', need: 'NONE', special: 'NONE' }, 'CI')!;
    expect(r.situation).toBe('COMPLIANCE');
    expect(ids(r)).toEqual(['expert', 'tax', 'calendar']);
  });
  it('up to date and hiring: growth, contract with the PME subscription at 15 000 FCFA a month', () => {
    const r = boussole({ stage: 'REGISTERED', upToDate: 'YES', need: 'HIRING', special: 'NONE' }, 'CI')!;
    expect(r.situation).toBe('GROWTH');
    expect(r.orientations[0]!.costs).toEqual([{ label: 'Abonnement PME', kind: 'SANKOFA', xof: 15_000, monthly: true }]);
  });
});

function* allAnswers(): Generator<BoussoleAnswers> {
  const walk = function* (a: BoussoleAnswers): Generator<BoussoleAnswers> {
    const q = nextQuestion(a);
    if (!q) { yield a; return; }
    for (const o of BOUSSOLE_QUESTIONS[q].options) yield* walk(answer(a, q, o.id));
  };
  yield* walk({});
}

describe('Boussole — guarantees for every country and every answer', () => {
  const cases = [...allAnswers()];
  it('asks at most four questions (well under three minutes)', () => {
    expect(cases.length).toBeGreaterThan(20);
    for (const a of cases) expect(questionPath(a).length).toBeLessThanOrEqual(4);
  });
  it('shows at most three orientations, always one with nothing to pay to Sankofa One, each explained by dated rules', () => {
    for (const c of COUNTRIES) for (const a of cases) {
      const r = boussole(a, c.code)!;
      expect(r.orientations.length).toBeGreaterThan(0);
      expect(r.orientations.length).toBeLessThanOrEqual(3);
      expect(r.orientations.some(o => sankofaCost(o) === 0)).toBe(true);
      for (const x of r.rules) { expect(ALL_RULE_IDS).toContain(x.id); expect(x.sourceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
      if (c.code !== 'CI') expect(JSON.stringify(r)).not.toMatch(/CEPICI|pde\.ci|e-Impôts/);
      if (!c.ohada) expect(r.rules.some(x => x.id.includes('OHADA'))).toBe(false);
    }
  });
  it('an incomplete diagnostic gives no result', () => {
    expect(boussole({ stage: 'IDEA' }, 'CI')).toBeNull();
  });
});

describe('Boussole — resume and consent', () => {
  it('keeps only known answers when resuming and drops answers that no longer apply', () => {
    expect(sanitizeAnswers({ stage: 'IDEA', team: 'ONE', upToDate: 'LATE', special: 'x', name: 'Awa' })).toEqual({ stage: 'IDEA', team: 'ONE' });
    const a = answer({ stage: 'IDEA', team: 'ONE', special: 'NONE' }, 'stage', 'REGISTERED');
    expect(a).toEqual({ stage: 'REGISTERED' });
    expect(nextQuestion(a)).toBe('upToDate');
  });
  it('produces no summary for a partner without consent', () => {
    const r = boussole({ stage: 'INFORMAL', team: 'ONE', special: 'NONE' }, 'CI')!;
    expect(partnerSummary(r, false)).toBeNull();
    expect(partnerSummary(r, true)).toContain('BOUSSOLE-');
  });
});

describe('Boussole — official languages', () => {
  it('every text shown by the diagnostic is translated in en, pt, es and ar', async () => {
    await import('@/one/boussoleTerms');
    const { hasCurated } = await import('@/one/appI18n');
    const { SITUATION_LABEL } = await import('@/one/boussole');
    const texts = new Set<string>(Object.values(SITUATION_LABEL));
    for (const q of Object.values(BOUSSOLE_QUESTIONS)) { texts.add(q.q); for (const o of q.options) { texts.add(o.label); if (o.hint) texts.add(o.hint); } }
    for (const c of ['CI', 'SN', 'GH', 'SD']) for (const a of allAnswers()) {
      const r = boussole(a, c)!;
      r.professional?.reasons.forEach(x => texts.add(x));
      for (const o of r.orientations) { [o.title, o.why, ...o.conditions, ...o.costs.map(x => x.label)].forEach(x => texts.add(x)); }
      for (const x of r.rules) { texts.add(x.text); texts.add(x.source); }
    }
    const missing = [...texts].filter(t => !(['en', 'pt', 'es', 'ar'] as const).every(l => hasCurated(t, l)));
    expect(missing).toEqual([]);
  });
});
