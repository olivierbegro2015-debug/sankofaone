import { describe, expect, it } from 'vitest';
import { deadlineToConfirm, fiscalReminderBody } from '../one/fiscal';
import { deadlines } from '../one/insights';
import { normalizeReview } from '../one/contractReview';
import { finalizeAnswer, UNCERTAINTY_NOTICE } from '../one/aiAnswer';
import { visibleDuplicates } from '../one/desk/duplicates';

describe('V6.2 : échéances fiscales à confirmer', () => {
  it('une échéance automatique non confirmée est annoncée comme indicative', () => {
    expect(deadlineToConfirm({ automatic: true, confirmed: false })).toBe(true);
    expect(deadlineToConfirm({ automatic: true })).toBe(true);
    expect(deadlineToConfirm({ automatic: true, confirmed: true })).toBe(false);
    expect(fiscalReminderBody('Patente', '15/01/2027', true)).toBe('Échéance indicative, à confirmer avec l’administration fiscale : Patente avant le 15/01/2027.');
    expect(fiscalReminderBody('Patente', '15/01/2027', false)).toBe('Patente — à déclarer avant le 15/01/2027.');
  });
  it('le tableau de bord ajoute « à confirmer » au titre', () => {
    const r = { id: '1', kind: 'obligations', status: 'OPEN', title: 'Patente', data: { dueDate: '2027-01-15', automatic: true, confirmed: false } };
    expect(deadlines([r as never], new Date('2026-12-01'))[0]!.title).toBe('Patente — à confirmer');
  });
});

describe('V6.2 : Djeli ne certifie jamais et n’ajoute pas de sources d’office', () => {
  it('un verdict est retiré de chaque champ de la revue de contrat', () => {
    const r = normalizeReview({ summary: 'ok', contractType: 'Bail conforme', findings: [{ severity: 'MOYEN', clause: 'Art. 2 tu peux signer', issue: 'Durée floue', suggestion: 'Aucun risque, tu peux signer' }] });
    expect(r.contractType).toBe('');
    expect(r.findings[0]!.clause).toBe('');
    expect(r.findings[0]!.suggestion).toBe('');
    expect(r.findings[0]!.issue).toBe('Durée floue');
  });
  it('une réponse juridique sans citation n’affiche aucune source et reste « à vérifier »', () => {
    const provided = [{ id: 'X', title: 't', authority: 'a', url: 'https://x', checkedOn: '2026-01-01', status: 'VERIFIED' }] as never[];
    for (const raw of ['Réponse générale.', 'Réponse générale [S99].']) {
      const a = finalizeAnswer(raw, { needsSources: true } as never, provided);
      expect(a.sources).toEqual([]);
      expect(a.uncertainty).toBe(true);
      expect(a.notice).toBe(UNCERTAINTY_NOTICE);
    }
  });
});

describe('V6.2 : doublons hors périmètre du guichet', () => {
  it('un agent ne voit aucun détail des doublons hors de son périmètre', () => {
    const out = visibleDuplicates([
      { id: 'a', reference: 'R1', name: 'Awa', commune: 'Yopougon', status: 'DRAFT', reasons: ['PHONE'], visible: true },
      { id: 'b', reference: 'R2', name: 'Koffi', commune: 'Cocody', status: 'DRAFT', reasons: ['NAME'], visible: false },
      { id: 'c', reference: 'R3', name: 'Ama', commune: 'Bouaké', status: 'DRAFT', reasons: ['PHONE'], visible: false },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ id: 'a', reference: 'R1', name: 'Awa', commune: 'Yopougon', status: 'DRAFT', reasons: ['PHONE'] });
    expect(out[1]).toEqual({ id: '', reference: '', name: '', commune: '', status: '', reasons: ['NAME', 'PHONE'], hidden: 2 });
  });
});
