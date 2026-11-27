import { describe, it, expect } from 'vitest';
import { buildAssistantSystemPrompt, sankofaCurrencyNote } from '@/one/assistant.functions';
import { COUNTRIES } from '@/one/countries';
import { COUNTRY_LANGUAGES, officialLang } from '@/one/simulator';
import { persona } from '@/one/djeliPersona';
import { normalizeReview, REVIEW_DISCLAIMER } from '@/one/contractReview';
import { DJELI_ACTIONS, parseDjeliActions } from '@/one/djeliActions';
import { AI_QUOTAS } from '@/one/aiEntitlements';
import { PAYABLE } from '@/one/payments';

const countryPart = (code: string) => { const p = buildAssistantSystemPrompt(officialLang(code), code); return p.slice(p.indexOf("Dans ce pays, tu t'appelles")); };

describe('Djeli — chaque pays', () => {
  it('chaque pays a ses propres langues traditionnelles (aucune ligne avalée par un commentaire)', () => {
    for (const c of COUNTRIES) expect(COUNTRY_LANGUAGES[c.code]?.length, c.code).toBeGreaterThan(0);
    expect(COUNTRY_LANGUAGES['SN']).toContain('wo');
    expect(COUNTRY_LANGUAGES['ML']).toContain('bm');
    expect(COUNTRY_LANGUAGES['BF']).toContain('mos');
    expect(COUNTRY_LANGUAGES['CI']).not.toContain('dyu');
  });
  it('se présente sous le nom du pays', () => {
    for (const c of COUNTRIES) expect(countryPart(c.code), c.code).toContain(`« ${persona(c.code).name} »`);
  });
  it('jamais de CEPICI ni de frais ivoiriens hors Côte d’Ivoire', () => {
    for (const c of COUNTRIES.filter(x => x.code !== 'CI')) {
      const p = buildAssistantSystemPrompt('fr', c.code);
      expect(p, c.code).not.toMatch(/Frais CEPICI de base|code import-export 30 000/);
    }
  });
  it('hors OHADA : ni RCCM ni Actes uniformes dans le bloc pays', () => {
    for (const c of COUNTRIES.filter(x => !x.ohada)) expect(countryPart(c.code).replace(/SA de l’OHADA/g, ''), c.code).not.toMatch(/OHADA|RCCM|AUDCG|AUSCGIE/);
  });
  it('les tarifs Sankofa viennent de la liste de prix du serveur', () => {
    const p = buildAssistantSystemPrompt('fr', 'SN');
    expect(p).toContain(`${PAYABLE.FORMALISATION.amount.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`);
    expect(p).toContain('TPE 5 000 FCFA/mois');
    expect(p).toContain('PME 15 000 FCFA/mois');
  });
  it('hors zone FCFA : parité fixe donnée, sinon conversion interdite et indicative', () => {
    for (const c of COUNTRIES) {
      const note = sankofaCurrencyNote(c.code);
      if (c.currency === 'XOF' || c.currency === 'XAF') expect(note, c.code).toBe('');
      else expect(note, c.code).toMatch(/parité fixe|indicatif/);
    }
    expect(sankofaCurrencyNote('CV')).toContain('CVE');
    expect(sankofaCurrencyNote('NG')).toContain('Ne les convertis jamais');
  });
});

describe('Djeli — règles communes', () => {
  it('relecture : verdict retiré, avis ajouté', () => {
    const r = normalizeReview({ summary: 'Le contrat est conforme, tu peux signer', findings: [{ severity: 'élevé', issue: 'Clause valide' }, { severity: 'faible', issue: 'Prix absent' }] });
    expect(r.summary).toBe('');
    expect(r.findings.map(f => f.issue)).toEqual(['Prix absent']);
    expect(r.disclaimer).toBe(REVIEW_DISCLAIMER);
  });
  it('actions : allowlist seulement, liens vers l’espace', () => {
    expect(parseDjeliActions('ok [[action:pay]] [[action:create]]').actions).toEqual(['create']);
    for (const [k, a] of Object.entries(DJELI_ACTIONS)) if (k !== 'simulator') expect(a.href, k).toMatch(/^\/\?espace=1#/);
  });
  it('quotas IA validés', () => {
    expect(AI_QUOTAS.DISCOVERY.text).toBe(3);
    expect(AI_QUOTAS.DOSSIER).toMatchObject({ text: 25, pieces: 5, voice: 5, translate: 5 });
    expect(AI_QUOTAS.TPE).toMatchObject({ text: 40, pieces: 2, contract: 0, voice: 10, translate: 5 });
    expect(AI_QUOTAS.PME).toMatchObject({ text: 120, pieces: 10, contract: 5, voice: 30, translate: 20 });
  });
});
