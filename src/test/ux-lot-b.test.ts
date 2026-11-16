import { describe, expect, it } from 'vitest';
import { confirmLeave, hasUnsavedWork, setUnsaved } from '@/one/unsavedWork';
import { userErrorText } from '@/one/userError';
import { expressStepDirty } from '@/one/v5/express';
import { ApiRequestError } from '@/one/api';

describe('Correctif UX étape B', () => {
  it('changer de pays avec un formulaire non enregistré demande confirmation', () => {
    let asked = 0;
    expect(confirmLeave(() => { asked++; return false; })).toBe(true);
    setUnsaved('first-business', true);
    expect(hasUnsavedWork()).toBe(true);
    expect(confirmLeave(() => { asked++; return false; })).toBe(false);
    expect(confirmLeave(() => true)).toBe(true);
    setUnsaved('first-business', false);
    expect(hasUnsavedWork()).toBe(false);
    expect(asked).toBe(1);
  });
  it('Dossier express : seule une étape modifiée et non enregistrée compte', () => {
    const data = { companyName: 'Boutique Awa', activity: 'Couture', address: 'Cocody', manager: 'Awa K', contact: '+225 07' };
    const fb = { companyName: 'X', activity: '', contact: '' };
    const same = { project: { companyName: 'Boutique Awa', activity: 'Couture', address: 'Cocody' }, info: { manager: 'Awa K', contact: '+225 07' }, options: {} };
    expect([0, 1, 2, 3].map(s => expressStepDirty(s, data, same, fb))).toEqual([false, false, false, false]);
    expect(expressStepDirty(0, data, { ...same, project: { ...same.project, address: 'Plateau' } }, fb)).toBe(true);
    expect(expressStepDirty(1, data, { ...same, info: { ...same.info, manager: 'Awa Koné' } }, fb)).toBe(true);
    expect(expressStepDirty(2, data, { ...same, options: { capital: '100000' } }, fb)).toBe(true);
    // Nouveau dossier : le nom proposé vient de l'entreprise.
    expect(expressStepDirty(0, {}, { ...same, project: { companyName: 'X', activity: '', address: '' } }, fb)).toBe(false);
  });
  it('aucun message technique brut', () => {
    expect(userErrorText(new TypeError('Failed to fetch'), 'Réessaie.')).toBe('Réessaie.');
    expect(userErrorText(new Error('Server function info not found for abc'), 'Réessaie.')).toBe('Réessaie.');
    expect(userErrorText(new ApiRequestError('Ce nom est déjà pris.', 409), 'Réessaie.')).toBe('Ce nom est déjà pris.');
    expect(userErrorText('x', 'Réessaie.')).toBe('Réessaie.');
  });
});

import { visibleGroups } from '@/one/vault';
describe('Correctif UX étape C : filtre « Signés »', () => {
  const d = (id: string, name: string, category: string, version = 1) => ({ id, name, category, version, createdAt: `2026-11-0${version}T10:00:00Z`, checksum: id });
  const docs = [d('a', 'Statuts.pdf', 'Juridique'), d('b', 'Statuts - signé.pdf', 'Signés'), d('c', 'Bail - signé.pdf', 'Signés'), d('p', 'RCCM.pdf', 'Juridique')];
  const signed = (x: { id: string; category: string }) => x.category === 'Signés' && x.id !== 'c'; // c est devenu preuve officielle
  it('montre exactement les documents comptés comme signés', () => {
    expect(visibleGroups(docs, { category: 'Tous', search: '', signedOnly: true }, signed).map(g => g.latest.id)).toEqual(['b']);
    expect(visibleGroups(docs, { category: 'Tous', search: '', signedOnly: false }, signed)).toHaveLength(4);
    expect(visibleGroups(docs, { category: 'Juridique', search: '', signedOnly: false }, signed).map(g => g.latest.id).sort()).toEqual(['a', 'p']);
  });
});

import { errorText } from '@/one/desk/types';
describe('Correctif UX étape D : guichet', () => {
  it('le guichet ne montre jamais un message technique brut', () => {
    expect(errorText(new TypeError('Failed to fetch'), 'Téléchargement impossible.')).toBe('Téléchargement impossible.');
    expect(errorText(new ApiRequestError('Cet agent est déjà invité.', 409), 'Action impossible.')).toBe('Cet agent est déjà invité.');
  });
});

describe('Lot E — renvois et coupures réseau', () => {
  it('bloque le renvoi 30 secondes après un envoi', async () => {
    const { cooldownLeft, RESEND_COOLDOWN_MS } = await import('@/one/cooldown');
    expect(RESEND_COOLDOWN_MS).toBe(30_000);
    expect(cooldownLeft(1_000 + 30_000, 1_000)).toBe(30);
    expect(cooldownLeft(1_000 + 30_000, 1_000 + 29_500)).toBe(1);
    expect(cooldownLeft(1_000 + 30_000, 1_000 + 30_000)).toBe(0);
  });
  it('une coupure réseau n’est pas un problème de connexion au compte', async () => {
    const { isConnectionCut } = await import('@/one/userError');
    expect(isConnectionCut(new TypeError('Failed to fetch'), true)).toBe(true);
    expect(isConnectionCut(new Error('anything'), false)).toBe(true);
    expect(isConnectionCut(Object.assign(new Error('Connecte-toi'), { status: 401 }), true)).toBe(false);
    expect(isConnectionCut(new Error('Connecte-toi pour continuer.'), true)).toBe(false);
  });
});

describe('Traduction automatique des pages', () => {
  it('garde le nombre et traduit la suite', async () => {
    const { compileDict, translateWith } = await import('@/one/domTranslate');
    const d = compileDict({ exact: { 'pièce douteuse': 'doubtful document' }, patterns: [['Dans {0} jour(s).', 'In {0} day(s).']] });
    expect(translateWith(d, '1 pièce douteuse')).toBe('1 doubtful document');
    expect(translateWith(d, 'Dans 29 jour(s).')).toBe('In 29 day(s).');
    expect(translateWith(d, '12 inconnu')).toBeNull();
  });
});

describe('Traduction automatique — phrases avec deux valeurs', () => {
  it('traduit « {0} — période {1} » et ses parties', async () => {
    const { compileDict, translateWith } = await import('@/one/domTranslate');
    const d = compileDict({ exact: { 'Cotisations sociales CNPS (si salariés)': 'CNPS social security contributions (if employees)' }, patterns: [['{0} — période {1}', '{0} — period {1}'], ['{0} · {1}', '{0} · {1}']] });
    expect(translateWith(d, 'Cotisations sociales CNPS (si salariés) — période 2026-10')).toBe('CNPS social security contributions (if employees) — period 2026-10');
    expect(d.pats).toHaveLength(1);
  });
});

describe('Traduction automatique — valeurs séparées par « · »', () => {
  it('traduit chaque partie connue et garde les autres', async () => {
    const { compileDict, translateWith } = await import('@/one/domTranslate');
    const d = compileDict({ exact: { 'Code de prévoyance sociale CI': 'CI Social Security Code' }, patterns: [] });
    expect(translateWith(d, 'CNPS Côte d’Ivoire · Code de prévoyance sociale CI')).toBe('CNPS Côte d’Ivoire · CI Social Security Code');
    expect(translateWith(d, 'Rien · ici')).toBeNull();
  });
});
