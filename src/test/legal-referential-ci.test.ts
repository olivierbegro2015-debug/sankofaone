import { describe, it, expect } from 'vitest';
import { openLegalQuestions, feeBreakdown, matchRegulatedActivities, legalStage, CI_ANSWERS } from '@/one/legalReferentialCI';
import { dissolutionAnswers } from '@/one/corporateClosure';
import { MAJORITY } from '@/one/corporateActs';

describe('référentiel juridique CI (SANKOFA-CONTROLE-ACTES-2026-11)', () => {
  it('couvre les 25 questions', () => expect(CI_ANSWERS.map(a => a.id)).toEqual(Array.from({ length: 25 }, (_, i) => `Q${i + 1}`)));
  it('bloque les 5 modèles tant qu’une question reste à confirmer', () => {
    expect(openLegalQuestions('CI', 'CLOTURE').map(q => q.id)).toContain('Q21');
    expect(openLegalQuestions('CI', 'REDUCTION').map(q => q.id)).toEqual(['Q11']);
    for (const t of ['NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION', 'CLOTURE'] as const) expect(openLegalQuestions('CI', t).length).toBeGreaterThan(0);
    expect(openLegalQuestions('SN', 'NOM')).toEqual([]);
  });
  it('n’additionne jamais un tarif inconnu comme zéro', () => {
    const f = feeBreakdown('NOM');
    expect(f.knownTotal).toBe(20_000 + 10_000 + 25_000);
    expect(f.complete).toBe(false);
    expect(f.pending.map(l => l.id)).toContain('timbre');
  });
  it('supprime le seuil de 51 % de la clôture', () => expect(MAJORITY.closing.text).not.toMatch(/51/));
  it('détecte une activité réglementée', () => {
    expect(matchRegulatedActivities('Exploitation d’une pharmacie et vente de médicaments').map(a => a.id)).toContain('pharmacie');
    expect(matchRegulatedActivities('Couture et vente de pagnes')).toEqual([]);
  });
  it('ne déclare un dossier finalisé qu’avec un justificatif contrôlé', () => {
    expect(legalStage({ status: 'APPLIED', templateValidated: true, actsReady: true, proofVerified: false })).toBe('FILING_IN_PROGRESS');
    expect(legalStage({ status: 'QUOTED', templateValidated: false, actsReady: true })).toBe('AWAITING_LEGAL_REVIEW');
  });
  it('bloque la fermeture simple en cessation des paiements', () => {
    const r = dissolutionAnswers({ reason: 'STOPPED', canPayDebts: false }, '2026-11-28', 'SARL');
    expect('error' in r && r.error).toMatch(/procédure collective/);
  });
});
